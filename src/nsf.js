// ---------------------------------------------------------------------------
// NSF music player: a small 6502 CPU + NES sound chip (2 pulse, triangle, noise, DMC) emulator.
// Plays plain NES .nsf files (no expansion chips). Written from scratch, no libraries.
//
//   const eng = new NsfEngine(bytes);      // bytes = Uint8Array of the .nsf file
//   eng.start(trackIndex, loopStartSec, loopEndSec);   // track is 0-based; loop times in seconds (end 0/null = never jump)
//   eng.fill(float32Array, sampleRate);    // renders audio
//   eng.time                                // seconds played so far (jumps back when the loop jumps)
//
// NsfAudio (bottom of this file) wraps it with WebAudio so the game can just say play(track).
//
// Loops: an NSF has no loop info, so the loop is done with a snapshot. When the song reaches the loop START
// the whole player state is saved; when it reaches the loop END the state is put back. That is exact and instant.
// Times are rounded to the song's own 60 Hz play ticks.
// ---------------------------------------------------------------------------

import { KssEngine } from './kss.js?v=mx86y55h';
import { Mp3Engine } from './mp3.js?v=mx86y55h';
import { findLoop } from './looptools.js?v=mx86y55h';

const CPU_HZ = 1789773;
const SENTINEL = 0x5ff0; // the routine "returns" to here when it is done

const LENGTHS = [10, 254, 20, 2, 40, 4, 80, 6, 160, 8, 60, 10, 14, 12, 26, 14, 12, 16, 24, 18, 48, 20, 96, 22, 192, 24, 72, 26, 16, 28, 32, 30];
const DUTY = [[0, 1, 0, 0, 0, 0, 0, 0], [0, 1, 1, 0, 0, 0, 0, 0], [0, 1, 1, 1, 1, 0, 0, 0], [1, 0, 0, 1, 1, 1, 1, 1]];
const DUTY_FLAT = Uint8Array.from(DUTY.flat());
const NOISE_PERIOD = [4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068];
const DMC_RATE = [428, 380, 340, 320, 286, 254, 226, 214, 190, 160, 142, 128, 106, 84, 72, 54];
const TRI_SEQ = [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

const PULSE_TABLE = new Float32Array(31);
for (let i = 0; i < 31; i++) PULSE_TABLE[i] = i === 0 ? 0 : 95.52 / (8128 / i + 100);
const TND_TABLE = new Float32Array(203);
for (let i = 0; i < 203; i++) TND_TABLE[i] = i === 0 ? 0 : 163.67 / (24329 / i + 100);

function newPulse(ones) {
  return { on: false, ones, duty: 0, halt: false, constant: false, vol: 0, envStart: false, envDiv: 0, envDecay: 0,
    sweepOn: false, sweepPeriod: 0, sweepNeg: false, sweepShift: 0, sweepReload: false, sweepDiv: 0,
    timer: 0, div: 0, seq: 0, len: 0 };
}

export function parseNsf(bytes) {
  const d = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (d.length < 0x80 || String.fromCharCode(d[0], d[1], d[2], d[3]) !== 'NESM') throw new Error('not an NSF file');
  const u16 = (o) => d[o] | (d[o + 1] << 8);
  const str = (o) => { let s = ''; for (let i = o; i < o + 32 && d[i]; i++) s += String.fromCharCode(d[i]); return s; };
  const banks = Array.from(d.slice(0x70, 0x78));
  return {
    total: d[6], first: d[7], load: u16(8), init: u16(0xa), play: u16(0xc),
    title: str(0xe), artist: str(0x2e), copyright: str(0x4e),
    speed: u16(0x6e) || 16666, banks, banked: banks.some((b) => b), chips: d[0x7b], data: d.slice(0x80),
  };
}

export class NsfEngine {
  constructor(bytes) {
    this.info = parseNsf(bytes);
    const I = this.info;
    this.rom = new Uint8Array(0x10000); // flat $8000-$FFFF image (bank switching, if the file asks for it, is done in rom reads)
    this.ram = new Uint8Array(0x800);
    this.sram = new Uint8Array(0x2000);
    this.bankMap = new Array(8).fill(0);
    this.image = null;
    if (I.banked) {
      const first = I.load & 0xfff;
      this.image = new Uint8Array(first + I.data.length + 0x1000);
      this.image.set(I.data, first);
      this.bankMap = I.banks.slice();
    } else {
      const off = Math.max(0, I.load - 0x8000);
      this.rom.set(I.data.subarray(0, Math.min(I.data.length, 0x10000 - 0x8000 - off)), 0x8000 + off);
    }
    this.cps = 0;
    this.cyclesPerFrame = (I.speed * CPU_HZ) / 1e6;
    this.unknown = new Set();
    this.start(I.first ? I.first - 1 : 0);
  }

  // ---- memory ----------------------------------------------------------------
  read(a) {
    if (a < 0x2000) return this.ram[a & 0x7ff];
    if (a >= 0x8000) {
      if (this.image) return this.image[this.bankMap[(a >> 12) & 7] * 0x1000 + (a & 0xfff)] | 0;
      return this.rom[a];
    }
    if (a >= 0x6000) return this.sram[a - 0x6000];
    if (a === 0x4015) return this.status();
    return 0;
  }

  write(a, v) {
    if (a < 0x2000) this.ram[a & 0x7ff] = v;
    else if (a >= 0x4000 && a <= 0x4017) this.apuWrite(a, v);
    else if (a >= 0x6000 && a < 0x8000) this.sram[a - 0x6000] = v;
    else if (a >= 0x5ff8 && a <= 0x5fff) this.bankMap[a - 0x5ff8] = v;
  }

  // ---- control ---------------------------------------------------------------
  start(track, loopStart = 0, loopEnd = 0) {
    this.track = track;
    this.loopStartFrame = Math.round((loopStart || 0) * 1e6 / this.info.speed);
    this.loopEndFrame = loopEnd > 0 ? Math.round(loopEnd * 1e6 / this.info.speed) : 0;
    if (this.loopEndFrame && this.loopEndFrame <= this.loopStartFrame) this.loopEndFrame = 0;
    this.snap = null;
    this.frame = 0;
    this.ram.fill(0);
    this.sram.fill(0);
    if (this.image) for (let i = 0; i < 8; i++) this.bankMap[i] = this.info.banks[i];
    this.resetApu();
    // the standard NSF start-up: all sound registers cleared, the four main channels switched on
    for (let a = 0x4000; a <= 0x4013; a++) this.apuWrite(a, 0);
    this.apuWrite(0x4015, 0);
    this.apuWrite(0x4015, 0x0f);
    this.apuWrite(0x4017, 0x40);
    const c = this.cpu = { a: track & 0xff, x: 0, y: 0, sp: 0xfd, pc: 0, p: 0x24, cyc: 0 };
    this.running = false;
    this.idleLeft = 0;
    this.callRoutine(this.info.init);
    let guard = 0; // run init to completion (it can take a while: cap it)
    while (this.cpu.pc !== SENTINEL && guard++ < 3000000) this.tickCpu();
    this.running = false;
    this.frameCd = 0;
    this.sampleAcc = 0;
    this.mixSum = 0;
    this.mixCount = 0;
    this.hp = { x: 0, y: 0, primed: false };
  }

  get time() { return (this.frame * this.info.speed) / 1e6; }

  callRoutine(addr) {
    const c = this.cpu;
    const ret = SENTINEL - 1;
    this.write(0x100 + c.sp, ret >> 8); c.sp = (c.sp - 1) & 0xff;
    this.write(0x100 + c.sp, ret & 0xff); c.sp = (c.sp - 1) & 0xff;
    c.pc = addr;
    this.running = true;
  }

  // the whole player state (for loop jumps)
  snapshot() {
    return structuredClone({ cpu: this.cpu, ram: this.ram, sram: this.sram, apu: this.apu, banks: this.bankMap, frameCd: this.frameCd });
  }

  restore(s) {
    const c = structuredClone(s);
    this.cpu = c.cpu; this.ram = c.ram; this.sram = c.sram; this.apu = c.apu; this.bankMap = c.banks; this.frameCd = c.frameCd;
    this.running = false;
  }

  // run the song forward `sec` seconds without making any sound (fast: the CPU and the frame counter only; the
  // pitch / volume dividers are not stepped, which no one can hear). Loop snapshots / jumps work as in fill().
  skip(sec) {
    const target = this.frame + Math.round((sec * 1e6) / this.info.speed);
    this.abort = false;
    let guard = 0;
    while (this.frame < target && !this.abort && guard++ < 50000000) {
      let cyc;
      if (!this.running) {
        if (this.frameCd <= 0) {
          if (this.onFrame) this.onFrame(this);
          if (!this.snap && this.frame === this.loopStartFrame && this.loopEndFrame) { this.snap = this.snapshot(); }
          else if (this.snap && this.loopEndFrame && this.frame >= this.loopEndFrame) {
            this.restore(this.snap);
            this.frame = this.loopStartFrame;
          }
          this.frame++;
          this.frameCd += this.cyclesPerFrame;
          this.callRoutine(this.info.play);
          cyc = this.tickCpu();
        } else cyc = Math.ceil(this.frameCd);
      } else cyc = this.tickCpu();
      this.frameCd -= cyc;
      this.apuAdvance(cyc);
    }
    // the last moments are rendered for real, so envelopes / dividers are alive when the sound starts
    this.mixSum = 0; this.mixCount = 0; this.sampleAcc = 0;
  }

  apuAdvance(cyc) {
    const A = this.apu;
    const prev = A.fc;
    A.fc += cyc;
    const f = A.fc;
    const end = A.five ? 37281 : 29829;
    const hit = (t) => prev < t && f >= t;
    if (hit(7457) || hit(22371)) this.quarter();
    if (hit(14913)) { this.quarter(); this.half(); }
    if (hit(end)) { this.quarter(); this.half(); A.fc -= end; }
  }

  // render `out.length` samples
  fill(out, rate) {
    const per = CPU_HZ / rate;
    let i = 0;
    const n = out.length;
    while (i < n) {
      let cyc;
      let idle = false;
      if (!this.running) {
        if (this.frameCd <= 0) {
          // a new 60 Hz tick: loop bookkeeping, then run the play routine
          if (this.onFrame) this.onFrame(this);
          if (!this.snap && this.frame === this.loopStartFrame && this.loopEndFrame) { this.snap = this.snapshot(); }
          else if (this.snap && this.loopEndFrame && this.frame >= this.loopEndFrame) {
            this.restore(this.snap);
            this.frame = this.loopStartFrame;
          }
          this.frame++;
          this.frameCd += this.cyclesPerFrame;
          this.callRoutine(this.info.play);
          cyc = this.tickCpu();
        } else { cyc = Math.ceil(this.frameCd); idle = true; } // (the CPU has nothing to do until the next 60 Hz tick: all those cycles at once)
      } else cyc = this.tickCpu();
      this.oi = i;
      const used = this.runCycles(cyc, per, out, n, idle);
      i = this.oi;
      this.frameCd -= idle ? used : cyc;
    }
  }

  // The sound chip for `cyc` CPU cycles, the sound of every cycle averaged into the output samples. Between two "events" (a channel's timer running out, a
  // frame counter step ...) nothing changes, so those cycles are done in one go: the result is the same as one cycle at a time (that is what this used to do,
  // 1.8 million times a second per voice). stopFull: stop right after the sample that fills the buffer (the idle cycles; a CPU instruction runs to its end).
  runCycles(cyc, per, out, n, stopFull) {
    let used = 0;
    while (used < cyc) {
      const toSample = Math.max(1, Math.ceil(per - this.sampleAcc));
      let step = Math.min(cyc - used, toSample);
      const ev = this.nextEvent();
      if (ev < step) step = ev;
      const m = step - 1;
      if (m > 0) { // the quiet cycles before the last one: the mix cannot change
        this.fastForward(m);
        this.mixSum += this.mix() * m;
        this.mixCount += m;
        this.sampleAcc += m;
      }
      this.apuTick();
      this.mixSum += this.mix();
      this.mixCount++;
      this.sampleAcc += 1;
      used += step;
      if (this.sampleAcc >= per) {
        this.sampleAcc -= per;
        const v = this.mixSum / this.mixCount;
        this.mixSum = 0; this.mixCount = 0;
        // high-pass (removes the DC offset of the chip's output)
        if (!this.hp.primed) { this.hp.x = v; this.hp.primed = true; } // start from the chip's resting level: no step, no click
        const y = v - this.hp.x + 0.996 * this.hp.y;
        this.hp.x = v; this.hp.y = y;
        if (this.oi < n) out[this.oi++] = y * 1.6;
        if (stopFull && this.oi >= n) return used;
      }
    }
    return used;
  }

  // how many CPU cycles until the next change the mix can hear, or the next frame counter step (>= 1: the last of those cycles is the one that changes)
  nextEvent() {
    const A = this.apu;
    const d = A.dmc;
    if (d.on || d.bits < 8 || d.buf >= 0) return 1; // (the sample channel is stepped cycle by cycle)
    const f = A.fc;
    let e = Infinity;
    if (f < 7457) e = 7457 - f; else if (f < 14913) e = 14913 - f; else if (f < 22371) e = 22371 - f; else if (A.five) { if (f < 37281) e = 37281 - f; } else if (f < 29829) e = 29829 - f;
    const first = A.odd ? 2 : 1; // the tick that clocks the pulses for the first time
    const p0 = A.ps[0];
    if (p0.len > 0 && p0.timer >= 8) e = Math.min(e, first + 2 * p0.div);
    const p1 = A.ps[1];
    if (p1.len > 0 && p1.timer >= 8) e = Math.min(e, first + 2 * p1.div);
    const t = A.tri;
    if (t.len > 0 && t.lin > 0 && t.timer >= 2) e = Math.min(e, t.div + 1);
    const nz = A.noi;
    if (nz.len > 0) e = Math.min(e, (nz.div > 0 ? nz.div : 0) + 1);
    return e < 1 ? 1 : e;
  }

  // m cycles in which no event happens: only the counters move (what apuTick does m times)
  fastForward(m) {
    const A = this.apu;
    A.fc += m;
    const nclk = A.odd ? (m >> 1) : ((m + 1) >> 1); // pulse clocks: every other tick
    if (m & 1) A.odd = !A.odd;
    for (let k = 0; k < 2; k++) {
      const p = A.ps[k];
      if (nclk <= p.div) p.div -= nclk;
      else { const r = nclk - (p.div + 1); const per = p.timer + 1; p.div = p.timer - (r % per); p.seq = (p.seq + 1 + Math.floor(r / per)) & 7; }
    }
    const t = A.tri;
    if (m <= t.div) t.div -= m;
    else {
      const r = m - (t.div + 1);
      const per = t.timer + 1;
      t.div = t.timer - (r % per);
      if (t.len > 0 && t.lin > 0 && t.timer >= 2) t.seq = (t.seq + 1 + Math.floor(r / per)) & 31;
    }
    const nz = A.noi;
    const d0 = nz.div > 0 ? nz.div : 0;
    if (m <= d0) nz.div = d0 > 0 ? nz.div - m : nz.div;
    else {
      const r = m - (d0 + 1);
      const per = nz.period + 1;
      nz.div = nz.period - (r % per);
      for (let k = 1 + Math.floor(r / per); k > 0; k--) {
        const fb = (nz.shift & 1) ^ ((nz.shift >> (nz.mode ? 6 : 1)) & 1);
        nz.shift = (nz.shift >> 1) | (fb << 14);
      }
    }
  }

  // ---- 6502 ------------------------------------------------------------------
  tickCpu() {
    const c = this.cpu;
    if (c.pc === SENTINEL) { this.running = false; return 1; }
    const op = this.read(c.pc);
    c.pc = (c.pc + 1) & 0xffff;
    let cyc = 2;
    const rd = (a) => this.read(a & 0xffff);
    const wr = (a, v) => this.write(a & 0xffff, v & 0xff);
    const fetch = () => { const v = this.read(c.pc); c.pc = (c.pc + 1) & 0xffff; return v; };
    const fetch16 = () => { const lo = fetch(); return lo | (fetch() << 8); };
    const setNZ = (v) => { c.p = (c.p & 0x7d) | (v & 0x80) | (v === 0 ? 2 : 0); return v; };
    const push = (v) => { this.write(0x100 + c.sp, v & 0xff); c.sp = (c.sp - 1) & 0xff; };
    const pull = () => { c.sp = (c.sp + 1) & 0xff; return this.read(0x100 + c.sp); };

    // branches
    if ((op & 0x1f) === 0x10) {
      const flag = [0x80, 0x40, 0x01, 0x02][op >> 6];
      const want = (op & 0x20) !== 0;
      const off = fetch();
      if (((c.p & flag) !== 0) === want) {
        const rel = off & 0x80 ? off - 256 : off;
        const old = c.pc;
        c.pc = (c.pc + rel) & 0xffff;
        cyc = 3 + ((old & 0xff00) !== (c.pc & 0xff00) ? 1 : 0);
      }
      return cyc;
    }
    switch (op) {
      case 0x00: { c.pc = (c.pc + 1) & 0xffff; push(c.pc >> 8); push(c.pc); push(c.p | 0x30); c.p |= 4; c.pc = rd(0xfffe) | (rd(0xffff) << 8); return 7; }
      case 0x20: { const a = fetch16(); const r = (c.pc - 1) & 0xffff; push(r >> 8); push(r); c.pc = a; return 6; }
      case 0x40: { c.p = (pull() & 0xcf) | 0x20; const lo = pull(); c.pc = lo | (pull() << 8); return 6; }
      case 0x60: { const lo = pull(); c.pc = ((lo | (pull() << 8)) + 1) & 0xffff; return 6; }
      case 0x08: push(c.p | 0x30); return 3;
      case 0x28: c.p = (pull() & 0xcf) | 0x20; return 4;
      case 0x48: push(c.a); return 3;
      case 0x68: c.a = setNZ(pull()); return 4;
      case 0x88: c.y = setNZ((c.y - 1) & 0xff); return 2;
      case 0xa8: c.y = setNZ(c.a); return 2;
      case 0xc8: c.y = setNZ((c.y + 1) & 0xff); return 2;
      case 0xe8: c.x = setNZ((c.x + 1) & 0xff); return 2;
      case 0x18: c.p &= ~1; return 2;
      case 0x38: c.p |= 1; return 2;
      case 0x58: c.p &= ~4; return 2;
      case 0x78: c.p |= 4; return 2;
      case 0x98: c.a = setNZ(c.y); return 2;
      case 0xb8: c.p &= ~0x40; return 2;
      case 0xd8: c.p &= ~8; return 2;
      case 0xf8: c.p |= 8; return 2;
      case 0x8a: c.a = setNZ(c.x); return 2;
      case 0x9a: c.sp = c.x; return 2;
      case 0xaa: c.x = setNZ(c.a); return 2;
      case 0xba: c.x = setNZ(c.sp); return 2;
      case 0xca: c.x = setNZ((c.x - 1) & 0xff); return 2;
      case 0xea: return 2;
      case 0x4c: c.pc = fetch16(); return 3;
      case 0x6c: { const p = fetch16(); c.pc = rd(p) | (rd((p & 0xff00) | ((p + 1) & 0xff)) << 8); return 5; }
      default: break;
    }
    const cc = op & 3;
    const bbb = (op >> 2) & 7;
    const aaa = op >> 5;
    // effective address (null = immediate/accumulator)
    let addr = -1;
    let extra = 0; // page-cross penalty
    const mode = (m) => {
      switch (m) {
        case 'zp': addr = fetch(); cyc = 3; break;
        case 'zpx': addr = (fetch() + c.x) & 0xff; cyc = 4; break;
        case 'zpy': addr = (fetch() + c.y) & 0xff; cyc = 4; break;
        case 'abs': addr = fetch16(); cyc = 4; break;
        case 'absx': { const b = fetch16(); addr = (b + c.x) & 0xffff; cyc = 4; extra = (b & 0xff00) !== (addr & 0xff00) ? 1 : 0; break; }
        case 'absy': { const b = fetch16(); addr = (b + c.y) & 0xffff; cyc = 4; extra = (b & 0xff00) !== (addr & 0xff00) ? 1 : 0; break; }
        case 'indx': { const z = (fetch() + c.x) & 0xff; addr = rd(z) | (rd((z + 1) & 0xff) << 8); cyc = 6; break; }
        case 'indy': { const z = fetch(); const b = rd(z) | (rd((z + 1) & 0xff) << 8); addr = (b + c.y) & 0xffff; cyc = 5; extra = (b & 0xff00) !== (addr & 0xff00) ? 1 : 0; break; }
        default: break;
      }
    };
    const adc = (v) => {
      const s = c.a + v + (c.p & 1);
      c.p = (c.p & 0xbe) | (s > 255 ? 1 : 0) | ((~(c.a ^ v) & (c.a ^ s) & 0x80) ? 0x40 : 0);
      c.a = setNZ(s & 0xff);
    };
    const cmp = (r, v) => { const t = r - v; c.p = (c.p & 0xfe) | (r >= v ? 1 : 0); setNZ(t & 0xff); };

    if (cc === 1) {
      const modes = ['indx', 'zp', 'imm', 'abs', 'indy', 'zpx', 'absy', 'absx'];
      const m = modes[bbb];
      let v;
      if (m === 'imm') { v = fetch(); cyc = 2; } else {
        mode(m);
        if (aaa === 4) { if (m === 'absx' || m === 'absy') cyc = 5; else if (m === 'indy') cyc = 6; wr(addr, c.a); return cyc; }
        v = rd(addr);
        cyc += extra;
      }
      switch (aaa) {
        case 0: c.a = setNZ(c.a | v); break;
        case 1: c.a = setNZ(c.a & v); break;
        case 2: c.a = setNZ(c.a ^ v); break;
        case 3: adc(v); break;
        case 5: c.a = setNZ(v); break;
        case 6: cmp(c.a, v); break;
        case 7: adc(v ^ 0xff); break;
        default: break;
      }
      return cyc;
    }
    if (cc === 2) {
      const modes = ['imm', 'zp', 'acc', 'abs', 'x', 'zpx', 'x', 'absx'];
      let m = modes[bbb];
      if (aaa === 4 || aaa === 5) { if (m === 'zpx') m = 'zpy'; if (m === 'absx') m = 'absy'; }
      if (m === 'x') { this.unknown.add(op); return 2; }
      if (m === 'acc') {
        let v = c.a;
        switch (aaa) {
          case 0: c.p = (c.p & 0xfe) | (v >> 7); v = (v << 1) & 0xff; break;
          case 1: { const cin = c.p & 1; c.p = (c.p & 0xfe) | (v >> 7); v = ((v << 1) | cin) & 0xff; break; }
          case 2: c.p = (c.p & 0xfe) | (v & 1); v >>= 1; break;
          case 3: { const cin = c.p & 1; c.p = (c.p & 0xfe) | (v & 1); v = (v >> 1) | (cin << 7); break; }
          default: this.unknown.add(op); return 2;
        }
        c.a = setNZ(v);
        return 2;
      }
      if (m === 'imm') {
        if (aaa === 5) { c.x = setNZ(fetch()); return 2; }
        fetch(); this.unknown.add(op); return 2;
      }
      mode(m);
      if (aaa === 4) { wr(addr, c.x); return cyc; }
      if (aaa === 5) { c.x = setNZ(rd(addr)); return cyc + extra; }
      let v = rd(addr);
      switch (aaa) {
        case 0: c.p = (c.p & 0xfe) | (v >> 7); v = (v << 1) & 0xff; break;
        case 1: { const cin = c.p & 1; c.p = (c.p & 0xfe) | (v >> 7); v = ((v << 1) | cin) & 0xff; break; }
        case 2: c.p = (c.p & 0xfe) | (v & 1); v >>= 1; break;
        case 3: { const cin = c.p & 1; c.p = (c.p & 0xfe) | (v & 1); v = (v >> 1) | (cin << 7); break; }
        case 6: v = (v - 1) & 0xff; break;
        case 7: v = (v + 1) & 0xff; break;
        default: break;
      }
      wr(addr, setNZ(v));
      return cyc + 2 + (m === 'absx' ? 1 : 0);
    }
    if (cc === 0) {
      const modes = ['imm', 'zp', 'x', 'abs', 'x', 'zpx', 'x', 'absx'];
      const m = modes[bbb];
      if (m === 'x') { this.unknown.add(op); return 2; }
      if (m === 'imm') {
        const v = fetch();
        if (aaa === 5) c.y = setNZ(v);
        else if (aaa === 6) cmp(c.y, v);
        else if (aaa === 7) cmp(c.x, v);
        else this.unknown.add(op);
        return 2;
      }
      mode(m);
      switch (aaa) {
        case 1: { const v = rd(addr); c.p = (c.p & 0x3d) | (v & 0xc0) | ((c.a & v) === 0 ? 2 : 0); return cyc; }
        case 4: wr(addr, c.y); return cyc;
        case 5: c.y = setNZ(rd(addr)); return cyc + extra;
        case 6: cmp(c.y, rd(addr)); return cyc;
        case 7: cmp(c.x, rd(addr)); return cyc;
        default: this.unknown.add(op); return cyc;
      }
    }
    // cc === 3: undocumented opcodes are not used by normal music drivers
    this.unknown.add(op);
    return 2;
  }

  // ---- sound chip --------------------------------------------------------------
  resetApu() {
    this.apu = {
      p1: newPulse(true), p2: newPulse(false),
      tri: { on: false, ctl: false, linReload: 0, lin: 0, linFlag: false, timer: 0, div: 0, seq: 0, len: 0 },
      noi: { on: false, halt: false, constant: false, vol: 0, envStart: false, envDiv: 0, envDecay: 0, mode: false, period: 4, div: 0, shift: 1, len: 0 },
      dmc: { on: false, loop: false, rate: 428, div: 428, level: 0, addr: 0xc000, len: 0, cur: 0, rem: 0, buf: -1, sh: 0, bits: 8, silent: true },
      fc: 0, five: false, odd: false,
    };
    this.apu.ps = [this.apu.p1, this.apu.p2];
  }

  apuWrite(a, v) {
    const A = this.apu;
    const pulse = (p, base) => {
      switch (a - base) {
        case 0: p.duty = v >> 6; p.halt = !!(v & 0x20); p.constant = !!(v & 0x10); p.vol = v & 15; break;
        case 1: p.sweepOn = !!(v & 0x80); p.sweepPeriod = (v >> 4) & 7; p.sweepNeg = !!(v & 8); p.sweepShift = v & 7; p.sweepReload = true; break;
        case 2: p.timer = (p.timer & 0x700) | v; break;
        case 3: p.timer = (p.timer & 0xff) | ((v & 7) << 8); if (p.on) p.len = LENGTHS[v >> 3]; p.seq = 0; p.envStart = true; break;
        default: break;
      }
    };
    if (a >= 0x4000 && a <= 0x4003) return pulse(A.p1, 0x4000);
    if (a >= 0x4004 && a <= 0x4007) return pulse(A.p2, 0x4004);
    switch (a) {
      case 0x4008: A.tri.ctl = !!(v & 0x80); A.tri.linReload = v & 0x7f; break;
      case 0x400a: A.tri.timer = (A.tri.timer & 0x700) | v; break;
      case 0x400b: A.tri.timer = (A.tri.timer & 0xff) | ((v & 7) << 8); if (A.tri.on) A.tri.len = LENGTHS[v >> 3]; A.tri.linFlag = true; break;
      case 0x400c: A.noi.halt = !!(v & 0x20); A.noi.constant = !!(v & 0x10); A.noi.vol = v & 15; break;
      case 0x400e: A.noi.mode = !!(v & 0x80); A.noi.period = NOISE_PERIOD[v & 15]; break;
      case 0x400f: if (A.noi.on) A.noi.len = LENGTHS[v >> 3]; A.noi.envStart = true; break;
      case 0x4010: A.dmc.loop = !!(v & 0x40); A.dmc.rate = DMC_RATE[v & 15]; break;
      case 0x4011: A.dmc.level = v & 0x7f; break;
      case 0x4012: A.dmc.addr = 0xc000 + v * 64; break;
      case 0x4013: A.dmc.len = v * 16 + 1; break;
      case 0x4015:
        A.p1.on = !!(v & 1); A.p2.on = !!(v & 2); A.tri.on = !!(v & 4); A.noi.on = !!(v & 8);
        if (!A.p1.on) A.p1.len = 0;
        if (!A.p2.on) A.p2.len = 0;
        if (!A.tri.on) A.tri.len = 0;
        if (!A.noi.on) A.noi.len = 0;
        if (v & 16) { if (A.dmc.rem === 0) { A.dmc.cur = A.dmc.addr; A.dmc.rem = A.dmc.len; } A.dmc.on = true; } else { A.dmc.rem = 0; A.dmc.on = false; }
        break;
      case 0x4017:
        A.five = !!(v & 0x80);
        A.fc = 0;
        if (A.five) { this.quarter(); this.half(); }
        break;
      default: break;
    }
  }

  status() {
    const A = this.apu;
    return (A.p1.len > 0 ? 1 : 0) | (A.p2.len > 0 ? 2 : 0) | (A.tri.len > 0 ? 4 : 0) | (A.noi.len > 0 ? 8 : 0) | (A.dmc.rem > 0 ? 16 : 0);
  }

  env(e) {
    if (e.envStart) { e.envStart = false; e.envDecay = 15; e.envDiv = e.vol; } else if (e.envDiv === 0) {
      e.envDiv = e.vol;
      if (e.envDecay > 0) e.envDecay--; else if (e.halt) e.envDecay = 15;
    } else e.envDiv--;
  }

  quarter() {
    const A = this.apu;
    this.env(A.p1); this.env(A.p2); this.env(A.noi);
    const t = A.tri;
    if (t.linFlag) t.lin = t.linReload; else if (t.lin > 0) t.lin--;
    if (!t.ctl) t.linFlag = false;
  }

  half() {
    const A = this.apu;
    for (const p of A.ps) {
      if (!p.halt && p.len > 0) p.len--;
      // sweep
      const change = p.timer >> p.sweepShift;
      const target = p.sweepNeg ? p.timer - change - (p.ones ? 1 : 0) : p.timer + change;
      if (p.sweepDiv === 0 && p.sweepOn && p.sweepShift > 0 && p.timer >= 8 && target <= 0x7ff) p.timer = Math.max(0, target);
      if (p.sweepDiv === 0 || p.sweepReload) { p.sweepDiv = p.sweepPeriod; p.sweepReload = false; } else p.sweepDiv--;
    }
    if (!A.tri.ctl && A.tri.len > 0) A.tri.len--;
    if (!A.noi.halt && A.noi.len > 0) A.noi.len--;
  }

  apuTick() {
    const A = this.apu;
    A.odd = !A.odd;
    // frame counter
    const f = ++A.fc;
    if (f === 7457 || f === 22371) this.quarter();
    else if (f === 14913) { this.quarter(); this.half(); } else if (!A.five && f === 29829) { this.quarter(); this.half(); A.fc = 0; } else if (A.five && f === 37281) { this.quarter(); this.half(); A.fc = 0; }
    // pulses (clocked every 2nd cpu cycle)
    if (A.odd) {
      const p0 = A.ps[0];
      const p1 = A.ps[1];
      if (p0.div === 0) { p0.div = p0.timer; p0.seq = (p0.seq + 1) & 7; } else p0.div--;
      if (p1.div === 0) { p1.div = p1.timer; p1.seq = (p1.seq + 1) & 7; } else p1.div--;
    }
    // triangle (every cpu cycle)
    const t = A.tri;
    if (t.div === 0) {
      t.div = t.timer;
      if (t.len > 0 && t.lin > 0 && t.timer >= 2) t.seq = (t.seq + 1) & 31;
    } else t.div--;
    // noise
    const n = A.noi;
    if (n.div <= 0) {
      n.div = n.period;
      const fb = (n.shift & 1) ^ ((n.shift >> (n.mode ? 6 : 1)) & 1);
      n.shift = (n.shift >> 1) | (fb << 14);
    } else n.div--;
    // dmc
    const d = A.dmc;
    if (d.on || d.bits < 8 || d.buf >= 0) {
      if (d.buf < 0 && d.rem > 0) {
        d.buf = this.read(d.cur);
        d.cur = d.cur === 0xffff ? 0x8000 : d.cur + 1;
        if (--d.rem === 0) { if (d.loop) { d.cur = d.addr; d.rem = d.len; } else d.on = false; }
      }
      if (--d.div <= 0) {
        d.div = d.rate;
        if (!d.silent) {
          if (d.sh & 1) { if (d.level <= 125) d.level += 2; } else if (d.level >= 2) d.level -= 2;
          d.sh >>= 1;
        }
        if (--d.bits <= 0) {
          d.bits = 8;
          if (d.buf < 0) d.silent = true; else { d.silent = false; d.sh = d.buf; d.buf = -1; }
        }
      }
    }
  }

  mix() {
    const A = this.apu;
    let pv = 0; // (the two pulse channels written out: this runs once per CPU cycle, 1.8 million times a second per voice)
    const p0 = A.ps[0];
    if (p0.len > 0 && p0.timer >= 8 && DUTY_FLAT[(p0.duty << 3) | p0.seq]) {
      if (p0.sweepNeg || p0.timer + (p0.timer >> p0.sweepShift) <= 0x7ff) pv += p0.constant ? p0.vol : p0.envDecay;
    }
    const p1 = A.ps[1];
    if (p1.len > 0 && p1.timer >= 8 && DUTY_FLAT[(p1.duty << 3) | p1.seq]) {
      if (p1.sweepNeg || p1.timer + (p1.timer >> p1.sweepShift) <= 0x7ff) pv += p1.constant ? p1.vol : p1.envDecay;
    }
    const t = A.tri.seq >= 0 ? TRI_SEQ[A.tri.seq] : 0;
    const n = A.noi;
    const nv = n.len > 0 && !(n.shift & 1) ? (n.constant ? n.vol : n.envDecay) : 0;
    return PULSE_TABLE[pv] + TND_TABLE[3 * t + 2 * nv + A.dmc.level];
  }
}

// ---------------------------------------------------------------------------
// WebAudio wrapper. The sound is made of "voices", each one a copy of the NSF player with its own volume
// ramp, so nothing ever starts or stops abruptly (that is what made clicks):
//   room music    two voices that take turns (a new song fades in while the old one fades out)
//   sound effects two voices that take turns (a new effect never chops the one still sounding)
//   transceiver   the idle page's music
//   alert         the alert music (it can be paused and resumed within one alert)
// musicGain / sfxGain are 0..1 (the volume settings); volume is the overall level at 100%.
// ---------------------------------------------------------------------------
const SFX_VOICES = 8; // sound effect voices (each is a whole NES sound chip being worked out for every sample)
const SFX_CAP = 6; // ... but only this many may sound at once (more is CPU time the browser may not have: the sound then skips / chirps); the oldest is taken over
const SFX_CAP_BUSY = 3; // the cap while the computer is struggling (see NsfAudio.load: render time measured every callback)
const SFX_REPEAT_MS = 50; // the same effect asked for again within this time is not started a second time (two copies of it only make it louder / clip)
const PUMP_CHUNK = 512; // samples worked out at a time by pump() (about 12 ms of sound)
const PUMP_AHEAD = 2048; // sound kept ready ahead of the speakers (46 ms): the audio callback then only has to copy it
const PUMP_AHEAD_MAX = 8192; // ... but when the sound runs dry (a slow computer, a heavy scene) it keeps up to this much (186 ms) ready, and goes back to PUMP_AHEAD after a calm minute
const RING = 16384; // ring buffer length (samples)
const FAST = 0.006; // seconds a normal start / stop ramp takes (long enough to be click-free)

class Voice {
  constructor(bytes) {
    this.nsf = new NsfEngine(bytes);
    this.eng = this.nsf;
    this.kss = null; // the KSS player, made the first time this voice plays KSS music
    this.gain = 0;
    this.target = 0;
    this.rampSec = FAST;
    this.live = false; // still has to be rendered (playing, or fading out)
    this.quiet = 0; // samples of silence in a row (sound effects end by themselves)
    this.startedAt = 0; // order a sound effect voice was last used in (the oldest is taken over when all are busy)
    this.sfxTrack = -1;
    this.limitLeft = 0; // samples this sound may still play (a sound effect that is only meant to play its first moments: the dog's alert snippet); 0 = no limit
  }

  // alt = null for the NSF, or { kind: 'kss', bytes, opts, song, start, end } / { kind: 'mp3', clip, start, end } to play one of the other kinds of music
  begin(track, loopStart = 0, loopEnd = 0, rampSec = FAST, seekSec = 0, rate = 44100, alt = null) {
    if (alt && alt.kind === 'mp3') {
      this.eng = new Mp3Engine(alt.clip);
      this.eng.start(0, alt.start || 0, alt.end || 0);
    } else if (alt) {
      try {
        if (!this.kss) this.kss = new KssEngine(alt.bytes, alt.opts);
        this.eng = this.kss;
        this.eng.start(alt.song, alt.start || 0, alt.end || 0);
      } catch { this.eng = this.nsf; this.eng.start(track, loopStart, loopEnd); }
    } else {
      this.eng = this.nsf;
      this.eng.start(track, loopStart, loopEnd);
    }
    if (!seekSec && alt && alt.seek > 0) seekSec = alt.seek; // an MSX song that starts part-way in (config.js KSS_TRACKS)
    if (seekSec > 0) { // start part-way in: run the player silently up to that point
      const scratch = new Float32Array(2048);
      const warm = Math.min(seekSec, 0.4);
      if (this.eng.skip) this.eng.skip(seekSec - warm); // fast, silent
      for (let n = Math.round((this.eng.skip ? warm : seekSec) * rate); n > 0; n -= scratch.length) this.eng.fill(scratch.length <= n ? scratch : scratch.subarray(0, n), rate);
    }
    this.gain = 0;
    this.target = 1;
    this.rampSec = rampSec;
    this.live = true;
    this.quiet = 0;
    this.limitLeft = 0;
  }

  fade(sec) { this.target = 0; this.rampSec = sec; }
}

export class NsfAudio {
  constructor() {
    this.voices = null;
    this.ctx = null;
    this.node = null;
    this.playing = false; // the room music is supposed to be sounding
    this.track = -1;
    this.userPaused = false; // the M screen's PAUSE button
    this.bgmPaused = false; // the room music stands still (and silent) until this is false again
    this.bgmResumeSec = FAST; // how long its fade back in takes
    this.sfxTrack = -1;
    this.auxPlaying = false;
    this.alertPlaying = false;
    this.volume = 0.5; // overall level (the chip's output is quiet-ish; this is the loudness at 100%)
    this.musicGain = 1;
    this.sfxGain = 1;
    this.muted = false;
    this.bgmCur = 0;
    this.sfxCur = 0;
    this.sfxSeq = 0;
    this.source = 'nsf'; // 'nsf' or 'kss': where the MUSIC (room music, alert, pause / options music) comes from
    this.kssBytes = null;
    this.kssOpts = {};
    this.kssData = { tracks: {} }; // data/music/kss.json: which KSS song replaces which game track (optional)
    this.mp3 = []; // [{ name, clip }] the decoded MP3 files (music player only)
    this.getMusicData = null; // () => the music data (names / loop points of the NSF, KSS and MP3 tracks)
    this.lastPlay = null;
    this.lastAux = null;
    this.sfxCap = SFX_CAP;
    this.stat = { callbacks: 0, gaps: 0, direct: 0, pumped: 0, maxMs: 0, load: 0, clipped: 0, skippedRepeats: 0, lastAt: 0 }; // audio health: audio.stats() in the console
  }

  // ---- one-shot samples (a short decoded sound mixed in with the effects: the water splash). Volume = the SFX setting.
  async loadSample(name, url) {
    try {
      this.unlock();
      if (!this.ctx) return false;
      const buf = await this.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      (this.samples = this.samples || {})[name] = buf.getChannelData(0).slice();
      return true;
    } catch { return false; }
  }
  playSample(name, gain = 1) {
    const d = this.samples && this.samples[name];
    if (!d) { if (!this.sampleWanted) { this.sampleWanted = true; this.loadSample(name, `assets/sfx/${name}.wav`).then(() => { this.sampleWanted = false; }); } return; }
    (this.live = this.live || []).push({ d, pos: 0, gain });
    if (this.live.length > 6) this.live.shift();
  }

  // audio health since the page opened: gaps = callbacks that came late (the sound stuttered), load = share of the callback's time the sound took (smoothed)
  stats() {
    const s = this.stat;
    return { callbacks: s.callbacks, direct: s.direct, pumped: s.pumped, gaps: s.gaps, maxMs: Math.round(s.maxMs * 10) / 10, load: Math.round(s.load * 100) / 100, clippedBuffers: s.clipped, skippedRepeats: s.skippedRepeats, sfxCap: this.sfxCap,
      live: this.voices ? [...this.voices.sfx, this.voices.sense, this.voices.blip, this.voices.aux, this.voices.alert, ...this.voices.bgm].filter((v) => v.live).length : 0 };
  }

  load(bytes) {
    this.nsfBytes = bytes;
    const mk = () => new Voice(bytes);
    this.voices = { bgm: [mk(), mk()], sfx: Array.from({ length: SFX_VOICES }, mk), aux: mk(), alert: mk(), sense: mk(), blip: mk() };
    this.total = this.voices.aux.nsf.info.total;
    this.playing = false;
  }

  // run the given tracks (0-based) silently once on a throw-away player, so the first real play of a menu sound is not also the first time the
  // sound chip code runs (used by the boot preload in main.js)
  warm(tracks) {
    if (!this.nsfBytes) return;
    const scratch = new Float32Array(4096);
    for (const t of tracks) {
      if (t < 0 || t >= this.total) continue;
      const e = new NsfEngine(this.nsfBytes);
      e.start(t, 0, 0);
      e.fill(scratch, 44100);
    }
  }

  // the KSS (MSX music) file. opts: { gain, hz }. data: { tracks: { "<game track>": { song, start, end } } }
  loadKss(bytes, data = null, opts = {}) {
    this.kssBytes = bytes;
    this.kssOpts = opts;
    this.kssData = data && data.tracks ? data : { tracks: {} };
    try { this.kssTotal = new KssEngine(bytes, opts).info.total; } catch { this.kssBytes = null; }
  }

  get kssReady() { return Boolean(this.kssBytes); }

  setSource(src) {
    const want = src === 'kss' && this.kssReady ? 'kss' : 'nsf';
    if (want === this.source) return;
    this.source = want;
    const lp = this.lastPlay;
    if (lp && this.playing && !lp.src) this.play(lp.track, lp.ls, lp.le); // the room music changes over at once
    const la = this.lastAux;
    if (la && this.auxPlaying && !la.src) this.playAux(la.track, la.ls, la.le); // so does the pause / options music
  }

  totalFor(src) { return src === 'kss' ? (this.kssBytes ? this.kssTotal || 0 : 0) : src === 'mp3' ? this.mp3.length : this.total || 0; }

  // which kind of music to use. src: 'nsf' / 'kss' / 'mp3' = that kind, track = its own track number (the music player);
  // anything else = the game's music: the NSF track number, played from the KSS when the MUSIC option says so.
  // Returns { ok, alt } where alt is what Voice.begin needs (null = the NSF).
  resolve(track, src, ls = 0, le = 0) {
    if (src === 'kss' || src === 'mp3') {
      if (track < 0 || track >= this.totalFor(src)) return { ok: false };
      if (src === 'mp3') return { ok: true, alt: { kind: 'mp3', clip: this.mp3[track].clip, start: ls, end: le } };
      return { ok: true, alt: { kind: 'kss', bytes: this.kssBytes, opts: this.kssOpts, song: track, start: ls, end: le } };
    }
    if (track < 0 || track >= this.total) return { ok: false };
    if (src === 'nsf' || src === true || this.source !== 'kss' || !this.kssBytes) return { ok: true, alt: null };
    const e = (this.kssData.tracks || {})[track + 1];
    if (!e || !Number.isInteger(e.song)) return { ok: true, alt: null }; // not replaced by an MSX song: it stays NSF
    const song = e.song;
    if (song < 0 || song >= (this.kssTotal || 256)) return { ok: true, alt: null };
    const md = this.getMusicData ? this.getMusicData() : null;
    const l = (md && md.kss && md.kss[song + 1]) || {};
    return { ok: true, alt: { kind: 'kss', bytes: this.kssBytes, opts: this.kssOpts, song, start: l.start || 0, end: l.end > l.start ? l.end : 0, seek: e.seek > 0 ? e.seek : 0 } };
  }

  get engine() { return this.voices && this.voices.bgm[this.bgmCur].eng; } // the room music's player
  get sfxPlaying() { return Boolean(this.voices && this.voices.sfx.some((v) => v.live && v.target > 0)); }

  // call from a click / key press so the browser lets sound start
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.node = this.ctx.createScriptProcessor(2048, 0, 1);
        const buf = new Float32Array(2048);
        this.node.onaudioprocess = (e) => this.deliver(e.outputBuffer.getChannelData(0), buf);
        this.node.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { /* no audio available */ }
  }

  // The sound is worked out in small pieces by pump(), once per game frame, and kept in a ring buffer: the audio callback (which the browser runs on the
  // same thread as the game, and which used to have to work out 2048 samples of sound in one go, 20 - 70 ms at a time) now only copies. When the game frame
  // is not running (the tab is in the background) the ring runs dry and the callback works the sound out itself, as it always did.
  deliver(out, buf) {
    const need = out.length;
    if (!this.ring) { this.ring = new Float32Array(RING); this.rd = 0; this.wr = 0; this.chunk = new Float32Array(PUMP_CHUNK); this.chunkBuf = new Float32Array(PUMP_CHUNK); }
    const have = this.wr - this.rd;
    const now = performance.now();
    if (this.stat.lastAt && now - this.stat.lastAt > (need / this.ctx.sampleRate) * 1000 * 1.7) this.stat.gaps++; // this callback came late (the page was busy): the sound stuttered
    this.stat.lastAt = now;
    this.stat.callbacks++;
    if (have >= need) { // the usual case: the sound is ready
      for (let i = 0; i < need; i++) out[i] = this.ring[(this.rd + i) % RING];
      this.rd += need;
      return;
    }
    // not enough ready (the game frame is not running, or it was late): work out a whole quantum now so the sound goes on without a break.
    // The sound that is ready comes first, then the new; what is over (as many samples as were ready) is kept for the next callback.
    this.stat.direct++;
    if (this.stat.pumped > 80 && (typeof document === 'undefined' || document.visibilityState === 'visible')) { this.ahead = Math.min(PUMP_AHEAD_MAX, (this.ahead || PUMP_AHEAD) + 1024); this.calmAt = performance.now(); } // ran dry: keep more sound ready from now on (the page was too busy to keep up)
    if (!this.tmp || this.tmp.length !== need) this.tmp = new Float32Array(need);
    this.render(this.tmp, buf);
    for (let i = 0; i < have; i++) out[i] = this.ring[(this.rd + i) % RING];
    for (let i = have; i < need; i++) out[i] = this.tmp[i - have];
    this.rd = 0;
    this.wr = have;
    for (let i = 0; i < have; i++) this.ring[i] = this.tmp[need - have + i];
  }

  // called once per game frame: keep PUMP_AHEAD samples ready, spending at most maxMs
  pump(maxMs = 6) {
    if (!this.voices || !this.ctx || !this.ring) return;
    const t0 = performance.now();
    const rate = this.ctx.sampleRate;
    const st = this.stat;
    if (this.ahead > PUMP_AHEAD && t0 - (this.calmAt || 0) > 60000) { this.ahead = Math.max(PUMP_AHEAD, this.ahead - 1024); this.calmAt = t0; } // a calm minute: less delay again
    const ahead = this.ahead || PUMP_AHEAD;
    while (this.wr - this.rd < ahead && performance.now() - t0 < maxMs) {
      const c0 = performance.now();
      this.renderVoices(this.chunk, this.chunkBuf);
      for (let i = 0; i < PUMP_CHUNK; i++) this.ring[(this.wr + i) % RING] = this.chunk[i];
      this.wr += PUMP_CHUNK;
      st.load = st.load * 0.95 + ((performance.now() - c0) / ((PUMP_CHUNK / rate) * 1000)) * 0.05;
      st.pumped++;
      st.maxMs = Math.max(st.maxMs, performance.now() - c0);
      this.adapt();
    }
  }

  render(out, buf) {
    const t0 = performance.now();
    const st = this.stat;
    const budget = (out.length / (this.ctx ? this.ctx.sampleRate : 44100)) * 1000;
    this.renderVoices(out, buf);
    const ms = performance.now() - t0;
    st.maxMs = Math.max(st.maxMs, ms);
    st.load = st.load * 0.9 + (ms / budget) * 0.1;
    this.adapt();
  }

  // struggling: fewer effects at once (they are the voices that can pile up); relaxed again when it is easy
  adapt() {
    const st = this.stat;
    if (st.load > 0.55 && this.sfxCap !== SFX_CAP_BUSY) this.sfxCap = SFX_CAP_BUSY;
    else if (st.load < 0.3 && this.sfxCap !== SFX_CAP) this.sfxCap = SFX_CAP;
  }

  renderVoices(out, buf) {
    out.fill(0);
    const V = this.voices;
    if (!V || this.muted || buf.length !== out.length) return;
    const rate = this.ctx.sampleRate;
    const bgm = V.bgm[this.bgmCur];
    // the room music sounds only when it is meant to and nothing has paused it
    const bgmWant = this.playing && !this.bgmPaused && !this.userPaused ? 1 : 0;
    if (bgmWant && bgm.target === 0 && bgm.live) { bgm.target = 1; bgm.rampSec = this.bgmResumeSec; this.bgmResumeSec = FAST; }
    if (!bgmWant && bgm.target === 1) { bgm.target = 0; bgm.rampSec = this.bgmPauseSec || FAST; }
    const list = this.list || (this.list = []);
    list.length = 0;
    list.push(...[[bgm, this.musicGain], [V.bgm[1 - this.bgmCur], this.musicGain], ...V.sfx.map((v) => [v, this.sfxGain]), [V.aux, this.musicGain], [V.alert, this.musicGain], [V.sense, this.sfxGain], [V.blip, this.sfxGain]]);
    for (const [v, g] of list) {
      if (!v.live) continue;
      if (v.target === 0 && v.gain <= 0) {
        // faded out. The current room music and the alert music may be only paused: they keep their place
        // (not rendered, so the song stands still). Everything else is finished.
        const keep = (v === bgm && this.playing) || (v === V.alert && this.alertPaused);
        if (!keep) v.live = false;
        if (v === V.aux) this.auxPlaying = false;
        continue;
      }
      v.eng.fill(buf, rate);
      if (v.limitLeft > 0) { v.limitLeft -= out.length; if (v.limitLeft <= 0) { v.limitLeft = 0; v.fade(FAST); } }
      const step = 1 / Math.max(1, v.rampSec * rate);
      const vol = this.volume * g;
      let peak = 0;
      for (let i = 0; i < out.length; i++) {
        if (v.gain < v.target) v.gain = Math.min(v.target, v.gain + step);
        else if (v.gain > v.target) v.gain = Math.max(v.target, v.gain - step);
        out[i] += buf[i] * v.gain * vol;
        const a = Math.abs(buf[i]);
        if (a > peak) peak = a;
      }
      if (V.sfx.includes(v) || v === V.sense || v === V.blip) { // a sound effect ends once it has been quiet for a while
        v.quiet = peak < 0.004 ? v.quiet + out.length : 0;
        if (v.quiet > rate * 1.2 && v.target > 0) v.fade(FAST);
      }
    }
    if (this.live && this.live.length) { // the one-shot samples
      for (const sm of this.live) { const vol = this.volume * this.sfxGain * sm.gain; for (let i = 0; i < out.length && sm.pos < sm.d.length; i++) out[i] += sm.d[sm.pos++] * vol; }
      this.live = this.live.filter((sm) => sm.pos < sm.d.length);
    }
    // soft limiter: several voices on top of each other no longer hard-clip (that is the crackle / chirp); quiet sound is untouched
    let clipped = false;
    for (let i = 0; i < out.length; i++) {
      const x = out[i];
      const a = x < 0 ? -x : x;
      if (a > 0.7) { clipped = true; const y = 0.7 + (1 - 0.7) * Math.tanh((a - 0.7) / (1 - 0.7)); out[i] = x < 0 ? -y : y; }
    }
    if (clipped) this.stat.clipped++;
  }

  // ---- room music: track is 0-based; loopStart / loopEnd in seconds
  // keepSame (the game's room music): when what is asked for is already playing (the same NSF track, or the same MSX song: tracks 2 and 7 are both
  // song 45), it just keeps playing instead of starting over
  play(track, loopStart = 0, loopEnd = 0, src = null, seekSec = 0, keepSame = false) {
    const r = this.voices ? this.resolve(track, src, loopStart, loopEnd) : { ok: false };
    if (!r.ok) return this.stop();
    this.unlock();
    const key = r.alt ? `${r.alt.kind}:${r.alt.song ?? ''}:${r.alt.start || 0}:${r.alt.end || 0}` : `nsf:${track}:${loopStart}:${loopEnd}`;
    if (keepSame && this.playing && this.playKey === key && this.voices.bgm[this.bgmCur].live && this.voices.bgm[this.bgmCur].target > 0) {
      this.lastPlay = { track, ls: loopStart, le: loopEnd, src };
      this.track = track;
      return;
    }
    this.playKey = key;
    this.lastPlay = { track, ls: loopStart, le: loopEnd, src };
    this.voices.bgm[this.bgmCur].fade(FAST);
    this.bgmCur = 1 - this.bgmCur;
    this.voices.bgm[this.bgmCur].begin(track, loopStart, loopEnd, FAST, seekSec, (this.ctx && this.ctx.sampleRate) || 44100, r.alt);
    this.track = track;
    this.playSrc = src || 'game';
    this.playing = true;
  }

  // looks for the natural loop of an NSF track / KSS song (0-based) with a spare player; { start, end } in seconds or null
  findLoop(src, track, maxSec = 240) {
    try {
      const eng = src === 'kss' ? new KssEngine(this.kssBytes, this.kssOpts) : new NsfEngine(this.nsfBytes);
      return findLoop(eng, track, maxSec);
    } catch { return null; }
  }

  stop() {
    if (!this.voices) return;
    this.voices.bgm[this.bgmCur].fade(FAST);
    this.playing = false;
    this.track = -1;
  }

  // ---- the transceiver page's music (0-based track)
  playAux(track, loopStart = 0, loopEnd = 0, src = null, seekSec = 0) {
    const r = this.voices ? this.resolve(track, src, loopStart, loopEnd) : { ok: false };
    if (!r.ok) return;
    this.unlock();
    this.lastAux = { track, ls: loopStart, le: loopEnd, src };
    this.voices.aux.begin(track, loopStart, loopEnd, FAST, seekSec, 44100, r.alt);
    this.auxPlaying = true;
  }

  stopAux() { if (this.voices) this.voices.aux.fade(FAST); this.auxPlaying = false; }

  // ---- the alert music: start it, pause it (back to the room music at once), resume it, or fade it out
  playAlert(track, seekSec = 0) {
    const r = this.voices ? this.resolve(track, null) : { ok: false };
    if (!r.ok) return;
    this.unlock();
    this.alertPaused = false;
    this.voices.alert.begin(track, 0, 0, FAST, seekSec, (this.ctx && this.ctx.sampleRate) || 44100, r.alt);
    this.alertPlaying = true;
  }

  pauseAlert() { // grace over without a chase: the room music comes straight back
    if (!this.voices) return;
    this.alertPaused = true;
    this.voices.alert.fade(FAST);
    this.alertPlaying = false;
    this.bgmResumeSec = FAST;
  }

  resumeAlert() {
    if (!this.voices) return;
    this.alertPaused = false;
    const v = this.voices.alert;
    v.target = 1;
    v.rampSec = FAST;
    v.live = true;
    this.alertPlaying = true;
  }

  stopAlert(fadeSec = 1.2) { // the alert is over: it fades out while the room music fades back in
    if (!this.voices) return;
    this.alertPaused = false;
    this.voices.alert.fade(fadeSec);
    this.alertPlaying = false;
    this.bgmResumeSec = fadeSec;
  }

  // ---- sound effects: any NSF track (0-based); a new one never cuts the one still sounding
  playSfx(track, exclusive = false, limitSec = 0) { // exclusive: a copy of the same track that is still sounding is cut off (quick fade) and this one starts over
    if (!this.voices || track < 0 || track >= this.total) return;
    this.unlock();
    if (exclusive) for (const x of this.voices.sfx) if (x.live && x.target > 0 && x.sfxTrack === track) x.fade(FAST);
    // a free voice first (one that is not sounding); only when every voice is busy is the oldest one taken over
    const pool = this.voices.sfx;
    const now = performance.now();
    if (pool.some((x) => x.live && x.target > 0 && x.sfxTrack === track && now - x.startedMs < SFX_REPEAT_MS)) { this.stat.skippedRepeats++; return; }
    const sounding = pool.filter((x) => x.live && !(x.target === 0 && x.gain <= 0));
    const free = () => pool.find((x) => !x.live || (x.target === 0 && x.gain <= 0));
    if (sounding.length >= this.sfxCap) { // too many at once: the oldest fades out (a quick ramp, no click) while the new one takes another voice
      const oldest = sounding.filter((x) => x.target > 0).reduce((a, b) => (b.startedAt < a.startedAt ? b : a), sounding[0]);
      if (oldest) oldest.fade(FAST);
    }
    let v = free();
    if (!v) v = sounding.reduce((a, b) => (b.startedAt < a.startedAt ? b : a), sounding[0]) || pool[0]; // (all voices busy: the oldest is taken over)
    v.begin(track);
    if (limitSec > 0) v.limitLeft = Math.round(limitSec * ((this.ctx && this.ctx.sampleRate) || 44100));
    v.sfxTrack = track;
    v.startedAt = ++this.sfxSeq;
    v.startedMs = now;
    this.sfxTrack = track;
  }

  // a sound effect on its own channel (the dogs' 'sense' sound): it neither cuts nor is cut by the other sound effects, and the music goes on
  playSense(track, limitSec = 0) { // limitSec: only this many seconds of it play (counted in rendered samples, so it ends on time whatever the game is doing: a room change, a menu, the window out of focus)
    if (!this.voices || track < 0 || track >= this.total) return;
    this.unlock();
    this.voices.sense.begin(track);
    if (limitSec > 0) this.voices.sense.limitLeft = Math.round(limitSec * ((this.ctx && this.ctx.sampleRate) || 44100));
  }

  // the text letter blip, on its own channel: it neither cuts nor is cut by the other sound effects (the item pickup sound...)
  playBlip(track) {
    if (!this.voices || track < 0 || track >= this.total) return;
    this.unlock();
    this.voices.blip.begin(track);
  }

  stopSense() { if (this.voices) this.voices.sense.fade(FAST); }

  // cut the sound effect only if it is still this track (0-based); a different sound that came after (a gunshot...) goes on
  stopSfxIf(track) { if (this.voices) for (const v of this.voices.sfx) if (v.live && v.sfxTrack === track) v.fade(FAST); }

  stopSfx() { if (this.voices) for (const v of this.voices.sfx) v.fade(FAST); }

  get time() { return this.engine && this.playing ? this.engine.time : 0; }
}

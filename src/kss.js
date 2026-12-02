// ---------------------------------------------------------------------------
// KSS player: MSX music files (.kss). A Z80 runs the song's own player code and drives three sound chips:
//   PSG  (AY-3-8910, ports A0 / A1)       SCC / SCC+ (wave chip in the cartridge, memory 9800 / B800)
//   OPLL (YM2413 "MSX-MUSIC" FM, ports 7C / 7D)
// SN76489 and MSX-AUDIO are not supported (the writes are ignored). Written from scratch, no libraries.
//
// It has the same small interface as NsfEngine (start / fill / time / info.total / snapshot / restore), so the
// game's audio code can use either one:
//   const eng = new KssEngine(bytes);
//   eng.start(songIndex, loopStartSec, loopEndSec);   // song is 0-based
//   eng.fill(float32Array, sampleRate);
//
// A KSS file has no loop points, so loops use the same snapshot trick as the NSF player: at the loop START the
// whole player is saved, at the loop END it is put back.
// ---------------------------------------------------------------------------
import { Z80 } from './z80.js?v=mx5gra86';

const TICK_HZ = 1789772.5 / 16; // internal mixing rate: one tick = 16 PSG clocks (= 32 MSX clocks)
const OPLL_HZ = 3579545 / 72;
const IDLE = 0x00f0; // an init / play routine "returns" here when it is done

// ---- PSG -----------------------------------------------------------------------
const PSG_VOL = new Float32Array(16);
for (let i = 1; i < 16; i++) PSG_VOL[i] = Math.pow(2, (i - 15) / 2);

class Psg {
  constructor() {
    this.reg = new Uint8Array(16);
    this.addr = 0;
    this.cnt = [0, 0, 0];
    this.out = [0, 0, 0];
    this.noiseCnt = 0; this.lfsr = 1; this.noiseOut = 1;
    this.envCnt = 0; this.envVol = 0; this.envDir = 1; this.envHold = false; this.envPos = 0;
  }

  write(r, v) {
    r &= 15;
    this.reg[r] = r === 1 || r === 3 || r === 5 ? v & 15 : r === 6 ? v & 31 : r === 13 ? v & 15 : v;
    if (r === 13) { // restart the envelope
      const att = (v & 4) !== 0;
      this.envDir = att ? 1 : -1; this.envVol = att ? 0 : 15; this.envHold = false; this.envCnt = 0;
    }
  }

  stepEnv() {
    const shape = this.reg[13];
    if (this.envHold) return;
    const nv = this.envVol + this.envDir;
    if (nv >= 0 && nv <= 15) { this.envVol = nv; return; }
    // the ramp is finished
    if (!(shape & 8)) { this.envVol = 0; this.envHold = true; return; }
    const att = (shape & 4) !== 0, alt = (shape & 2) !== 0;
    if (shape & 1) { this.envVol = (att !== alt) ? 15 : 0; this.envHold = true; return; }
    if (alt) { this.envDir = -this.envDir; this.envVol = this.envDir > 0 ? 0 : 15; } else this.envVol = this.envDir > 0 ? 0 : 15;
  }

  tick() { // one tick = 16 chip clocks = 2 units of 8 clocks
    const R = this.reg;
    for (let c = 0; c < 3; c++) {
      let per = R[c * 2] | (R[c * 2 + 1] << 8);
      if (per < 1) per = 1;
      this.cnt[c] += 2;
      while (this.cnt[c] >= per) { this.cnt[c] -= per; this.out[c] ^= 1; }
    }
    this.noiseCnt += 2;
    const np = Math.max(1, R[6]) * 2;
    while (this.noiseCnt >= np) {
      this.noiseCnt -= np;
      const bit = (this.lfsr ^ (this.lfsr >> 3)) & 1;
      this.lfsr = (this.lfsr >> 1) | (bit << 16);
      this.noiseOut = this.lfsr & 1;
    }
    this.envCnt += 2;
    const ep = Math.max(1, R[11] | (R[12] << 8)) * 2;
    while (this.envCnt >= ep) { this.envCnt -= ep; this.stepEnv(); }
    let sum = 0;
    const mix = R[7];
    for (let c = 0; c < 3; c++) {
      const on = (this.out[c] | (mix >> c) & 1) & (this.noiseOut | (mix >> (c + 3)) & 1);
      if (!on) continue;
      const a = R[8 + c];
      sum += PSG_VOL[a & 16 ? this.envVol : a & 15];
    }
    return sum;
  }
}

// ---- SCC -----------------------------------------------------------------------
class Scc {
  constructor() {
    this.wave = new Int8Array(32 * 5);
    this.period = new Uint16Array(5);
    this.vol = new Uint8Array(5);
    this.enable = 0;
    this.acc = new Float32Array(5);
    this.pos = new Uint8Array(5);
    this.plus = false;
  }

  write(plus, off, v) {
    if (plus) this.plus = true; else if (off < 0x90) this.plus = this.plus && false;
    if (!plus) { // SCC: 4 waves (channel 5 shares channel 4's), registers at 80..8F
      if (off < 0x80) { this.wave[off] = v << 24 >> 24; return; }
      off -= 0x80;
      if (off < 10) { const c = off >> 1; this.period[c] = off & 1 ? (this.period[c] & 0xff) | ((v & 15) << 8) : (this.period[c] & 0xf00) | v; if (off & 1) this.pos[c] = 0; return; }
      if (off < 15) { this.vol[off - 10] = v & 15; return; }
      if (off === 15) this.enable = v & 31;
      return;
    }
    if (off < 0xa0) { this.wave[off] = v << 24 >> 24; return; } // SCC+: 5 separate waves, registers at A0..AF
    off -= 0xa0;
    if (off < 10) { const c = off >> 1; this.period[c] = off & 1 ? (this.period[c] & 0xff) | ((v & 15) << 8) : (this.period[c] & 0xf00) | v; if (off & 1) this.pos[c] = 0; return; }
    if (off < 15) { this.vol[off - 10] = v & 15; return; }
    if (off === 15) this.enable = v & 31;
  }

  tick() {
    let sum = 0;
    for (let c = 0; c < 5; c++) {
      const per = this.period[c] + 1;
      this.acc[c] += 32;
      while (this.acc[c] >= per) { this.acc[c] -= per; this.pos[c] = (this.pos[c] + 1) & 31; }
      if (!(this.enable & (1 << c)) || !this.vol[c]) continue;
      const base = c === 4 && !this.plus ? 96 : c * 32; // plain SCC: channel 5 plays channel 4's wave
      sum += this.wave[base + this.pos[c]] * this.vol[c];
    }
    return sum / (128 * 15);
  }
}

// ---- OPLL (YM2413) ---------------------------------------------------------------
// instrument ROM: 15 melodic instruments + 3 rhythm entries; bytes as in the chip's patch ROM
const PATCH = [
  [0x71, 0x61, 0x1e, 0x17, 0xd0, 0x78, 0x00, 0x17], [0x13, 0x41, 0x1a, 0x0d, 0xd8, 0xf7, 0x23, 0x13],
  [0x13, 0x01, 0x99, 0x00, 0xf2, 0xc4, 0x11, 0x23], [0x31, 0x61, 0x0e, 0x07, 0xa8, 0x64, 0x70, 0x27],
  [0x32, 0x21, 0x1e, 0x06, 0xe0, 0x76, 0x00, 0x28], [0x31, 0x22, 0x16, 0x05, 0xe0, 0x71, 0x00, 0x18],
  [0x21, 0x61, 0x1d, 0x07, 0x82, 0x81, 0x11, 0x07], [0x33, 0x21, 0x2d, 0x13, 0xb0, 0x70, 0x00, 0x07],
  [0x61, 0x61, 0x1b, 0x06, 0x64, 0x65, 0x10, 0x17], [0x41, 0x61, 0x0b, 0x18, 0x85, 0xf7, 0x71, 0x07],
  [0x33, 0x01, 0x83, 0x11, 0xea, 0xef, 0x10, 0x04], [0x17, 0xc1, 0x24, 0x07, 0xf8, 0xf8, 0x22, 0x12],
  [0x61, 0x50, 0x0c, 0x05, 0xc2, 0xf5, 0x20, 0x42], [0x01, 0x01, 0x55, 0x03, 0xc9, 0x95, 0x03, 0x02],
  [0x61, 0x41, 0x89, 0x03, 0xf1, 0xe4, 0x40, 0x13],
  [0x01, 0x01, 0x18, 0x0f, 0xdf, 0xf8, 0x6a, 0x6d], // bass drum
  [0x01, 0x01, 0x00, 0x00, 0xc8, 0xd8, 0xa7, 0x68], // snare / hi-hat
  [0x05, 0x01, 0x00, 0x00, 0xf8, 0xaa, 0x59, 0x55], // tom / cymbal
];
const MULT = [0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 12, 12, 15, 15];
const KSL_TAB = [0, 32, 40, 45, 48, 51, 53, 55, 56, 58, 59, 60, 61, 62, 63, 64];
const KSL_SCALE = [0, 1, 0.5, 2];
// envelope speed by rate (0..63): dB per sample while decaying, amplitude per sample while attacking
const DECAY_STEP = new Float32Array(64), ATTACK_STEP = new Float32Array(64);
for (let r = 1; r < 64; r++) {
  const k = Math.pow(2, -(r - 4) / 4);
  DECAY_STEP[r] = 96 / Math.max(2, 39.28 * k * OPLL_HZ);
  ATTACK_STEP[r] = 1 / Math.max(2, 2.82624 * k * OPLL_HZ);
}
const OFF = 0, ATTACK = 1, DECAY = 2, SUSTAIN = 3, RELEASE = 4;

function newOp() { return { ph: 0, att: 96, state: OFF, p1: 0, p2: 0, out: 0 }; }

class Opll {
  constructor() {
    this.reg = new Uint8Array(0x40);
    this.addr = 0;
    this.ch = [];
    for (let i = 0; i < 9; i++) this.ch.push({ fnum: 0, block: 0, key: false, sus: false, inst: 0, vol: 0, mod: newOp(), car: newOp() });
    this.lfoT = 0;
    this.noise = 1;
    this.rhythm = false;
    this.rkey = 0;
    this.drum = [0, 0, 0, 0]; // hi-hat, cymbal, tom, snare envelopes
    this.tomPh = 0; this.sdPh = 0;
  }

  write(a, v) {
    const R = this.reg;
    if (a >= 0x40) return;
    R[a] = v;
    if (a < 8) return; // user instrument bytes are read straight from reg 0..7
    if (a === 0x0e) {
      this.rhythm = (v & 0x20) !== 0;
      const rising = v & ~this.rkey & 0x1f;
      this.rkey = v & 0x1f;
      if (this.rhythm) {
        if (rising & 1) this.drum[0] = 1; // hi-hat
        if (rising & 2) this.drum[1] = 1; // cymbal
        if (rising & 4) this.drum[2] = 1; // tom
        if (rising & 8) this.drum[3] = 1; // snare
        if (rising & 16) this.keyOn(this.ch[6]);
        if (!(v & 16) && !this.ch[6].forceKey) this.keyOff(this.ch[6]);
      }
      return;
    }
    const n = a & 15;
    if (n > 8) return;
    const c = this.ch[n];
    if (a >= 0x10 && a < 0x19) c.fnum = (c.fnum & 0x100) | v;
    else if (a >= 0x20 && a < 0x29) {
      c.fnum = (c.fnum & 0xff) | ((v & 1) << 8);
      c.block = (v >> 1) & 7;
      c.sus = (v & 0x20) !== 0;
      const key = (v & 0x10) !== 0;
      if (this.rhythm && n === 6) return; // channel 7 is the bass drum: keyed by register 0E
      if (key && !c.key) this.keyOn(c); else if (!key && c.key) this.keyOff(c);
      c.key = key;
    } else if (a >= 0x30 && a < 0x39) { c.inst = v >> 4; c.vol = v & 15; }
  }

  patch(c) { return c.inst === 0 ? this.reg : PATCH[c.inst - 1]; } // for inst 0 the user bytes are reg[0..7]

  keyOn(c) {
    for (const o of [c.mod, c.car]) { o.state = ATTACK; o.ph = 0; if (o.att > 96) o.att = 96; }
    c.key = true;
  }

  keyOff(c) {
    for (const o of [c.mod, c.car]) if (o.state !== OFF) o.state = RELEASE;
    c.key = false;
  }

  // one envelope step for an operator. p = the 8 patch bytes, isCar picks which byte set
  env(o, p, isCar, c, rks) {
    const b0 = p[isCar ? 1 : 0], ar = isCar ? p[5] >> 4 : p[4] >> 4, dr = isCar ? p[5] & 15 : p[4] & 15;
    const sl = (isCar ? p[7] : p[6]) >> 4, rr = (isCar ? p[7] : p[6]) & 15;
    const ksr = (b0 & 0x10) ? rks : rks >> 2;
    const rate = (r) => (r === 0 ? 0 : Math.min(63, r * 4 + ksr));
    switch (o.state) {
      case ATTACK: {
        const r = ar === 15 ? 63 : rate(ar);
        if (r === 0) break;
        let x = Math.pow(10, -o.att / 20) + ATTACK_STEP[r] * 1.5;
        if (ar === 15) x = 1;
        if (x >= 1) { o.att = 0; o.state = DECAY; } else o.att = Math.min(96, -20 * Math.log10(x));
        break;
      }
      case DECAY: {
        o.att += DECAY_STEP[rate(dr)] || 0;
        const slDb = sl === 15 ? 93 : sl * 3;
        if (o.att >= slDb) { o.att = slDb; o.state = SUSTAIN; }
        break;
      }
      case SUSTAIN:
        if (!(b0 & 0x20)) { o.att += DECAY_STEP[rate(rr)] || 0; if (o.att >= 96) { o.att = 96; o.state = OFF; } }
        break;
      case RELEASE: {
        let r;
        if (isCar && c.sus) r = 5 * 4 + ksr; else if (b0 & 0x20) r = rate(rr); else r = 7 * 4 + ksr;
        o.att += DECAY_STEP[Math.min(63, r)] || 0;
        if (o.att >= 96) { o.att = 96; o.state = OFF; }
        break;
      }
      default:
    }
  }

  // one operator sample. pm = phase modulation in cycles
  op(o, p, isCar, c, pm, lfoAm, vib, rks, dphaseBase, ksl) {
    if (o.state === OFF) { o.out = 0; return 0; }
    this.env(o, p, isCar, c, rks);
    const b0 = p[isCar ? 1 : 0];
    const mult = MULT[b0 & 15];
    o.ph += dphaseBase * mult * (b0 & 0x40 ? vib : 1);
    o.ph -= Math.floor(o.ph);
    let db = o.att + ksl;
    if (isCar) db += c.vol * 3; else db += (p[2] & 63) * 0.75;
    if (b0 & 0x80) db += lfoAm;
    if (db >= 96) { o.out = 0; return 0; }
    let s = Math.sin(6.283185307 * (o.ph + pm));
    const wf = isCar ? (p[3] >> 4) & 1 : (p[3] >> 3) & 1;
    if (wf && s < 0) s = 0;
    o.out = s * Math.exp(-db * 0.115129);
    return o.out;
  }

  chanSample(c, lfoAm, vib, p) {
    if (c.mod.state === OFF && c.car.state === OFF) return 0;
    const fn = c.fnum, blk = c.block;
    const dphase = (fn * (1 << blk)) / 524288;
    const rksBase = (blk << 1) | (fn >> 8);
    const kslOf = (code) => {
      if (!code) return 0;
      return Math.max(0, KSL_TAB[fn >> 5] - 8 * (7 - blk)) * 0.375 * KSL_SCALE[code];
    };
    const m = c.mod, k = c.car;
    const fb = p[3] & 7;
    const pmFb = fb ? ((m.p1 + m.p2) / 2) * 2 * Math.pow(2, fb - 7) : 0;
    const mo = this.op(m, p, false, c, pmFb, lfoAm, vib, rksBase, dphase, kslOf(p[2] >> 6));
    m.p2 = m.p1; m.p1 = mo;
    return this.op(k, p, true, c, mo * 2, lfoAm, vib, rksBase, dphase, kslOf(p[3] >> 6));
  }

  nextNoise() {
    const b = (this.noise ^ (this.noise >> 14)) & 1; // a 15-bit LFSR is plenty for percussion hiss
    this.noise = (this.noise >> 1) | (b << 14);
    return (this.noise & 1) ? 1 : -1;
  }

  sample() {
    this.lfoT += 1 / OPLL_HZ;
    const lfoAm = (Math.abs(((this.lfoT * 3.7) % 1) * 2 - 1)) * 4.9;
    const vib = 1 + Math.sin(6.283185307 * 6.4 * this.lfoT) * 0.004;
    let sum = 0;
    const n = this.rhythm ? 6 : 9;
    for (let i = 0; i < n; i++) {
      const c = this.ch[i];
      sum += this.chanSample(c, lfoAm, vib, this.patch(c));
    }
    if (this.rhythm) {
      const c6 = this.ch[6];
      c6.vol = this.reg[0x36] & 15;
      sum += this.chanSample(c6, lfoAm, vib, PATCH[15]);
      sum += this.drums();
    }
    return sum * 0.11;
  }

  drums() {
    const R = this.reg, D = this.drum;
    const g = (v) => Math.exp(-(v & 15) * 3 * 0.115129);
    const nz = this.nextNoise();
    let s = 0;
    const dec = (v, sec) => v * Math.exp(-1 / (sec * OPLL_HZ));
    if (D[0] > 0.001) { s += nz * D[0] * g(R[0x37] >> 4) * 0.55; D[0] = dec(D[0], 0.045); } // hi-hat
    if (D[1] > 0.001) { s += nz * D[1] * g(R[0x38]) * 0.5; D[1] = dec(D[1], 0.28); } // cymbal
    if (D[3] > 0.001) { // snare: noise plus a short tone
      this.sdPh = (this.sdPh + 190 / OPLL_HZ) % 1;
      s += (nz * 0.7 + Math.sin(6.283185307 * this.sdPh) * 0.5) * D[3] * g(R[0x37]) * 0.6; D[3] = dec(D[3], 0.11);
    }
    if (D[2] > 0.001) { // tom: a sine at channel 9's pitch
      const c = this.ch[8];
      const f = (c.fnum * (1 << c.block)) / 524288 * 1.0;
      this.tomPh = (this.tomPh + f) % 1;
      s += Math.sin(6.283185307 * this.tomPh) * D[2] * g(R[0x38] >> 4) * 0.8; D[2] = dec(D[2], 0.22);
    }
    return s;
  }
}

// ---- the player -------------------------------------------------------------------
export function parseKss(bytes) {
  const d = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const tag = String.fromCharCode(d[0], d[1], d[2], d[3]);
  if (d.length < 0x10 || (tag !== 'KSCC' && tag !== 'KSSX')) throw new Error('not a KSS file');
  const u16 = (o) => d[o] | (d[o + 1] << 8);
  const ext = d[0x0e] === 0x10 && d.length >= 0x20 ? 0x10 : 0;
  const hdr = 0x10 + ext;
  let first = 0, last = 255;
  if (tag === 'KSSX' && ext) {
    const f = u16(0x18), l = u16(0x1a);
    if (l >= f && l < 256) { first = f; last = l; }
  }
  const load = u16(4), len = u16(6);
  return {
    tag, load, len, init: u16(8), play: u16(10), startBank: d[0x0c],
    banks: d[0x0d] & 0x7f, bank8k: (d[0x0d] & 0x80) !== 0, flags: d[0x0f],
    first, total: last + 1, speed: 16666,
    data: d.subarray(hdr, hdr + len), extra: d.subarray(hdr + len),
  };
}

export class KssEngine {
  constructor(bytes, opts = {}) {
    this.info = parseKss(bytes);
    this.hz = opts.hz || 60;
    this.gain = opts.gain || 2.05; // overall level: measured so the MSX songs are as loud as the NSF ones (NSF 10 / 8 / 13 against MSX 60 / 63 / 69, see README)
    this.info.speed = Math.round(1e6 / this.hz);
    this.ram = new Uint8Array(0x10000);
    this.psg = new Psg();
    this.scc = new Scc();
    this.opll = new Opll();
    this.bank16 = 0;
    this.bank8 = [0, 0];
    this.loopIgnore = [[0xf300, 0xf380]]; // the stack's scratch area (leftover values there are not song state)
    this.unknown = new Set();
    this.used = { psg: false, scc: false, opll: false, sn: false, audio: false };
    const self = this;
    this.cpu = new Z80({
      rd: (a) => self.read(a), wr: (a, v) => self.write(a, v),
      inp: (p) => self.inPort(p), out: (p, v) => self.outPort(p, v),
    });
    this.start(this.info.first);
  }

  // ---- memory ----
  read(a) {
    if (a >= 0x8000 && a < 0xc000) {
      const I = this.info;
      if (I.banks) {
        if (!I.bank8k) {
          const r = this.bank16 - I.startBank;
          if (r >= 0 && r < I.banks) return I.extra[r * 0x4000 + a - 0x8000] | 0;
        } else {
          const slot = a < 0xa000 ? 0 : 1;
          const r = this.bank8[slot] - I.startBank;
          if (r >= 0 && r < I.banks) return I.extra[r * 0x2000 + (a & 0x1fff)] | 0;
        }
      }
    }
    return this.ram[a];
  }

  write(a, v) {
    const I = this.info;
    if (I.banks && I.bank8k) {
      if ((a & 0xf800) === 0x9000) { this.bank8[0] = v; return; }
      if ((a & 0xf800) === 0xb000) { this.bank8[1] = v; return; }
    }
    if (a >= 0x9800 && a < 0xa000) {
      if (!I.banks || !I.bank8k || (this.bank8[0] & 0x3f) === 0x3f) { this.used.scc = true; if ((a & 0xff) < 0xe0) this.scc.write(false, a & 0xff, v); }
    } else if (a >= 0xb800 && a < 0xc000) {
      if (!I.banks || !I.bank8k || (this.bank8[1] & 0x80)) { this.used.scc = true; this.scc.write(true, a & 0xff, v); }
    }
    if (I.banks && a >= 0x8000 && a < 0xc000) {
      const rom = !I.bank8k ? (this.bank16 - I.startBank >= 0 && this.bank16 - I.startBank < I.banks) : true;
      if (rom) return;
    }
    this.ram[a] = v;
  }

  inPort(p) {
    p &= 0xff;
    if (p === 0xa2) return this.psg.reg[this.psg.addr];
    return 0xff;
  }

  outPort(p, v) {
    p &= 0xff;
    switch (p) {
      case 0xa0: this.psg.addr = v & 15; break;
      case 0xa1: this.used.psg = true; this.psg.write(this.psg.addr, v); break;
      case 0x7c: this.opll.addr = v & 0x3f; break;
      case 0x7d: this.used.opll = true; this.opll.write(this.opll.addr, v); break;
      case 0xfe: this.bank16 = v; break;
      case 0x7e: case 0x7f: this.used.sn = true; break;
      case 0xc0: case 0xc1: this.used.audio = true; break;
      default: this.unknown.add(p);
    }
  }

  // ---- control ----
  start(song, loopStart = 0, loopEnd = 0) {
    const I = this.info;
    this.track = song;
    this.loopStartFrame = Math.round((loopStart || 0) * this.hz);
    this.loopEndFrame = loopEnd > 0 ? Math.round(loopEnd * this.hz) : 0;
    if (this.loopEndFrame && this.loopEndFrame <= this.loopStartFrame) this.loopEndFrame = 0;
    this.snap = null;
    this.frame = 0;
    // load: clear the memory, RET everywhere in ROM space, the BIOS PSG helpers, then the song data
    const m = this.ram;
    m.fill(0);
    m.fill(0xc9, 0, 0x4000);
    m.set([0xd3, 0xa0, 0xf5, 0x7b, 0xd3, 0xa1, 0xf1, 0xc9], 0x01);
    m.set([0xc3, 0x01, 0x00], 0x93);
    m.set([0xd3, 0xa0, 0xdb, 0xa2, 0xc9], 0x09);
    m.set([0xc3, 0x09, 0x00], 0x96);
    const n = Math.min(I.data.length, 0x10000 - I.load);
    m.set(I.data.subarray(0, n), I.load);
    this.bank16 = I.startBank;
    this.bank8 = [I.startBank, I.startBank + 1];
    this.psg = new Psg(); this.scc = new Scc(); this.opll = new Opll();
    this.opllPrev = 0; this.opllCur = 0; this.opllAcc = 0;
    const z = this.cpu;
    z.setState({ R: new Uint8Array(8), R2: new Uint8Array(8), ix: 0, iy: 0, sp: 0xf380, pc: 0, i: 0, r: 0, iff1: 0, iff2: 0, im: 0 });
    z.R[7] = song & 0xff;
    this.call(I.init, 5000000);
    this.frameCd = 0;
    this.tickDebt = 0;
    this.hp = { x: 0, y: 0, primed: false };
  }

  // call a routine and run until it returns (capped, some songs' init would otherwise wait forever)
  call(addr, cap) {
    const z = this.cpu;
    z.sp = (z.sp - 2) & 0xffff;
    this.ram[z.sp] = IDLE & 0xff; this.ram[(z.sp + 1) & 0xffff] = IDLE >> 8;
    z.pc = addr;
    let steps = 0;
    while (z.pc !== IDLE && steps++ < cap) z.step();
    this.lastSteps = steps;
    if (z.pc !== IDLE) { this.stuck = (this.stuck || 0) + 1; z.sp = 0xf380; }
  }

  get time() { return this.frame / this.hz; }

  snapshot() {
    const cl = (o) => structuredClone(Object.assign({}, o));
    return { z: this.cpu.getState(), ram: this.ram.slice(), psg: cl(this.psg), scc: cl(this.scc), opll: cl(this.opll), b16: this.bank16, b8: this.bank8.slice(), frameCd: this.frameCd, oc: [this.opllPrev, this.opllCur, this.opllAcc] };
  }

  restore(s) {
    this.cpu.setState(s.z);
    this.ram.set(s.ram);
    Object.assign(this.psg, structuredClone(s.psg));
    Object.assign(this.scc, structuredClone(s.scc));
    Object.assign(this.opll, structuredClone(s.opll));
    this.bank16 = s.b16; this.bank8 = s.b8.slice(); this.frameCd = s.frameCd;
    [this.opllPrev, this.opllCur, this.opllAcc] = s.oc;
  }

  newFrame() {
    if (this.onFrame) this.onFrame(this);
    if (!this.snap && this.frame === this.loopStartFrame && this.loopEndFrame) this.snap = this.snapshot();
    else if (this.snap && this.loopEndFrame && this.frame >= this.loopEndFrame) {
      this.restore(this.snap);
      this.frame = this.loopStartFrame;
    }
    this.frame++;
    this.frameCd += TICK_HZ / this.hz;
    this.cpu.sp = 0xf380;
    this.call(this.info.play, 400000);
  }

  tickMix() {
    if (--this.frameCd <= 0) this.newFrame();
    let v = this.psg.tick() * 0.20 + this.scc.tick() * 0.17;
    this.opllAcc += OPLL_HZ / TICK_HZ;
    if (this.opllAcc >= 1) { this.opllAcc -= 1; this.opllPrev = this.opllCur; this.opllCur = this.opll.sample(); }
    v += (this.opllPrev + (this.opllCur - this.opllPrev) * this.opllAcc);
    return v;
  }

  // run the song forward `sec` seconds silently and fast: only the Z80 runs (the chips are only driven by
  // register writes, and they catch up during the short real rendering the caller does afterwards)
  skip(sec) {
    const target = this.frame + Math.round(sec * this.hz);
    this.abort = false;
    while (this.frame < target && !this.abort) { this.frameCd = 0; this.newFrame(); }
    this.frameCd = 0;
  }

  fill(out, rate) {
    const per = TICK_HZ / rate;
    const n = out.length;
    for (let i = 0; i < n; i++) {
      this.tickDebt += per;
      const k = Math.floor(this.tickDebt);
      this.tickDebt -= k;
      let sum = 0;
      for (let j = 0; j < k; j++) sum += this.tickMix();
      const v = k ? sum / k : 0;
      if (!this.hp.primed) { this.hp.x = v; this.hp.primed = true; }
      const y = v - this.hp.x + 0.996 * this.hp.y;
      this.hp.x = v; this.hp.y = y;
      out[i] = y * this.gain;
    }
  }
}

// ---------------------------------------------------------------------------
// Z80 CPU emulator (written from scratch, no libraries). Used by the KSS (MSX music) player.
//   const cpu = new Z80({ rd(a), wr(a, v), inp(port), out(port, v) });
//   cpu.step()  -> runs one instruction, returns its T-states
// Interrupts are not needed (KSS players call the play routine directly), HALT just carries on.
// ---------------------------------------------------------------------------
const S = 0x80, Z = 0x40, Y = 0x20, H = 0x10, X = 0x08, PV = 0x04, N = 0x02, C = 0x01;
const PAR = new Uint8Array(256);
for (let i = 0; i < 256; i++) { let b = 0; for (let k = 0; k < 8; k++) b += (i >> k) & 1; PAR[i] = b & 1 ? 0 : PV; }
const SZP = new Uint8Array(256);
for (let i = 0; i < 256; i++) SZP[i] = (i & (S | Y | X)) | (i === 0 ? Z : 0) | PAR[i];

// register indexes in R[]: B C D E H L F A  (6 = F, memory operands are handled separately)
const B_ = 0, C_ = 1, D_ = 2, E_ = 3, H_ = 4, L_ = 5, F_ = 6, A_ = 7;

export class Z80 {
  constructor(bus) {
    this.bus = bus;
    this.R = new Uint8Array(8);
    this.R2 = new Uint8Array(8);
    this.ix = 0; this.iy = 0; this.sp = 0xffff; this.pc = 0; this.i = 0; this.r = 0;
    this.iff1 = 0; this.iff2 = 0; this.im = 0;
    this.xm = 0; // 0 = HL, 1 = IX, 2 = IY (set by a DD / FD prefix)
    this.disp = 0;
    this.t = 0;
  }

  getState() {
    return { R: this.R.slice(), R2: this.R2.slice(), ix: this.ix, iy: this.iy, sp: this.sp, pc: this.pc, i: this.i, r: this.r, iff1: this.iff1, iff2: this.iff2, im: this.im };
  }

  setState(s) {
    this.R.set(s.R); this.R2.set(s.R2);
    this.ix = s.ix; this.iy = s.iy; this.sp = s.sp; this.pc = s.pc; this.i = s.i; this.r = s.r; this.iff1 = s.iff1; this.iff2 = s.iff2; this.im = s.im;
  }

  // ---- bus / register helpers -------------------------------------------------
  rd(a) { return this.bus.rd(a & 0xffff); }
  wr(a, v) { this.bus.wr(a & 0xffff, v & 0xff); }
  rd16(a) { return this.rd(a) | (this.rd(a + 1) << 8); }
  wr16(a, v) { this.wr(a, v); this.wr(a + 1, v >> 8); }
  fetch() { const v = this.bus.rd(this.pc); this.pc = (this.pc + 1) & 0xffff; return v; }
  fetch16() { const l = this.fetch(); return l | (this.fetch() << 8); }
  push(v) { this.sp = (this.sp - 1) & 0xffff; this.wr(this.sp, v >> 8); this.sp = (this.sp - 1) & 0xffff; this.wr(this.sp, v); }
  pop() { const l = this.rd(this.sp); this.sp = (this.sp + 1) & 0xffff; const h = this.rd(this.sp); this.sp = (this.sp + 1) & 0xffff; return l | (h << 8); }

  get hl() { return this.xm === 0 ? (this.R[H_] << 8) | this.R[L_] : this.xm === 1 ? this.ix : this.iy; }
  set hl(v) { v &= 0xffff; if (this.xm === 0) { this.R[H_] = v >> 8; this.R[L_] = v & 0xff; } else if (this.xm === 1) this.ix = v; else this.iy = v; }
  get rhl() { return (this.R[H_] << 8) | this.R[L_]; } // the real HL, whatever the prefix
  set rhl(v) { this.R[H_] = (v >> 8) & 0xff; this.R[L_] = v & 0xff; }
  get bc() { return (this.R[B_] << 8) | this.R[C_]; }
  set bc(v) { this.R[B_] = (v >> 8) & 0xff; this.R[C_] = v & 0xff; }
  get de() { return (this.R[D_] << 8) | this.R[E_]; }
  set de(v) { this.R[D_] = (v >> 8) & 0xff; this.R[E_] = v & 0xff; }
  get af() { return (this.R[A_] << 8) | this.R[F_]; }
  set af(v) { this.R[A_] = (v >> 8) & 0xff; this.R[F_] = v & 0xff; }

  // the address a (HL) operand points at (with DD / FD prefixes it is IX+d / IY+d; the displacement is read once)
  maddr() {
    if (this.xm === 0) return this.rhl;
    return (this.hl + this.disp) & 0xffff;
  }

  // 8-bit operand by code (0 B 1 C 2 D 3 E 4 H 5 L 6 (HL) 7 A); `plain` skips the IXH / IXL substitution
  get8(c, plain) {
    if (c === 6) return this.rd(this.maddr());
    if (this.xm && !plain && (c === 4 || c === 5)) return c === 4 ? this.hl >> 8 : this.hl & 0xff;
    return this.R[c];
  }

  set8(c, v, plain) {
    v &= 0xff;
    if (c === 6) { this.wr(this.maddr(), v); return; }
    if (this.xm && !plain && (c === 4 || c === 5)) { this.hl = c === 4 ? (v << 8) | (this.hl & 0xff) : (this.hl & 0xff00) | v; return; }
    this.R[c] = v;
  }

  rp(p) { return p === 0 ? this.bc : p === 1 ? this.de : p === 2 ? this.hl : this.sp; }
  setRp(p, v) { v &= 0xffff; if (p === 0) this.bc = v; else if (p === 1) this.de = v; else if (p === 2) this.hl = v; else this.sp = v; }
  rp2(p) { return p === 3 ? this.af : this.rp(p); }
  setRp2(p, v) { if (p === 3) this.af = v; else this.setRp(p, v); }

  cond(c) {
    const f = this.R[F_];
    switch (c) {
      case 0: return !(f & Z); case 1: return !!(f & Z);
      case 2: return !(f & C); case 3: return !!(f & C);
      case 4: return !(f & PV); case 5: return !!(f & PV);
      case 6: return !(f & S); default: return !!(f & S);
    }
  }

  // ---- ALU ---------------------------------------------------------------------
  alu(op, v) {
    const R = this.R, a = R[A_];
    let r, f;
    switch (op) {
      case 0: case 1: { // ADD / ADC
        const c = op === 1 ? R[F_] & C : 0;
        r = a + v + c;
        f = (r & (S | Y | X)) | ((r & 0xff) === 0 ? Z : 0) | ((a ^ v ^ r) & H) | ((((a ^ v ^ 0x80) & (v ^ r)) & 0x80) ? PV : 0) | (r > 0xff ? C : 0);
        R[A_] = r; R[F_] = f; return;
      }
      case 2: case 3: case 7: { // SUB / SBC / CP
        const c = op === 3 ? R[F_] & C : 0;
        r = a - v - c;
        f = (r & (S)) | ((r & 0xff) === 0 ? Z : 0) | ((a ^ v ^ r) & H) | ((((a ^ v) & (a ^ r)) & 0x80) ? PV : 0) | N | (r < 0 ? C : 0);
        if (op === 7) f = (f & ~(Y | X)) | (v & (Y | X)); else { f |= r & (Y | X); R[A_] = r; }
        R[F_] = f; return;
      }
      case 4: r = a & v; R[A_] = r; R[F_] = SZP[r & 0xff] | H; return;
      case 5: r = a ^ v; R[A_] = r; R[F_] = SZP[r & 0xff]; return;
      default: r = a | v; R[A_] = r; R[F_] = SZP[r & 0xff]; return; // 6 OR
    }
  }

  inc8(v) { const r = (v + 1) & 0xff; this.R[F_] = (this.R[F_] & C) | (r & (S | Y | X)) | (r === 0 ? Z : 0) | ((v & 0xf) === 0xf ? H : 0) | (v === 0x7f ? PV : 0); return r; }
  dec8(v) { const r = (v - 1) & 0xff; this.R[F_] = (this.R[F_] & C) | (r & (S | Y | X)) | (r === 0 ? Z : 0) | ((v & 0xf) === 0 ? H : 0) | (v === 0x80 ? PV : 0) | N; return r; }

  add16(a, b) {
    const r = a + b;
    this.R[F_] = (this.R[F_] & (S | Z | PV)) | ((r >> 8) & (Y | X)) | (((a ^ b ^ r) >> 8) & H) | (r > 0xffff ? C : 0);
    return r & 0xffff;
  }

  adc16(b) {
    const a = this.rhl, c = this.R[F_] & C, r = a + b + c;
    this.R[F_] = ((r >> 8) & (S | Y | X)) | ((r & 0xffff) === 0 ? Z : 0) | (((a ^ b ^ r) >> 8) & H) | (((((a ^ b ^ 0x8000) & (b ^ r)) & 0x8000)) ? PV : 0) | (r > 0xffff ? C : 0);
    this.rhl = r;
  }

  sbc16(b) {
    const a = this.rhl, c = this.R[F_] & C, r = a - b - c;
    this.R[F_] = ((r >> 8) & (S | Y | X)) | ((r & 0xffff) === 0 ? Z : 0) | (((a ^ b ^ r) >> 8) & H) | ((((a ^ b) & (a ^ r)) & 0x8000) ? PV : 0) | N | (r < 0 ? C : 0);
    this.rhl = r;
  }

  // rotate / shift (CB group): returns the new value, sets flags
  rot(y, v) {
    let r, c;
    switch (y) {
      case 0: c = v >> 7; r = ((v << 1) | c) & 0xff; break; // RLC
      case 1: c = v & 1; r = (v >> 1) | (c << 7); break; // RRC
      case 2: c = v >> 7; r = ((v << 1) | (this.R[F_] & C)) & 0xff; break; // RL
      case 3: c = v & 1; r = (v >> 1) | ((this.R[F_] & C) << 7); break; // RR
      case 4: c = v >> 7; r = (v << 1) & 0xff; break; // SLA
      case 5: c = v & 1; r = (v >> 1) | (v & 0x80); break; // SRA
      case 6: c = v >> 7; r = ((v << 1) | 1) & 0xff; break; // SLL
      default: c = v & 1; r = v >> 1; break; // SRL
    }
    this.R[F_] = SZP[r] | c;
    return r;
  }

  daa() {
    const R = this.R; let a = R[A_]; const f = R[F_];
    let adj = 0, c = f & C;
    if ((f & H) || (a & 0xf) > 9) adj |= 6;
    if (c || a > 0x99) { adj |= 0x60; c = C; }
    const n = f & N;
    const r = n ? (a - adj) & 0xff : (a + adj) & 0xff;
    const h = n ? ((f & H) && (a & 0xf) < 6 ? H : 0) : ((a & 0xf) > 9 ? H : 0);
    R[A_] = r; R[F_] = SZP[r] | h | n | c;
  }

  // ---- one instruction ---------------------------------------------------------
  step() {
    this.xm = 0;
    this.r = (this.r + 1) & 0x7f;
    let op = this.fetch();
    let t = 4;
    for (;;) { // DD / FD prefixes (the last one wins)
      if (op === 0xdd) { this.xm = 1; op = this.fetch(); t += 4; this.r = (this.r + 1) & 0x7f; continue; }
      if (op === 0xfd) { this.xm = 2; op = this.fetch(); t += 4; this.r = (this.r + 1) & 0x7f; continue; }
      break;
    }
    const R = this.R;
    const x = op >> 6, y = (op >> 3) & 7, z = op & 7, p = y >> 1, q = y & 1;
    const idx = this.xm !== 0;
    switch (x) {
      case 0:
        switch (z) {
          case 0:
            if (y === 0) { /* NOP */ } else if (y === 1) { const a = this.af; this.af = (this.R2[A_] << 8) | this.R2[F_]; this.R2[A_] = a >> 8; this.R2[F_] = a & 0xff; } else if (y === 2) { const d = (this.fetch() << 24) >> 24; R[B_] = (R[B_] - 1) & 0xff; t += 4; if (R[B_]) { this.pc = (this.pc + d) & 0xffff; t += 5; } } else if (y === 3) { const d = (this.fetch() << 24) >> 24; this.pc = (this.pc + d) & 0xffff; t += 8; } else { const d = (this.fetch() << 24) >> 24; t += 3; if (this.cond(y - 4)) { this.pc = (this.pc + d) & 0xffff; t += 5; } }
            break;
          case 1:
            if (q === 0) { this.setRp(p, this.fetch16()); t += 6; } else { this.hl = this.add16(this.hl, this.rp(p)); t += 7; }
            break;
          case 2: {
            t += 6;
            if (q === 0) {
              if (p === 0) this.wr(this.bc, R[A_]); else if (p === 1) this.wr(this.de, R[A_]);
              else if (p === 2) { this.wr16(this.fetch16(), this.hl); t += 6; } else { this.wr(this.fetch16(), R[A_]); t += 3; }
            } else if (p === 0) R[A_] = this.rd(this.bc); else if (p === 1) R[A_] = this.rd(this.de);
            else if (p === 2) { this.hl = this.rd16(this.fetch16()); t += 6; } else { R[A_] = this.rd(this.fetch16()); t += 3; }
            break;
          }
          case 3: this.setRp(p, this.rp(p) + (q ? -1 : 1)); t += 2; break;
          case 4: { // INC r
            if (y === 6) { if (idx) this.disp = (this.fetch() << 24) >> 24; const a = this.maddr(); this.wr(a, this.inc8(this.rd(a))); t += 7; } else this.set8(y, this.inc8(this.get8(y)));
            break;
          }
          case 5: {
            if (y === 6) { if (idx) this.disp = (this.fetch() << 24) >> 24; const a = this.maddr(); this.wr(a, this.dec8(this.rd(a))); t += 7; } else this.set8(y, this.dec8(this.get8(y)));
            break;
          }
          case 6: {
            if (y === 6) { if (idx) this.disp = (this.fetch() << 24) >> 24; const n = this.fetch(); this.wr(this.maddr(), n); t += 6; } else { this.set8(y, this.fetch()); t += 3; }
            break;
          }
          default: { // 7
            const a = R[A_];
            if (y === 0) { const c = a >> 7; R[A_] = ((a << 1) | c) & 0xff; R[F_] = (R[F_] & (S | Z | PV)) | (R[A_] & (Y | X)) | c; }
            else if (y === 1) { const c = a & 1; R[A_] = (a >> 1) | (c << 7); R[F_] = (R[F_] & (S | Z | PV)) | (R[A_] & (Y | X)) | c; }
            else if (y === 2) { const c = a >> 7; R[A_] = ((a << 1) | (R[F_] & C)) & 0xff; R[F_] = (R[F_] & (S | Z | PV)) | (R[A_] & (Y | X)) | c; }
            else if (y === 3) { const c = a & 1; R[A_] = (a >> 1) | ((R[F_] & C) << 7); R[F_] = (R[F_] & (S | Z | PV)) | (R[A_] & (Y | X)) | c; }
            else if (y === 4) this.daa();
            else if (y === 5) { R[A_] = a ^ 0xff; R[F_] = (R[F_] & (S | Z | PV | C)) | H | N | (R[A_] & (Y | X)); }
            else if (y === 6) R[F_] = (R[F_] & (S | Z | PV)) | (a & (Y | X)) | C;
            else R[F_] = (R[F_] & (S | Z | PV)) | (a & (Y | X)) | ((R[F_] & C) ? H : C);
          }
        }
        break;
      case 1:
        if (y === 6 && z === 6) { t += 0; /* HALT: carry on */ } else if (y === 6) { if (idx) this.disp = (this.fetch() << 24) >> 24; this.wr(this.maddr(), R[z]); t += 3; } else if (z === 6) { if (idx) this.disp = (this.fetch() << 24) >> 24; R[y] = this.rd(this.maddr()); t += 3; } else this.set8(y, this.get8(z));
        break;
      case 2:
        if (z === 6) { if (idx) this.disp = (this.fetch() << 24) >> 24; t += 3; }
        this.alu(y, this.get8(z));
        break;
      default:
        switch (z) {
          case 0: t += 1; if (this.cond(y)) { this.pc = this.pop(); t += 6; } break;
          case 1:
            if (q === 0) { this.setRp2(p, this.pop()); t += 6; } else if (p === 0) { this.pc = this.pop(); t += 6; } else if (p === 1) { for (let k = 0; k < 6; k++) { const v = R[k]; R[k] = this.R2[k]; this.R2[k] = v; } } else if (p === 2) this.pc = this.hl; else { this.sp = this.hl; t += 2; }
            break;
          case 2: { const a = this.fetch16(); t += 6; if (this.cond(y)) this.pc = a; break; }
          case 3:
            if (y === 0) { this.pc = this.fetch16(); t += 6; } else if (y === 1) t += this.cb(); else if (y === 2) { const n = this.fetch(); this.bus.out((R[A_] << 8) | n, R[A_]); t += 7; } else if (y === 3) { const n = this.fetch(); R[A_] = this.bus.inp((R[A_] << 8) | n); t += 7; } else if (y === 4) { const a = this.rd16(this.sp); this.wr16(this.sp, this.hl); this.hl = a; t += 15; } else if (y === 5) { const d = this.de; this.de = this.rhl; this.rhl = d; } else if (y === 6) { this.iff1 = this.iff2 = 0; } else { this.iff1 = this.iff2 = 1; }
            break;
          case 4: { const a = this.fetch16(); t += 6; if (this.cond(y)) { this.push(this.pc); this.pc = a; t += 7; } break; }
          case 5:
            if (q === 0) { this.push(this.rp2(p)); t += 7; } else if (p === 0) { const a = this.fetch16(); this.push(this.pc); this.pc = a; t += 13; } else if (p === 2) { t += this.ed(); }
            break;
          case 6: this.alu(y, this.fetch()); t += 3; break;
          default: this.push(this.pc); this.pc = y * 8; t += 7;
        }
    }
    this.t += t;
    return t;
  }

  // ---- CB prefix ---------------------------------------------------------------
  cb() {
    const R = this.R;
    let t = 4;
    if (this.xm) { // DD CB d op / FD CB d op: always works on (IX+d)
      this.disp = (this.fetch() << 24) >> 24;
      const op = this.fetch();
      const x = op >> 6, y = (op >> 3) & 7, z = op & 7;
      const a = this.maddr(), v = this.rd(a);
      t += 11;
      if (x === 1) { this.bit(y, v, (a >> 8) & (Y | X)); return t; }
      const r = x === 0 ? this.rot(y, v) : x === 2 ? v & ~(1 << y) : v | (1 << y);
      this.wr(a, r);
      if (z !== 6) R[z] = r; // undocumented: the result is also copied to a register
      return t;
    }
    this.r = (this.r + 1) & 0x7f;
    const op = this.fetch();
    const x = op >> 6, y = (op >> 3) & 7, z = op & 7;
    const v = this.get8(z, true);
    if (z === 6) t += 4;
    if (x === 0) this.set8(z, this.rot(y, v), true);
    else if (x === 1) this.bit(y, v, z === 6 ? (this.rhl >> 8) & (Y | X) : v & (Y | X));
    else if (x === 2) this.set8(z, v & ~(1 << y), true);
    else this.set8(z, v | (1 << y), true);
    return t;
  }

  bit(y, v, xy) {
    const m = v & (1 << y);
    this.R[F_] = (this.R[F_] & C) | H | (m ? 0 : Z | PV) | (y === 7 && m ? S : 0) | xy;
  }

  // ---- ED prefix ---------------------------------------------------------------
  ed() {
    const R = this.R;
    const saved = this.xm; this.xm = 0; // ED ignores any DD / FD in front of it
    this.r = (this.r + 1) & 0x7f;
    const op = this.fetch();
    const x = op >> 6, y = (op >> 3) & 7, z = op & 7, p = y >> 1, q = y & 1;
    let t = 8;
    if (x === 1) {
      switch (z) {
        case 0: { const v = this.bus.inp(this.bc); if (y !== 6) R[y] = v; R[F_] = (R[F_] & C) | SZP[v]; t += 4; break; }
        case 1: this.bus.out(this.bc, y === 6 ? 0 : R[y]); t += 4; break;
        case 2: if (q === 0) this.sbc16(this.rp(p)); else this.adc16(this.rp(p)); t += 7; break;
        case 3: { const a = this.fetch16(); if (q === 0) this.wr16(a, this.rp(p)); else this.setRp(p, this.rd16(a)); t += 12; break; }
        case 4: { const a = R[A_]; R[F_] = 0; this.R[A_] = 0; this.alu(2, a); break; } // NEG
        case 5: this.pc = this.pop(); this.iff1 = this.iff2; t += 6; break; // RETN / RETI
        case 6: this.im = y & 3 ? ((y & 3) - 1) : 0; break;
        default:
          if (y === 0) { this.i = R[A_]; t += 1; } else if (y === 1) { this.r = R[A_]; t += 1; } else if (y === 2) { R[A_] = this.i; R[F_] = (R[F_] & C) | SZP[R[A_]] & ~PV | (this.iff2 ? PV : 0); t += 1; } else if (y === 3) { R[A_] = this.r; R[F_] = (R[F_] & C) | SZP[R[A_]] & ~PV | (this.iff2 ? PV : 0); t += 1; } else if (y === 4) { // RRD
            const m = this.rd(this.rhl), a = R[A_];
            this.wr(this.rhl, ((a << 4) | (m >> 4)) & 0xff); R[A_] = (a & 0xf0) | (m & 0xf); R[F_] = (R[F_] & C) | SZP[R[A_]]; t += 10;
          } else if (y === 5) { // RLD
            const m = this.rd(this.rhl), a = R[A_];
            this.wr(this.rhl, ((m << 4) | (a & 0xf)) & 0xff); R[A_] = (a & 0xf0) | (m >> 4); R[F_] = (R[F_] & C) | SZP[R[A_]]; t += 10;
          }
      }
    } else if (x === 2 && z < 4 && y >= 4) {
      const dir = (y & 1) ? -1 : 1, rep = y >= 6;
      let again = false;
      if (z === 0) { // LDI LDD LDIR LDDR
        const v = this.rd(this.rhl); this.wr(this.de, v);
        this.rhl = this.rhl + dir; this.de = this.de + dir; this.bc = this.bc - 1;
        const n = (v + R[A_]) & 0xff;
        R[F_] = (R[F_] & (S | Z | C)) | (n & X) | ((n & 2) ? Y : 0) | (this.bc ? PV : 0);
        again = rep && this.bc !== 0; t += 8;
      } else if (z === 1) { // CPI CPD CPIR CPDR
        const v = this.rd(this.rhl), a = R[A_], r = (a - v) & 0xff;
        const h = ((a ^ v ^ r) & H) ? H : 0;
        this.rhl = this.rhl + dir; this.bc = this.bc - 1;
        const n = (r - (h ? 1 : 0)) & 0xff;
        R[F_] = (R[F_] & C) | (r & S) | (r === 0 ? Z : 0) | h | N | (this.bc ? PV : 0) | (n & X) | ((n & 2) ? Y : 0);
        again = rep && this.bc !== 0 && r !== 0; t += 8;
      } else if (z === 2) { // INI IND INIR INDR
        const v = this.bus.inp(this.bc); this.wr(this.rhl, v);
        R[B_] = (R[B_] - 1) & 0xff; this.rhl = this.rhl + dir;
        R[F_] = (R[F_] & C) | SZP[R[B_]] & ~PV | N; again = rep && R[B_] !== 0; t += 8;
      } else { // OUTI OUTD OTIR OTDR
        const v = this.rd(this.rhl); R[B_] = (R[B_] - 1) & 0xff; this.bus.out(this.bc, v);
        this.rhl = this.rhl + dir; R[F_] = (R[F_] & C) | SZP[R[B_]] & ~PV | N; again = rep && R[B_] !== 0; t += 8;
      }
      if (again) { this.pc = (this.pc - 2) & 0xffff; t += 5; }
    }
    this.xm = saved;
    return t;
  }
}

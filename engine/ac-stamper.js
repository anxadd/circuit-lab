// What a part sees while it adds itself to the complex matrix for AC.
import { cx, toC, sub, mul } from './complex.js';

export class ACStamper {
  constructor(c, op) { this.c = c; this.op = op; }
  start(f, drive) {
    this.f = f; this.w = 2 * Math.PI * f; this.jw = cx(0, this.w); this.drive = drive;
    const n = this.c.size;
    this.A = Array.from({ length: n }, () => new Float64Array(2 * n));
    this.b = new Float64Array(2 * n);
  }
  get memory() { return this.part.memory; }
  // d/dt becomes multiplication by jw. The stability check puts a real number there.
  startReal(sigma) { this.start(0, () => cx(0)); this.jw = cx(sigma); }
  _a(r, c, g) { if (r >= 0 && c >= 0) { g = toC(g); this.A[r][2 * c] += g.re; this.A[r][2 * c + 1] += g.im; } }
  _b(r, v) { if (r >= 0) { v = toC(v); this.b[2 * r] += v.re; this.b[2 * r + 1] += v.im; } }
  _n(i) { return i < 0 ? cx(0) : cx(this.x[2 * i], this.x[2 * i + 1]); }
  v(p, q) { const a = this._n(this.part.pins[p]); return q == null ? a : sub(a, this._n(this.part.pins[q])); }
  i(k = 0) { return this._n(this.part.branch + k); }
  // The DC values that nonlinear parts are linearised around.
  opV(p, q) { this.op.part = this.part; return this.op.v(p, q); }
  opI(k = 0) { this.op.part = this.part; return this.op.i(k); }
  conductance(p, q, g) {
    const a = this.part.pins[p], b = this.part.pins[q], m = mul(g, -1);
    this._a(a, a, g); this._a(b, b, g); this._a(a, b, m); this._a(b, a, m);
  }
  transconductance(p, q, cp, cq, gm) {
    const [a, b, c, d] = [p, q, cp, cq].map((k) => this.part.pins[k]), m = mul(gm, -1);
    this._a(a, c, gm); this._a(a, d, m); this._a(b, c, m); this._a(b, d, gm);
  }
  current(p, q, amps) { this._b(this.part.pins[p], mul(amps, -1)); this._b(this.part.pins[q], amps); }
  branch(k, p, q) { const j = this.part.branch + k; this._a(this.part.pins[p], j, 1); this._a(this.part.pins[q], j, -1); }
  equation(k, volts, amps, rhs) {
    const r = this.part.branch + k;
    for (const [p, q, g] of volts) { this._a(r, this.part.pins[p], g); this._a(r, this.part.pins[q], mul(g, -1)); }
    for (const [m, z] of amps) this._a(r, this.part.branch + m, z);
    this._b(r, rhs);
  }
  // Phasor this source should produce now.
  source() { return this.drive(this.part); }
}


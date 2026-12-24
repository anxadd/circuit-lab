// Builds and solves the real-valued matrix (DC and each instant of a time run),
// with a Newton loop for nonlinear parts, then checks the answer.
import { factorReal, substitute, workspace } from './matrix.js';
import { SolveError, listNames } from './errors.js';
import { isNonlinear } from './circuit.js';

export const GMIN = 1e-12;

// What a part sees while it adds itself to the matrix. Pins are numbered as in
// the part file.
export class Stamper {
  constructor(circuit) {
    this.c = circuit;
    this.x = new Float64Array(circuit.size);
    this.t = 0;            // time in seconds
    this.after = true;     // at a sudden step: value just after it, or just before
    this.mode = 'dc';      // 'dc' or 'time'
    this.scale = 1;        // sources are ramped with this if Newton struggles
    this.alpha = 0;        // d/dt(state) = alpha * state + beta[k]
    this.beta = new Float64Array(circuit.stateCount);
    this.limited = false;
    this.gmin = GMIN;      // tiny leak across every junction, as SPICE uses
  }

  clear() {
    const n = this.c.size;
    // The same memory is used every time: a bench is solved thousands of times a second
    if (this.A?.length === n) for (const r of this.A) r.fill(0); else { this.A = Array.from({ length: n }, () => new Float64Array(n)); this.room = null; }
    if (this.b?.length === n) this.b.fill(0); else this.b = new Float64Array(n);
    this.limited = false;
  }

  // Reading the present solution
  v(p, q) { return this._n(this.part.pins[p]) - (q == null ? 0 : this._n(this.part.pins[q])); }
  _n(i) { return i < 0 ? 0 : this.x[i]; }
  i(k = 0) { return this.x[this.part.branch + k]; }

  // Adding to the matrix
  _a(r, c, g) { if (r >= 0 && c >= 0) this.A[r][c] += g; }
  conductance(p, q, g) {
    const a = this.part.pins[p], b = this.part.pins[q];
    this._a(a, a, g); this._a(b, b, g); this._a(a, b, -g); this._a(b, a, -g);
  }
  // Current gm * V(cp, cq) flowing through the part from p to q.
  transconductance(p, q, cp, cq, gm) {
    const [a, b, c, d] = [p, q, cp, cq].map((k) => this.part.pins[k]);
    this._a(a, c, gm); this._a(a, d, -gm); this._a(b, c, -gm); this._a(b, d, gm);
  }
  // Fixed current flowing through the part from p to q.
  current(p, q, amps) {
    const a = this.part.pins[p], b = this.part.pins[q];
    if (a >= 0) this.b[a] -= amps;
    if (b >= 0) this.b[b] += amps;
  }
  // Branch current k flows through the part from p to q.
  branch(k, p, q) {
    const j = this.part.branch + k;
    this._a(this.part.pins[p], j, 1); this._a(this.part.pins[q], j, -1);
  }
  // The equation of branch k: sum(g * V(p, q)) + sum(z * I(m)) = rhs
  equation(k, volts, amps, rhs) {
    const r = this.part.branch + k;
    for (const [p, q, g] of volts) { this._a(r, this.part.pins[p], g); this._a(r, this.part.pins[q], -g); }
    for (const [m, z] of amps) this._a(r, this.part.branch + m, z);
    this.b[r] += rhs;
  }
  // d/dt of state k is alpha * state + beta. Both are zero in DC.
  ddt(k) { return { alpha: this.alpha, beta: this.beta[this.part.state + k] }; }
  // Independent sources pass their value through here.
  source(value) { return value * this.scale; }
  // A nonlinear part calls this when it held back a big voltage change.
  markLimited() { this.limited = true; }
  get memory() { return this.part.memory; }
}

const MAX_ITER = 100;

function build(s) {
  s.clear();
  for (const p of s.c.parts) { s.part = p; p.def.stamp(s, p.params); }
}

function singular(c, k, extra) {
  const ids = c.partsAt(k);
  return new SolveError('singular', `This circuit has no single answer: the equations around ${listNames(ids)} either contradict each other or leave a value undecided.${extra ? ' ' + extra : ''}`, ids);
}

function newton(s, tries = MAX_ITER) {
  const c = s.c;
  for (let it = 0; it < (c.nonlinear ? tries : 1); it++) {
    build(s);
    // A linear circuit's matrix only changes when the step size does.
    let lu = !c.nonlinear && s.luAlpha === s.alpha && s.luMode === s.mode ? s.lu : null;
    if (!lu) {
      lu = factorReal(s.A, s.room ||= workspace(c.size));
      if (!lu.rows) throw singular(c, lu.singular);
      s.lu = lu; s.luAlpha = s.alpha; s.luMode = s.mode;
    }
    const r = { x: substitute(lu, s.b) };
    for (const v of r.x) if (!Number.isFinite(v)) throw new SolveError('overflow', 'The numbers in this circuit are too far apart to solve. Check for a very large or very small value.');
    // Stiff circuits can leave a wobble the size of rounding error that never
    // dies out. After a fair try, allow it: verify() still has the last word.
    const ease = it < 10 ? 1 : 1000; let done = !s.limited;
    for (let i = 0; i < r.x.length && done; i++) {
      const tol = ease * (1e-9 * Math.max(Math.abs(r.x[i]), Math.abs(s.x[i])) + (i < c.nodeCount ? 1e-9 : 1e-12));
      if (Math.abs(r.x[i] - s.x[i]) > tol) done = false;
    }
    s.x = r.x;
    if (!c.nonlinear || (done && it > 0)) return true;
  }
  return false;
}

const forget = (s) => { s.x = new Float64Array(s.c.size); for (const p of s.c.parts) p.memory = {}; };

// Two ways round a hard start. Both finish on the true circuit, so they change
// how the answer is found and not what it is.
// 1. Put a large leak across every junction, then shrink it to nothing.
function leakAway(s) {
  forget(s);
  let ok = true;
  for (let g = 1e-2; g > GMIN && ok; g /= 10) { s.gmin = g; ok = newton(s); }
  s.gmin = GMIN;
  return ok && newton(s);
}
// 2. Ramp the sources up from zero, starting each step from the last answer.
function rampUp(s) {
  forget(s);
  let ok = true;
  for (let k = 1; k <= 50 && ok; k++) { s.scale = k / 50; ok = newton(s); }
  s.scale = 1;
  return ok;
}

// Solves at the stamper's present settings and leaves the answer in s.x. With
// `quick` it gives up early, for a caller that would rather take a shorter step.
export function solvePoint(s, quick = false) {
  const from = s.x;
  if (quick ? !newton(s, 25) : !newton(s) && !leakAway(s) && !(s.mode === 'dc' && rampUp(s))) {
    s.x = from;
    const ids = s.c.parts.filter(isNonlinear).map((p) => p.id);
    throw new SolveError('no-convergence', `The solver kept circling and never settled on an answer, so there is no result to show. The nonlinear parts are ${listNames(ids)}.`, ids);
  }
  verify(s);
}

export function pinCurrents(s, p) { s.part = p; return p.def.currents(s, p.params); }

// Second opinion on every answer: add up the pin currents that the parts
// themselves report at each node (KCL), and put the answer back into the
// equations.
function verify(s) {
  const c = s.c, sum = new Float64Array(c.nodeCount), big = new Float64Array(c.nodeCount);
  if (c.nonlinear) build(s);
  // Rounding leaves every voltage and current uncertain by about this much.
  let dv = 0, di = 0;
  for (let j = 0; j < c.size; j++) if (j < c.nodeCount) dv = Math.max(dv, Math.abs(s.x[j])); else di = Math.max(di, Math.abs(s.x[j]));
  dv *= 1e-12; di *= 1e-12;
  for (const p of c.parts) {
    const amps = pinCurrents(s, p);
    p.pins.forEach((n, k) => { if (n >= 0) { sum[n] += amps[k]; big[n] = Math.max(big[n], Math.abs(amps[k])); } });
  }
  for (let r = 0; r < c.size; r++) {
    let left = -s.b[r], size = Math.abs(s.b[r]), slack = 1e-12;
    for (let j = 0; j < c.size; j++) {
      const a = s.A[r][j], q = a * s.x[j];
      left += q; size += Math.abs(q); slack += Math.abs(a) * (j < c.nodeCount ? dv : di);
    }
    if (Math.abs(left) > 1e-8 * size + slack) throw imprecise(c, r);
    if (r < c.nodeCount && Math.abs(sum[r]) > 1e-6 * big[r] + 1e-10 * size + slack) throw imprecise(c, r);
  }
}
const imprecise = (c, r) => new SolveError('check-failed', `The answer failed its own check: the currents near ${listNames(c.partsAt(r))} don't add up to zero. The values there are probably too far apart in size, so no result is shown.`, c.partsAt(r));

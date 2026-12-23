// AC steady state: every voltage and current is a phasor (a complex number).
// Phasors here are PEAK values, with angles measured from a sine wave.
import { Circuit } from './circuit.js';
import { checkWiring } from './checks.js';
import { solveComplex } from './matrix.js';
import { SolveError, listNames } from './errors.js';
import { operatingPoint, mainOf } from './dc.js';
import { isNonlinear } from './circuit.js';
import { cx, toC, abs, add, sub, mul, conj } from './complex.js';

class ACStamper {
  constructor(c, op) { this.c = c; this.op = op; }
  start(f, drive) {
    this.f = f; this.w = 2 * Math.PI * f; this.drive = drive;
    const n = this.c.size;
    this.A = Array.from({ length: n }, () => new Float64Array(2 * n));
    this.b = new Float64Array(2 * n);
  }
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

function solveAt(s, f, drive) {
  const c = s.c;
  s.start(f, drive);
  for (const p of c.parts) { s.part = p; p.def.stampAC(s, p.params); }
  const A = s.A, b = s.b;
  const r = solveComplex(A.map((row) => row.slice()), b.slice());
  if (!r.x) {
    const near = new Set(c.parts.filter((p) => c.partsAt(r.singular).includes(p.id)).flatMap((p) => p.pins.filter((k) => k >= 0)));
    const ids = c.parts.filter((p) => p.def.states && p.pins.some((k) => near.has(k))).map((p) => p.id);
    throw new SolveError('singular', `At ${Number(f.toPrecision(6))} Hz there is no finite steady answer around ${listNames(ids)}. An inductor and capacitor with no resistance are exactly at resonance, so the response grows without limit. Add some resistance or change the frequency.`, ids);
  }
  s.x = r.x;

  const nodes = { 0: cx(0) }, parts = {};
  c.nodeNames.forEach((name, i) => { nodes[name] = s._n(i); });
  const sum = c.nodeNames.map(() => cx(0)), big = new Float64Array(c.nodeCount);
  for (const p of c.parts) {
    s.part = p;
    const pinI = p.def.currentsAC(s, p.params).map(toC), pinV = p.pins.map((k) => s._n(k));
    p.pins.forEach((k, j) => { if (k >= 0) { sum[k] = add(sum[k], pinI[j]); big[k] = Math.max(big[k], abs(pinI[j])); } });
    // Complex power from peak phasors: S = V I* / 2
    const S = pinV.reduce((a, v, j) => add(a, mul(mul(v, conj(pinI[j])), 0.5)), cx(0));
    const main = mainOf(p.def), [a, b] = main.v;
    parts[p.id] = { v: b == null ? pinV[a] : sub(pinV[a], pinV[b]), i: pinI[main.i], extra: p.def.extrasAC?.(s, p.params), S, pinV, pinI, wired: p.wired };
  }
  for (let k = 0; k < c.size; k++) {
    let left = cx(-b[2 * k], -b[2 * k + 1]), size = abs(left);
    for (let j = 0; j < c.size; j++) { const q = mul(cx(A[k][2 * j], A[k][2 * j + 1]), s._n(j)); left = add(left, q); size += abs(q); }
    if (!(abs(left) <= 1e-8 * size + 1e-15) || (k < c.nodeCount && !(abs(sum[k]) <= 1e-6 * big[k] + 1e-10 * size + 1e-15))) {
      throw new SolveError('check-failed', `At ${f} Hz the answer failed its own check near ${listNames(c.partsAt(k))}, so no result is shown.`, c.partsAt(k));
    }
  }
  return { nodes, parts };
}

function prepare(netlist, library) {
  const c = new Circuit(netlist, library);
  checkWiring(c, 'ac');
  let op = null;
  if (c.nonlinear) { // nonlinear parts are linearised around their DC point
    op = operatingPoint(c);
  }
  return new ACStamper(c, op);
}
function smallSignalNote(c) {
  const ids = c.parts.filter(isNonlinear).map((p) => p.id);
  return ids.length ? [`${listNames(ids)} ${ids.length > 1 ? 'are' : 'is'} treated as linear around the DC point, so this is right for small signals only. For large ones, or to see clipping, use Time mode.`] : [];
}

// All sources at their own amplitude, at one shared frequency.
export function solvePhasor(netlist, library) {
  const s = prepare(netlist, library), notes = [...s.c.notes, ...smallSignalNote(s.c)], sines = [];
  for (const p of s.c.parts) {
    if (!p.def.phasor) continue;
    const ph = p.def.phasor(p.params);
    if (ph.notSine) throw new SolveError('not-sine', `${p.id} is a ${ph.notSine} wave. Phasors only describe sine waves. Switch it to sine, or use Time mode.`, [p.id]);
    if (ph.dc) { notes.push(`${p.id} is DC, so it counts as zero here.`); continue; }
    if (ph.offset) notes.push(`${p.id} has a DC offset, which phasors leave out.`);
    sines.push({ p, ph });
  }
  if (!sines.length) throw new SolveError('no-sine', 'There is no sine source, so there is nothing for phasors to show. Add a signal source set to sine.');
  const f = sines[0].ph.freq, odd = sines.filter((x) => Math.abs(x.ph.freq - f) > 1e-9 * f);
  if (odd.length) {
    const ids = [sines[0].p.id, ...odd.map((x) => x.p.id)];
    throw new SolveError('two-frequencies', `${listNames(ids)} run at different frequencies. One phasor diagram only covers one frequency. Solve them one at a time and add the results as waveforms, or use Time mode.`, ids);
  }
  const drive = (p) => { const m = sines.find((x) => x.p === p); return m ? m.ph.value : cx(0); };
  return { kind: 'phasor', f, ...solveAt(s, f, drive), notes };
}

// One source becomes a 1 V (or 1 A) sine, all others are switched off, and the
// frequency is stepped evenly on a log scale.
export function sweep(netlist, library, { source, from, to, perDecade = 40 }) {
  if (!(from > 0) || !(to > 0)) throw new SolveError('bad-value', 'Sweep frequencies must be more than zero. A log scale has no 0 Hz.');
  if (!(to > from)) throw new SolveError('bad-value', 'The sweep must end at a higher frequency than it starts.');
  const s = prepare(netlist, library);
  const src = s.c.parts.find((p) => p.id === source);
  if (!src || !src.def.phasor) throw new SolveError('no-source', 'Pick which source is the input of the sweep.');
  const count = Math.max(2, Math.ceil(Math.log10(to / from) * perDecade) + 1);
  if (count > 5000) throw new SolveError('too-long', 'That sweep has more than 5,000 points. Use a narrower range or fewer points per decade.');
  const drive = (p) => (p === src ? cx(1) : cx(0));
  const at = (f) => solveAt(s, f, drive);
  const f = [], points = [];
  for (let k = 0; k < count; k++) {
    const x = k === count - 1 ? to : from * Math.pow(to / from, k / (count - 1));
    f.push(x); points.push(at(x));
  }
  const notes = [...s.c.notes, ...smallSignalNote(s.c)];
  const others = s.c.parts.filter((p) => p.def.phasor && p !== src).map((p) => p.id);
  if (others.length) notes.push(`${listNames(others)} ${others.length > 1 ? 'are' : 'is'} switched off during the sweep.`);
  // The table keeps the even steps. The graph gets extra solved points wherever
  // something changes quickly, so a sharp resonance isn't clipped.
  const fine = [], values = (p) => [...Object.values(p.nodes), ...Object.values(p.parts).flatMap((q) => q.pinI)];
  const top = [];
  for (const p of points) values(p).forEach((v, j) => { top[j] = Math.max(top[j] || 0, abs(v)); });
  const fill = (fa, a, fb, b, depth) => {
    const va = values(a), vb = values(b);
    if (depth < 7 && fine.length < 4000 && va.some((v, j) => abs(sub(v, vb[j])) > 0.05 * Math.max(abs(v), abs(vb[j]), 1e-3 * top[j]) && top[j] > 1e-15)) {
      const fm = Math.sqrt(fa * fb), m = at(fm);
      fill(fa, a, fm, m, depth + 1); fine.push([fm, m]); fill(fm, m, fb, b, depth + 1);
    }
  };
  for (let k = 0; k < f.length; k++) { if (k) fill(f[k - 1], points[k - 1], f[k], points[k], 0); fine.push([f[k], points[k]]); }
  return { kind: 'sweep', f, points, fine: { f: fine.map((q) => q[0]), points: fine.map((q) => q[1]) }, source, at, notes };
}

// Peak and -3 dB points of one response. pick(point) returns a phasor.
// Edges are refined with real solves, not read off the plotted points.
export function describeResponse(sw, pick) {
  const { f, points, at } = sw, g = points.map((p) => abs(pick(p))), gain = (x) => abs(pick(at(x)));
  let k = 0;
  g.forEach((v, i) => { if (v > g[k]) k = i; });
  if (!(g[k] > 0)) return { flat: true, reason: 'The output is zero at every frequency.' };
  let peakF = f[k], peak = g[k], edge = null;
  if (k === 0 || k === f.length - 1) {
    const beyond = gain(k === 0 ? f[0] / 100 : f[k] * 100);
    if (beyond > peak * 1.01) edge = k === 0 ? 'low' : 'high';
    else if (beyond > peak) peak = beyond; // already level: use the plateau
  } else {
    let a = Math.log(f[k - 1]), b = Math.log(f[k + 1]);
    const r = (Math.sqrt(5) - 1) / 2;
    for (let i = 0; i < 60; i++) {
      const c = b - r * (b - a), d = a + r * (b - a);
      if (gain(Math.exp(c)) > gain(Math.exp(d))) b = d; else a = c;
    }
    peakF = Math.exp((a + b) / 2); peak = Math.max(peak, gain(peakF));
  }
  if (edge) return { edge, peak, peakF, cutoffs: [], reason: `The response is still rising at the ${edge} end of the sweep, so a −3 dB point would be wrong. Widen the range.` };
  const level = peak / Math.SQRT2, cutoffs = [];
  for (let i = 1; i < f.length; i++) {
    if ((g[i - 1] - level) * (g[i] - level) >= 0) continue;
    let a = f[i - 1], b = f[i];
    const up = g[i] > level;
    for (let j = 0; j < 60; j++) { const m = Math.sqrt(a * b); if ((gain(m) > level) === up) b = m; else a = m; }
    cutoffs.push(Math.sqrt(a * b));
  }
  return { peak, peakF, interior: k > 0 && k < f.length - 1, cutoffs };
}

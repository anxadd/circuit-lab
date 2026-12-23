// Time stepping with TR-BDF2: a trapezoidal step over the first part of h, then
// a second-order backward step to the end. Both use the same matrix. It doesn't
// leave false ringing after a sharp edge, and it gives an error estimate that
// sets the step size.
import { Circuit } from './circuit.js';
import { checkWiring, checkJump } from './checks.js';
import { Stamper, solvePoint, pinCurrents } from './solve.js';
import { SolveError } from './errors.js';
import { ratingNotes, extrasOf, mainOf, settle } from './dc.js';

const G = 2 - Math.SQRT2;
const C1 = 1 / (G * (2 - G)), C0 = ((1 - G) * (1 - G)) / (G * (2 - G));
const ERR = (2 * (-3 * G * G + 4 * G - 2)) / (12 * (2 - G));
const MAX_STEPS = 100000;

const fmtT = (t) => (t === 0 ? 'At the start' : `At t = ${Number((t * 1000).toPrecision(5))} ms`);

// In a time run a part may leave its working range for a moment, such as while
// the supply comes up. Say so, since its reading there means nothing.
function rangeNotes(c, parts) {
  return c.parts.filter((p) => p.def.outOfRange).flatMap((p) => {
    const r = parts[p.id], n = r.v.length;
    for (let k = 0; k < n; k++) { const why = p.def.outOfRange(p.params, { pinV: r.pinV.map((v) => (v ? v[k] : 0)), pinI: r.pinI.map((i) => i[k]) }); if (why) return [`For part of this run, ${p.id} ${why}`]; }
    return [];
  });
}

// Generator: yields progress from 0 to 1, returns the result. That lets the
// page stay responsive and lets the user cancel.
export function* timeRun(netlist, library, opts) {
  const { stop, start = 'empty', tol = 1e-6 } = opts;
  if (!(stop > 0) || !Number.isFinite(stop)) throw new SolveError('bad-value', 'The run time must be more than zero.');
  const c = new Circuit(netlist, library);
  checkWiring(c, 'time');
  const s = new Stamper(c), n = c.stateCount;

  let hMax = stop / 500;
  for (const p of c.parts) {
    const period = p.def.period?.(p.params);
    if (period > 0) hMax = Math.min(hMax, period / (c.nonlinear ? 120 : 60));
    if (period > 0 && stop / period > MAX_STEPS / 100) {
      throw new SolveError('too-long', `${p.id} repeats ${Math.round(stop / period).toLocaleString('en')} times in this run, which is too much to compute. Shorten the run time to about ${Number((20 * period).toPrecision(2))} s to see 20 cycles.`, [p.id]);
    }
  }

  const readStates = (what) => {
    const out = new Float64Array(n);
    for (const p of c.parts) for (let k = 0; k < (p.def.states || 0); k++) { s.part = p; out[p.state + k] = p.def[what](s, p.params, k); }
    return out;
  };

  // Starting values of capacitor voltages and inductor currents
  let x0 = new Float64Array(n), f0;
  if (start === 'steady') {
    s.mode = 'dc'; s.holdAtStart = true;
    settle(s);
    s.holdAtStart = false;
    x0 = readStates('stateValue');
  } else {
    for (const p of c.parts) for (let k = 0; k < (p.def.states || 0); k++) x0[p.state + k] = p.def.initial(p.params, k);
  }
  s.mode = 'time';

  const t = [], V = c.nodeNames.map(() => []), I = c.parts.map((p) => p.pins.map(() => [])), E = c.parts.map(() => []);
  const record = () => {
    t.push(s.t);
    for (let i = 0; i < V.length; i++) V[i].push(s.x[i]);
    c.parts.forEach((p, k) => pinCurrents(s, p).forEach((a, j) => I[k][j].push(a)));
    c.parts.forEach((p, k) => extrasOf(s, p)?.forEach((v, j) => (E[k][j] ||= []).push(v)));
  };

  // Restart after t = 0 or a corner in a source: hold the states, and take one
  // vanishingly short backward step to find everything else just afterwards.
  const restart = (time, jump) => {
    s.t = time; s.after = true;
    if (jump) {
      const held = (l) => {
        const p = l.part; s.part = p;
        if (p.def.states) return p.def.held ? p.def.held(p.params, x0.subarray(p.state, p.state + p.def.states), l) : x0[p.state];
        return p.def.level ? p.def.level(s, p.params, l) : 0;
      };
      checkJump(c, held, held, fmtT(time));
    }
    s.alpha = 1 / (hMax * 1e-14);
    for (let k = 0; k < n; k++) s.beta[k] = -s.alpha * x0[k];
    solvePoint(s);
    f0 = readStates('stateRate');
    record();
  };

  const nextCorner = (time) => {
    let best = Infinity;
    for (const p of c.parts) if (p.def.nextCorner) best = Math.min(best, p.def.nextCorner(p.params, time));
    return best;
  };

  restart(0, true);
  const peak = Float64Array.from(x0, Math.abs);
  let time = 0, h = hMax / 1000, corner = nextCorner(0), steps = 0;
  const end = stop * (1 - 1e-12);

  while (time < end) {
    if (++steps > MAX_STEPS) throw new SolveError('too-long', `This run needs more than ${MAX_STEPS.toLocaleString('en')} steps. It got to ${Number((time * 1000).toPrecision(3))} ms. Something in the circuit is much faster than the run time, so shorten the run.`);
    const target = Math.min(stop, corner);
    let step = Math.min(h, hMax), lands = false;
    if (time + step >= target - 1e-3 * step) { step = target - time; lands = true; }
    else if (time + 2 * step > target) step = (target - time) / 2;

    s.after = false;
    s.t = time + G * step;
    s.alpha = 2 / (G * step);
    for (let k = 0; k < n; k++) s.beta[k] = -s.alpha * x0[k] - f0[k];
    const xBack = s.x;
    let x1, f1, worst = 0;
    try {
      solvePoint(s);
      const xg = readStates('stateValue'), fg = readStates('stateRate');

      s.t = lands ? target : time + step;
      for (let k = 0; k < n; k++) s.beta[k] = s.alpha * (C0 * x0[k] - C1 * xg[k]);
      solvePoint(s);
      x1 = readStates('stateValue'); f1 = readStates('stateRate');
      for (let k = 0; k < n; k++) {
        const e = Math.abs(ERR * step * (f0[k] / G - fg[k] / (G * (1 - G)) + f1[k] / (1 - G)));
        worst = Math.max(worst, e / (tol * Math.max(peak[k], Math.abs(x1[k])) + 1e-12));
      }
    } catch (e) {
      // A nonlinear part may just need a smaller step. Give up only when the
      // step is absurdly small.
      if (e.code !== 'no-convergence' || step < stop * 1e-12) throw e;
      s.x = xBack; h = step / 8;
      continue;
    }
    const grow = worst > 0 ? 0.9 * Math.cbrt(1 / worst) : 3;
    if (worst > 1) {
      s.x = xBack;
      h = step * Math.max(0.1, grow);
      if (h < stop * 1e-13) throw new SolveError('step', `${fmtT(time)}, the circuit changes too fast to follow. No result is shown because it couldn't be trusted.`);
      continue;
    }
    time = s.t; x0 = x1; f0 = f1;
    for (let k = 0; k < n; k++) peak[k] = Math.max(peak[k], Math.abs(x1[k]));
    record();
    h = Math.min(hMax, step * Math.min(3, Math.max(0.3, grow)));
    if (lands && target === corner && time < end) {
      restart(time, true);
      h = hMax / 1000;
      corner = nextCorner(time);
    }
    if (steps % 50 === 0) yield time / stop;
  }

  const nodes = { 0: t.map(() => 0) }, parts = {};
  c.nodeNames.forEach((name, i) => { nodes[name] = V[i]; });
  c.parts.forEach((p, k) => {
    const at = (q) => (p.pins[q] < 0 ? null : V[p.pins[q]]);
    const main = mainOf(p.def), a = at(main.v[0]), b = main.v[1] == null ? null : at(main.v[1]);
    parts[p.id] = { v: t.map((_, j) => (a ? a[j] : 0) - (b ? b[j] : 0)), i: I[k][main.i], pinI: I[k], pinV: p.pins.map((_, q) => at(q)), wired: p.wired, extra: E[k] };
  });
  return { kind: 'time', t, nodes, parts, notes: [...c.notes, ...ratingNotes(c, parts), ...rangeNotes(c, parts)], steps };
}

export function solveTime(netlist, library, opts) {
  const run = timeRun(netlist, library, opts);
  for (;;) { const r = run.next(); if (r.done) return r.value; }
}

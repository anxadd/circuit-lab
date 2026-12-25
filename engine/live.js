// Keeps a circuit running, for the 3D bench. Same TR-BDF2 stepping as time.js,
// but it goes on for ever and can be changed while it runs: `carry` hands the
// capacitor voltages, coil currents and motor speeds to the rebuilt circuit.
import { Circuit } from './circuit.js';
import { checkWiring, checkJump } from './checks.js';
import { Stamper, solvePoint } from './solve.js';
import { snapshot } from './dc.js';
import { SolveError } from './errors.js';

const G = 2 - Math.SQRT2, C1 = 1 / (G * (2 - G)), C0 = ((1 - G) * (1 - G)) / (G * (2 - G)), ERR = (2 * (-3 * G * G + 4 * G - 2)) / (12 * (2 - G));
const LONGEST = 0.02, TOL = 1e-4;

export class LiveSim {
  constructor(netlist, library, { carry = {}, time = 0 } = {}) {
    const c = (this.c = new Circuit(netlist, library));
    checkWiring(c, 'time');
    this.s = new Stamper(c); this.s.mode = 'time'; this.time = time; this.n = c.stateCount;
    this.x = new Float64Array(this.n);
    this.hMax = LONGEST; this.moving = false;
    for (const p of c.parts) {
      for (let k = 0; k < (p.def.states || 0); k++) this.x[p.state + k] = carry[p.id]?.x[k] ?? p.def.initial(p.params, k);
      if (p.def.sense) { p.logic = carry[p.id]?.logic ? structuredClone(carry[p.id].logic) : { bits: null, out: [], due: Infinity }; p.logic.due = Infinity; }
      if (carry[p.id]?.memory) p.memory = { ...carry[p.id].memory };
      const T = p.def.period?.(p.params);
      if (T > 0) { this.moving = true; this.hMax = Math.min(this.hMax, T / 60); }
    }
    this.peak = Float64Array.from(this.x, (v) => Math.abs(v));
    this.gates = this.c.parts.filter((p) => p.def.sense); this.lastEvent = time; this.wall = 0;
    this.restart();
    // Let the logic find its starting state before time moves
    for (let k = 0; k < 40 && this.look(); k++) {
      // A loop of inverters never settles. Real gates don't switch in step, so let one go first.
      if (k > 20) { const p = this.gates.find((q) => q.logic.due !== Infinity), L = p.logic, j = L.next.findIndex((b, i) => b !== L.out[i]); L.out = L.out.length ? L.out.map((b, i) => (i === j ? L.next[i] : b)) : L.next; for (const q of this.gates) { q.logic.due = Infinity; q.logic.bits = null; } this.s.luAlpha = NaN; }
      for (const p of this.gates) this.flip(p); this.restart();
    }
    this.plan();
  }
  // Switching parts (chips, relays) work in two halves: sense() turns pin
  // voltages into bits, react() decides the outputs. Outputs change a short
  // delay later, so feedback between gates behaves.
  volts(p) { return p.pins.map((n) => (n < 0 ? 0 : this.s.x[n])); }
  senses() { return this.gates.map((p) => { this.s.part = p; return p.def.sense(this.volts(p), p.params, p.logic); }); }
  look(all = this.senses()) { // take in changed inputs; true if any output will change
    let any = false;
    this.gates.forEach((p, k) => { const L = p.logic, bits = all[k]; if (L.bits && L.bits.every((b, j) => b === bits[j])) return; const was = L.bits; L.bits = bits; const out = p.def.react(bits, was, L, p.params); if (out.length === L.out.length && out.every((b, j) => b === L.out[j])) { L.due = Infinity; return; } if (L.due === Infinity) L.due = this.time + (p.def.delay || 1e-8); L.next = out; any = true; });
    return any;
  }
  flip(p) { const L = p.logic; if (L.due === Infinity) return; L.out = L.next; L.due = Infinity; this.s.luAlpha = NaN; }
  plan() { for (const p of this.gates) if (p.logic.due !== Infinity) { this.corner = Math.min(this.corner, p.logic.due); this.still = false; } }
  read(what) {
    const out = new Float64Array(this.n), s = this.s;
    for (const p of this.c.parts) for (let k = 0; k < (p.def.states || 0); k++) { s.part = p; out[p.state + k] = p.def[what](s, p.params, k); }
    return out;
  }
  carry() { return Object.fromEntries(this.c.parts.map((p) => [p.id, { x: Array.from(this.x.subarray(p.state < 0 ? 0 : p.state, p.state < 0 ? 0 : p.state + (p.def.states || 0))), memory: p.memory, logic: p.logic }])); }
  nextCorner() { let t = Infinity; for (const p of this.c.parts) if (p.def.nextCorner) t = Math.min(t, p.def.nextCorner(p.params, this.time)); return t; }

  // After a change or a sudden step: hold the states, find everything else.
  restart() {
    const s = this.s, x = this.x; s.t = this.time; s.after = true;
    const held = (l) => { const p = l.part; s.part = p; if (p.def.states) return p.def.held ? p.def.held(p.params, x.subarray(p.state, p.state + p.def.states), l) : x[p.state]; return p.def.level ? p.def.level(s, p.params, l) : 0; };
    checkJump(this.c, held, held, 'Right now');
    s.alpha = 1 / (this.hMax * 1e-14);
    for (let k = 0; k < this.n; k++) s.beta[k] = -s.alpha * x[k];
    // Mid-run, a switching moment (a thyristor firing, a corner in a source) can make this one
    // held-state solve too hard to start. Then carry on from the last solved point: the next
    // steps are small and solve the true circuit, and they still report it if it can't be done.
    const back = s.x, kept = this.ran && this.c.parts.map((p) => p.memory && { ...p.memory });
    try { solvePoint(s); } catch (e) {
      if (e.code !== 'no-convergence' || !kept) throw e;
      s.x = back; this.c.parts.forEach((p, i) => { if (kept[i]) p.memory = kept[i]; }); s.luAlpha = NaN;
    }
    this.f = this.read('stateRate'); this.h = this.hMax / 1000; this.fine ||= 2e-9; this.corner = this.nextCorner(); this.still = false;
  }
  step(limit) {
    const s = this.s, n = this.n, target = Math.min(limit, this.corner);
    let h = Math.min(this.h, this.hMax), lands = false;
    if (this.wall > this.time) h = Math.min(h, Math.max((this.wall - this.time) / 2, this.fine)); else this.wall = 0;
    if (this.time + h >= target - 1e-3 * h) { h = target - this.time; lands = true; } else if (this.time + 2 * h > target) h = (target - this.time) / 2;
    if (h <= 0) { this.time = target; if (target === this.corner) this.turn(); return true; }
    const back = s.x; let x1, f1, worst = 0;
    s.after = false; s.t = this.time + G * h; s.alpha = 2 / (G * h);
    for (let k = 0; k < n; k++) s.beta[k] = -s.alpha * this.x[k] - this.f[k];
    try {
      solvePoint(s, h > 1e-9);
      const xg = this.read('stateValue'), fg = this.read('stateRate');
      s.t = lands ? target : this.time + h;
      for (let k = 0; k < n; k++) s.beta[k] = s.alpha * (C0 * this.x[k] - C1 * xg[k]);
      solvePoint(s, h > 1e-9); x1 = this.read('stateValue'); f1 = this.read('stateRate');
      for (let k = 0; k < n; k++) worst = Math.max(worst, Math.abs(ERR * h * (this.f[k] / G - fg[k] / (G * (1 - G)) + f1[k] / (1 - G))) / (TOL * Math.max(this.peak[k], Math.abs(x1[k])) + 1e-9));
    } catch (e) { if (e.code !== 'no-convergence' || h < 1e-13) throw e; s.x = back; this.h = h / 8; return false; }
    const grow = worst > 0 ? 0.9 * Math.cbrt(1 / worst) : 3;
    if (worst > 1) { s.x = back; this.h = h * Math.max(0.1, grow); if (this.h < 1e-14) throw new SolveError('step', 'The circuit is changing too fast to follow.'); return false; }
    let bits = null;
    if (this.gates.length) { // stop right where an input crosses, not somewhere past it
      bits = this.senses(); const fine = (this.fine = Math.max(2e-9, 1e-4 * Math.min(0.5, this.time - this.lastEvent)));
      if (bits.some((b, k) => b.some((q, j) => q !== this.gates[k].logic.bits?.[j]))) { if (h > fine * 1.01) { s.x = back; this.wall = this.time + h; this.h = h; return false; } this.lastEvent = s.t; this.wall = 0; } else bits = null;
    }
    // A shaft angle goes round and round. Keep it small, so it stays exact.
    for (const p of this.c.parts) if (p.def.angle != null) x1[p.state + p.def.angle] %= 2 * Math.PI;
    this.time = s.t; this.x = x1; this.f = f1; this.ran = true;
    if (bits) { this.look(bits); this.plan(); }
    let live = false;
    for (let k = 0; k < n; k++) { this.peak[k] = Math.max(this.peak[k] * 0.9999, Math.abs(x1[k])); if (Math.abs(f1[k]) * 0.05 > 1e-5 * this.peak[k] + 1e-10) live = true; }
    this.still = !this.moving && !live && !this.wall && this.corner === Infinity;
    this.h = Math.min(this.hMax, Math.max(this.h, h) * Math.min(3, Math.max(0.3, grow)));
    if (lands && this.time >= this.corner) this.turn();
    return true;
  }
  turn() { for (const p of this.gates) if (p.logic.due <= this.time * (1 + 1e-15)) this.flip(p); this.restart(); if (this.gates.length) { this.look(); this.plan(); } }
  // Runs for `dt` seconds of circuit time, or until `budget` ms of real time is
  // used up. Calls seen() after every solved step. Returns the seconds covered.
  advance(dt, budget = 10, seen = null) {
    const from = this.time, to = from + dt, end = performance.now() + budget;
    if (this.still) { this.time = to; seen?.(); return dt; }
    while (this.time < to * (1 - 1e-15)) { if (this.step(to)) seen?.(); if (this.still) { this.time = to; break; } if (performance.now() > end) break; }
    return this.time - from;
  }
  now() { return snapshot(this.s); }
}

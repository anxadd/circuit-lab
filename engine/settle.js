// DC and Time for circuits with switching chips in them. The ordinary solvers
// handle smooth parts; chips jump, so these runs use the same live engine as
// the 3D bench and report in the same form as the ordinary ones.
import { solveDC as plainDC, ratingNotes } from './dc.js';
import { timeRun as plainTime } from './time.js';
import { LiveSim } from './live.js';
import { SolveError, listNames } from './errors.js';

export const switchers = (netlist, library) => netlist.parts.filter((p) => library[p.type]?.sense);
const steady = (netlist) => ({ parts: netlist.parts.map((p) => (p.type === 'voltage-signal' || p.type === 'current-signal' ? { ...p, type: p.type === 'voltage-signal' ? 'voltage-dc' : 'current-dc', params: p.type === 'voltage-signal' ? { v: p.params.wave === 'pulse' ? p.params.low || 0 : p.params.offset || 0 } : { i: p.params.wave === 'pulse' ? p.params.low || 0 : p.params.offset || 0 } } : p)) });

function rest(netlist, library) { // lets it run from switch-on until nothing changes
  const sim = new LiveSim(steady(netlist), library); let flips = 0, events = sim.lastEvent; const end = performance.now() + 4000;
  for (let dt = 1e-6; !sim.still; dt = Math.min(100, dt * 2)) { sim.advance(dt, 400, () => { if (sim.lastEvent !== events) { events = sim.lastEvent; flips++; } }); if (flips > 300 || sim.time > 1e5 || performance.now() > end) { const ids = switchers(netlist, library).map((p) => p.id); throw new SolveError('never-settles', `This circuit keeps switching, so it has no steady state to show. Use Time to watch ${listNames(ids)} work.`, ids); } }
  return sim;
}
export function solveDC(netlist, library) {
  if (!switchers(netlist, library).length) return plainDC(netlist, library);
  const sim = rest(netlist, library), snap = sim.now(); return { kind: 'dc', ...snap, notes: [...sim.c.notes, ...ratingNotes(sim.c, snap.parts)] };
}
export function* timeRun(netlist, library, opts) {
  if (!switchers(netlist, library).length) return yield* plainTime(netlist, library, opts);
  const { stop, start } = opts; if (!(stop > 0) || !Number.isFinite(stop)) throw new SolveError('bad-value', 'The run time must be more than zero.');
  let from = null; const extra = []; if (start === 'steady') try { from = rest(netlist, library); } catch (e) { if (e.code !== 'never-settles') throw e; extra.push('This circuit never comes to rest, so the run starts from switch-on.'); }
  const sim = new LiveSim(netlist, library, from ? { carry: from.carry() } : {}), c = sim.c, t = [], rows = []; sim.hMax = Math.min(sim.hMax, stop / 500);
  // Keep points where something changes, and the point just before a jump, so
  // edges stay sharp without storing every tiny step.
  const top = new Map(); let last = null, held = null; const put = (r) => { t.push(r.t); rows.push(r.s); last = r; }, take = () => {
    const s = sim.now(), r = { t: sim.time, s }; let moved = !last || r.t - last.t >= stop / 3000; if (!moved) for (const n in s.nodes) { const v = s.nodes[n], m = Math.max(top.get(n) || 0, Math.abs(v)); top.set(n, m); if (Math.abs(v - last.s.nodes[n]) > 0.004 * m + 1e-9) { moved = true; break; } }
    if (moved) { if (held && last && held.t > last.t && r.t > held.t) put(held); put(r); held = null; } else held = r; };
  take(); let steps = 0; while (sim.time < stop * (1 - 1e-12)) { if (++steps > 400000 || t.length > 60000) throw new SolveError('too-long', `This run switches too many times to finish. It got to ${Number((sim.time * 1000).toPrecision(3))} ms. Shorten the run.`); if (sim.still) { sim.time = stop; take(); break; } if (sim.step(stop)) take(); if (steps % 60 === 0) yield sim.time / stop; }
  if (held) put(held);
  const nodes = {}, parts = {}; for (const n in rows[0].nodes) nodes[n] = rows.map((r) => r.nodes[n]);
  for (const p of c.parts) { const q = rows.map((r) => r.parts[p.id]), pick = (f) => q.map(f); parts[p.id] = { v: pick((x) => x.v), i: pick((x) => x.i), pinI: p.pins.map((_, k) => pick((x) => x.pinI[k])), pinV: p.pins.map((n, k) => (n < 0 ? null : pick((x) => x.pinV[k]))), wired: p.wired, extra: (q[0].extra || []).map((_, k) => pick((x) => x.extra[k])) }; }
  return { kind: 'time', t, nodes, parts, notes: [...c.notes, ...extra, ...ratingNotes(c, parts)], steps };
}
export function solveTime(netlist, library, opts) { const run = timeRun(netlist, library, opts); for (;;) { const r = run.next(); if (r.done) return r.value; } }

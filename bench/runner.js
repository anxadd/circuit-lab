// Keeps the bench running: solves it as it changes, feeds the meters and the
// scope, and decides when a part has had too much.
import { LiveSim } from '../engine/live.js';
import { toNetlist, wireCurrents } from './model.js';
import { realBench, throughMeters } from './real.js';

export class Runner {
  constructor(parts, library, { onBreak = () => {} } = {}) { Object.assign(this, { parts, library, onBreak, state: {}, results: {}, nodes: {}, sim: null, error: null, time: 0, speed: 1, pace: 1, paused: false, kept: {} }); }
  stateOf(id) { return (this.state[id] ||= {}); }

  // Call after any change. Charge, current and speed carry over.
  update(doc) {
    this.doc = doc;
    if (this.sim) { Object.assign(this.kept, this.sim.carry()); this.time = this.sim.time; }
    const ids = new Set(doc.items.map((q) => q.id)); for (const k in this.state) if (!ids.has(k)) delete this.state[k]; for (const k in this.kept) if (!ids.has(k.split('.')[0])) delete this.kept[k];
    this.net = toNetlist(realBench(doc), this.parts, this.library, this.state); this.sim = null; this.error = null; this.results = {}; this.nodes = {};
    this.samplers = doc.items.filter((q) => this.parts[q.type]?.sample);
    if (this.net.parts.length < 2) return;
    try { this.sim = new LiveSim(this.net, this.library, { carry: this.kept, time: this.time }); this.look(); } catch (e) { this.fail(e); }
  }
  fail(e) { if (e.name !== 'SolveError') throw e; this.error = e; this.sim = null; this.results = {}; this.nodes = {}; }
  look() { const s = this.sim.now(); this.results = throughMeters(this.doc, s.parts); this.nodes = s.nodes; }
  reset() { this.kept = {}; this.time = 0; this.sim = null; this.state = {}; this.update(this.doc); }
  press(id, down) { const s = this.stateOf(id); if (!!s.pressed === down) return; s.pressed = down; this.update(this.doc); }
  volts(point) { const n = this.net?.nodeOf(point); return n == null ? null : this.nodes[n] ?? null; }

  wires() { return this.sim ? wireCurrents(this.doc, this.parts, this.results, this.state) : {}; }

  tick(dt, budget = 9) { // dt in real seconds
    if (!this.sim || this.paused || !(dt > 0)) return;
    const want = dt * this.speed; let last = this.sim.time;
    const seen = this.samplers.length ? () => { this.look(); const now = this.sim.time, d = now - last; last = now; for (const q of this.samplers) { const st = this.stateOf(q.id); this.parts[q.type].sample((st.meter ||= {}), this.results, q, d, now, st); } } : null;
    try { const done = this.sim.advance(want, budget, seen); this.pace += (done / dt - this.pace) * 0.08; if (!seen) this.look(); this.time = this.sim.time; } catch (e) { return this.fail(e); }
    for (const q of this.doc.items) {
      const def = this.parts[q.type]; if (!def.stress || q.broken) continue;
      const st = this.stateOf(q.id), s = def.stress(q, this.results, st), over = s ? s.level - 1 : -1;
      st.level = s?.level || 0; st.heat = Math.max(0, (st.heat || 0) + (over > 0 ? Math.min(20, over) / s.slow : -0.5) * Math.min(dt, 0.1));
      if (st.heat >= 1) { st.heat = 0; this.onBreak(q, s.why, s.fuse ? 'fuse' : def.death || 'smoke'); return; }
    }
  }
}

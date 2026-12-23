// The logic simulator. Nothing here knows about volts or amps.
//
// A signal is 0, 1 or null (unknown). Unknown is an honest answer: an input
// nobody drives, or a latch that was never set, really could be either.
//
// Every part takes one tick to respond, and all parts respond together, so
// flip-flops on one clock all see the values from before the edge. A change is
// followed tick by tick until nothing moves. If it never stops, that's an error.
//
// A logic part gives: pins (each with dir 'in' or 'out', and maybe `idle`, the
// value an optional input has when unwired) and
//   evaluate(input, memory, params) -> { pinName: value }
//   start(params) -> memory          for parts that remember
import { SolveError, listNames } from '../engine/errors.js';
import { pinDefs } from '../editor/geometry.js';

export const MAX_TICKS = 1000;
export const show = (v) => (v == null ? '?' : String(v));

export class LogicSim {
  constructor(netlist, library) {
    this.parts = []; this.notes = [];
    const nets = new Map(), net = (name) => { if (!nets.has(name)) nets.set(name, { name, value: null, drivers: [], readers: [] }); return nets.get(name); };
    const uses = new Map();
    for (const p of netlist.parts) for (const n of p.nodes) if (n != null) uses.set(n, (uses.get(n) || 0) + 1);
    for (const item of netlist.parts) {
      const def = library[item.type];
      if (!def?.digital) throw new SolveError('unknown-part', `${item.id} isn't a logic part.`, [item.id]);
      const defs = pinDefs(def, item.params);
      if (item.nodes.every((n) => n == null || uses.get(n) === 1)) { this.notes.push(`${item.id} isn't wired to anything, so it was left out.`); continue; }
      const part = { id: item.id, def, params: item.params, pins: defs.map((d, k) => ({ ...d, net: item.nodes[k] == null ? null : net(item.nodes[k]) })) };
      for (const d of part.pins) if (d.net) (d.dir === 'out' ? d.net.drivers : d.net.readers).push(part);
      this.parts.push(part);
    }
    if (!this.parts.length) throw new SolveError('empty', 'There is nothing to run yet. Place some logic parts and wire them together.');
    this.nets = [...nets.values()];
    for (const n of this.nets) if (n.drivers.length > 1) {
      const ids = n.drivers.map((p) => p.id);
      throw new SolveError('clash', `The outputs of ${listNames(ids)} are wired together. If they disagree there is a short circuit, so the value on that wire can't be known. Combine them with a gate instead.`, ids);
    }
    for (const p of this.parts) {
      const loose = p.pins.filter((d) => d.dir === 'in' && !(d.optional && !d.net) && !d.net?.drivers.length).map((d) => d.name);
      if (loose.length) this.notes.push(`Nothing drives ${p.id} input ${listNames(loose)}, so it counts as unknown.`);
    }
    this.reset();
  }

  reset() {
    this.time = 0; this.history = []; this.dropped = 0;
    for (const n of this.nets) n.value = null;
    for (const p of this.parts) { p.memory = { ...(p.def.start ? p.def.start(p.params) : {}), powerUp: true }; p.next = p.def.clock ? p.def.clock(p.params) / 2 : Infinity; }
    this.settle(this.parts); // signals arriving at power-up are not clock edges
    for (const p of this.parts) p.memory.powerUp = false;
    this.record('start');
  }

  inputs(p) {
    const v = {};
    for (const d of p.pins) if (d.dir === 'in') v[d.name] = d.net ? d.net.value : d.idle ?? null;
    return v;
  }
  settle(dirty) {
    for (let tick = 0; dirty.length; tick++) {
      if (tick > MAX_TICKS) {
        const ids = dirty.map((p) => p.id);
        throw new SolveError('race', `The signals never settle: ${listNames(ids)} keep switching. Either it is a loop that oscillates, or two signals changed at once and the result depends on which gate is faster.`, ids);
      }
      const changes = [];
      for (const p of dirty) {
        const out = p.def.evaluate(this.inputs(p), p.memory, p.params);
        for (const d of p.pins) if (d.dir === 'out' && d.net && out[d.name] !== d.net.value) changes.push([d.net, out[d.name]]);
      }
      const next = new Set();
      for (const [n, v] of changes) { n.value = v ?? null; n.readers.forEach((p) => next.add(p)); }
      dirty = [...next];
    }
  }
  record(event) {
    this.history.push({ time: this.time, event, values: new Map(this.nets.map((n) => [n.name, n.value])) });
    if (this.history.length > 2000) { this.history.shift(); this.dropped++; }
  }

  toggle(id) {
    const p = this.parts.find((q) => q.id === id);
    if (!p?.def.toggles) return false;
    p.memory.on = p.memory.on ? 0 : 1;
    this.settle([p]);
    this.record(`${id} to ${p.memory.on}`);
    return true;
  }
  set(id, on) { const p = this.parts.find((q) => q.id === id); if (p.memory.on !== on) this.toggle(id); }
  get hasClock() { return this.parts.some((p) => p.def.clock); }
  // Moves to the next clock edge. Clocks whose edges coincide move together.
  step() {
    const t = Math.min(...this.parts.map((p) => p.next));
    if (!Number.isFinite(t)) return false;
    const due = this.parts.filter((p) => p.next <= t * (1 + 1e-9));
    this.time = t;
    for (const p of due) { p.memory.on = p.memory.on ? 0 : 1; p.edges = Math.round((2 * t) / p.def.clock(p.params)); p.next = ((p.edges + 1) * p.def.clock(p.params)) / 2; }
    this.settle(due);
    this.record(due.map((p) => `${p.id} to ${p.memory.on}`).join(', '));
    return true;
  }
  // Values on each pin, for drawing and for tables
  state() {
    return Object.fromEntries(this.parts.map((p) => [p.id, { pins: Object.fromEntries(p.pins.map((d) => [d.name, d.net ? d.net.value : d.idle ?? null])), memory: p.memory }]));
  }
}

// Things worth a line on the timing diagram: [{key, id, name, node}]
export function signals(netlist, library) {
  const main = [], rest = [];
  for (const p of netlist.parts) {
    const def = library[p.type];
    pinDefs(def, p.params).forEach((d, k) => {
      if (p.nodes[k] == null) return;
      const show = def.shown?.includes(d.name), outs = pinDefs(def, p.params).filter((x) => x.dir === 'out').length;
      if (show || d.dir === 'out') (show ? main : rest).push({ key: `${p.id}:${d.name}`, id: p.id, name: show && pinDefs(def, p.params).length === 1 ? p.id : outs === 1 ? p.id : `${p.id} ${d.name}`, node: p.nodes[k], role: def.role, main: show });
    });
  }
  const order = { clock: 0, input: 1 };
  main.sort((a, b) => (order[a.role] ?? 2) - (order[b.role] ?? 2));
  return [...main, ...rest];
}

// Every input combination against every output.
export function truthTable(netlist, library) {
  const sim = new LogicSim(netlist, library), ins = sim.parts.filter((p) => p.def.toggles);
  const keeps = sim.parts.filter((p) => p.def.start && !p.def.toggles && !p.def.clock).map((p) => p.id);
  if (keeps.length || sim.hasClock) throw new SolveError('memory', `A truth table only works when the outputs depend on the inputs alone. ${keeps.length ? `${listNames(keeps)} ${keeps.length > 1 ? 'remember' : 'remembers'} what happened before` : 'This circuit has a clock'}, so use Simulate and read the timing diagram.`, keeps);
  if (!ins.length) throw new SolveError('no-input', 'Add at least one input switch. The table lists every combination of them.');
  if (ins.length > 8) throw new SolveError('too-long', `${ins.length} switches would need ${2 ** ins.length} rows. The limit is 8 switches, which is 256 rows.`);
  const sig = signals(netlist, library), lamps = sig.filter((s) => s.role === 'output'), outs = lamps.length ? lamps : sig.filter((s) => s.role == null);
  if (!outs.length) throw new SolveError('no-output', 'Add a lamp to the output you want in the table.');
  const rows = [];
  for (let k = 0; k < 2 ** ins.length; k++) {
    // Start clean each time, so no row can depend on the one before.
    for (const n of sim.nets) n.value = null;
    ins.forEach((p, j) => { p.memory.on = (k >> (ins.length - 1 - j)) & 1; });
    sim.settle(sim.parts);
    rows.push([...ins.map((p) => p.memory.on), ...outs.map((o) => sim.nets.find((n) => n.name === o.node)?.value ?? null)]);
  }
  return { kind: 'truth', inputs: ins.map((p) => p.id), outputs: outs.map((o) => o.name), rows, notes: sim.notes };
}

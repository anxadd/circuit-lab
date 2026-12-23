// Turns a netlist into something the solvers can use.
//
// Netlist: { parts: [{ id, type, params, nodes: [name, ...] }] }
// A node is any string. '0' is ground. A pin left unwired is null.
//
// Unknowns are ordered: node voltages first, then branch currents. This is
// modified nodal analysis (MNA). A part asks for branch currents when its
// current can't be written as conductance times voltage.
import { SolveError } from './errors.js';

export const GROUND = '0';

export const isNonlinear = (p) => (typeof p.def.nonlinear === 'function' ? p.def.nonlinear(p.params) : !!p.def.nonlinear);

export class Circuit {
  constructor(netlist, library) {
    this.parts = [];
    this.nodeNames = [];
    this.notes = [];
    const index = new Map([[GROUND, -1]]);
    let grounded = false;
    const seen = new Set();

    const uses = new Map();
    for (const p of netlist.parts) for (const n of p.nodes) if (n != null) uses.set(n, (uses.get(n) || 0) + 1);

    for (const item of netlist.parts) {
      const def = library[item.type];
      if (!def) throw new SolveError('unknown-part', `This version doesn't know the part type "${item.type}".`, [item.id]);
      if (seen.has(item.id)) throw new SolveError('duplicate', `Two parts are both called ${item.id}.`, [item.id]);
      seen.add(item.id);
      if (def.isGround) { if (item.nodes[0] === GROUND) grounded = true; continue; }

      const alone = item.nodes.every((n) => n == null || (n !== GROUND && uses.get(n) === 1));
      if (alone) { this.notes.push(`${item.id} isn't wired to anything, so it was left out.`); continue; }

      const params = {};
      for (const spec of def.params) {
        const v = item.params?.[spec.key] ?? spec.default;
        params[spec.key] = v;
        if (spec.choices || (spec.when && !spec.when({ ...item.params }))) continue;
        const where = `${item.id}: ${spec.label.toLowerCase()}`;
        if (typeof v !== 'number' || !Number.isFinite(v)) throw new SolveError('bad-value', `${where} isn't a number.`, [item.id]);
        if (spec.positive && !(v > 0)) throw new SolveError('bad-value', `${where} must be more than zero.${spec.zeroHint ? ' ' + spec.zeroHint : ''}`, [item.id]);
        if (spec.min != null && v < spec.min) throw new SolveError('bad-value', `${where} can't be below ${spec.min}.`, [item.id]);
        if (spec.max != null && v > spec.max) throw new SolveError('bad-value', `${where} can't be above ${spec.max}.`, [item.id]);
      }
      if (def.validate) {
        const why = def.validate(params);
        if (why) throw new SolveError('bad-value', `${item.id}: ${why}`, [item.id]);
      }

      const pins = item.nodes.map((n, k) => {
        if (n == null) {
          // Most parts treat a pin with no wire as grounded because no current
          // can flow there. A chip's spare outputs really do float.
          if (!def.floats) return -1;
          this.nodeNames.push(`~${item.id}.${k + 1}`); return this.nodeNames.length - 1;
        }
        if (!index.has(n)) { index.set(n, this.nodeNames.length); this.nodeNames.push(n); }
        return index.get(n);
      });
      this.parts.push({ id: item.id, def, params, pins, wired: item.nodes.map((n) => n != null), branch: -1, state: -1, memory: {} });
    }

    if (!this.parts.length) throw new SolveError('empty', 'There is nothing to solve yet. Place some parts and wire them together.');
    if (!grounded) throw new SolveError('no-ground', 'There is no ground. Voltages are measured from ground, so add one ground symbol and wire it in.');

    this.nodeCount = this.nodeNames.length;
    this.size = this.nodeCount;
    this.stateCount = 0;
    this.branchOwner = [];
    for (const p of this.parts) {
      const nb = p.def.branches || 0, ns = p.def.states || 0;
      if (nb) { p.branch = this.size; this.size += nb; for (let i = 0; i < nb; i++) this.branchOwner.push(p.id); }
      if (ns) { p.state = this.stateCount; this.stateCount += ns; }
    }
    this.nonlinear = this.parts.some((p) => isNonlinear(p));
  }

  // Which parts touch an unknown. Used to explain a singular matrix.
  partsAt(unknown) {
    if (unknown >= this.nodeCount) return [this.branchOwner[unknown - this.nodeCount]];
    return this.parts.filter((p) => p.pins.includes(unknown)).map((p) => p.id);
  }
}

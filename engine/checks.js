// Checks the wiring before solving, so a bad circuit gets a reason, not a number.
//
// Each part describes itself with links(params, mode): [{a, b, kind}]
// (leave b out for a link to ground)
//   'conducts'  current depends on voltage (resistor)
//   'voltage'   forces the voltage between two pins (battery, ammeter)
//   'current'   forces the current (current source)
//   'open'      passes nothing (voltmeter)
// mode is 'dc', 'time', 'ac' or 'jump'. A capacitor is open in DC but conducts in time and
// AC, and an inductor is a plain wire in DC. In 'jump' (one instant) a capacitor
// holds its voltage and an inductor holds its current.
import { SolveError, listNames } from './errors.js';

class Groups {
  constructor(n) { this.up = Array.from({ length: n }, (_, i) => i); }
  find(i) { while (this.up[i] !== i) { this.up[i] = this.up[this.up[i]]; i = this.up[i]; } return i; }
  join(a, b) { a = this.find(a); b = this.find(b); if (a === b) return false; this.up[a] = b; return true; }
}

const allLinks = (c, mode) => c.parts.flatMap((p) =>
  p.def.links(p.params, mode).map((l) => ({ ...l, part: p, na: p.pins[l.a] + 1, nb: l.b == null ? 0 : p.pins[l.b] + 1 })));
// Node numbers are shifted by one here so that ground is 0.

function pathParts(edges, from, to) {
  const prev = new Map([[from, null]]), queue = [from];
  while (queue.length) {
    const n = queue.shift();
    if (n === to) break;
    for (const e of edges) {
      const m = e.na === n ? e.nb : e.nb === n ? e.na : -1;
      if (m >= 0 && !prev.has(m)) { prev.set(m, { n, id: e.part.id }); queue.push(m); }
    }
  }
  const out = [];
  for (let s = prev.get(to); s; s = prev.get(s.n)) out.push(s.id);
  return out;
}

export function checkWiring(c, mode) {
  const links = allLinks(c, mode), n = c.nodeCount + 1;

  // 1. Loops made only of parts that force a voltage.
  const volt = new Groups(n), used = [];
  for (const l of links) {
    if (l.kind !== 'voltage') continue;
    if (volt.join(l.na, l.nb)) { used.push(l); continue; }
    const ids = [l.part.id, ...pathParts(used, l.na, l.nb)];
    if (ids.length === 1) {
      throw new SolveError('voltage-loop', l.part.def.meter
        ? `${ids[0]} has both ends on the same wire, so its current can't be worked out. Put it in series instead.`
        : `${ids[0]} is shorted: a wire joins both of its ends.`, ids);
    }
    const coils = ids.filter((id) => c.parts.find((p) => p.id === id).def.states);
    const why = mode === 'dc' && coils.length
      ? `${listNames(coils)} ${coils.length > 1 ? 'act' : 'acts'} as a plain wire in DC, so nothing limits or decides the current around this loop.`
      : 'Nothing in the loop limits or decides the current.';
    throw new SolveError('voltage-loop', `${listNames(ids)} form a loop with no resistance. ${why} Add a resistor in the loop.`, ids);
  }

  // 2. Nodes with no route to ground.
  const g = new Groups(n);
  for (const l of links) if (l.kind === 'conducts' || l.kind === 'voltage') g.join(l.na, l.nb);
  const home = g.find(0), lost = [];
  for (let i = 1; i < n; i++) if (g.find(i) !== home) lost.push(i);
  if (!lost.length) return;
  const isle = new Set(lost.filter((i) => g.find(i) === g.find(lost[0])));
  const touching = links.filter((l) => isle.has(l.na) !== isle.has(l.nb));
  const inside = c.parts.filter((p) => p.pins.some((k) => isle.has(k + 1)));
  const ids = inside.map((p) => p.id);
  const sources = touching.filter((l) => l.kind === 'current').map((l) => l.part.id);
  if (sources.length) {
    throw new SolveError('no-path', `The current from ${listNames(sources)} has no complete path back.${mode === 'dc' ? ' Capacitors block DC.' : ''} Give it a route to ground through a resistor.`, sources);
  }
  const caps = mode === 'dc' ? touching.filter((l) => l.part.def.states).map((l) => l.part.id) : [];
  if (caps.length) {
    throw new SolveError('floating', `In DC, ${listNames(caps)} ${caps.length > 1 ? 'block' : 'blocks'} current, so the wiring at ${listNames(ids)} is cut off from ground and its voltage could be anything. Add a resistor path to ground, or use Time mode starting from empty.`, ids);
  }
  if (inside.length === 1) {
    throw new SolveError('floating', `${ids[0]} has an end that isn't connected to anything.`, ids);
  }
  throw new SolveError('floating', `${listNames(ids)} ${ids.length > 1 ? 'have' : 'has'} no connection to ground, so the voltages there could be anything. Wire that section to ground.`, ids);
}

// At the start of a time run, and at every sudden source step, a capacitor
// keeps its voltage and an inductor keeps its current. If that clashes with an
// ideal source the real answer is an infinite spike, so refuse.
//   voltageOf(link) / currentOf(link): value held at this instant, first pin
//   relative to second.
export function checkJump(c, voltageOf, currentOf, when) {
  const links = allLinks(c, 'jump'), n = c.nodeCount + 1;

  const edges = [], pot = new Array(n).fill(0), g = new Groups(n);
  for (const l of links) {
    if (l.kind !== 'voltage') continue;
    const v = voltageOf(l);
    const ga = g.find(l.na), gb = g.find(l.nb);
    if (ga === gb) {
      const miss = pot[l.na] - pot[l.nb] - v;
      const scale = Math.max(1e-9, Math.abs(v), Math.abs(pot[l.na]), Math.abs(pot[l.nb]));
      if (Math.abs(miss) > 1e-6 * scale) {
        const ids = [l.part.id, ...pathParts(edges, l.na, l.nb)];
        const caps = ids.filter((id) => c.parts.find((p) => p.id === id).def.states);
        throw new SolveError('spike', `${when}, ${listNames(ids)} disagree about the voltage by ${Number(Math.abs(miss).toPrecision(4))} V with no resistance between them. ${listNames(caps)} would need an infinite current. Add a small series resistor.`, ids);
      }
      continue;
    }
    const shift = pot[l.nb] + v - pot[l.na];
    for (let i = 0; i < n; i++) if (g.find(i) === ga) pot[i] += shift;
    g.join(l.na, l.nb);
    edges.push(l);
  }

  const h = new Groups(n), forced = links.filter((l) => l.kind === 'current');
  for (const l of links) if (l.kind === 'conducts' || l.kind === 'voltage') h.join(l.na, l.nb);
  const sum = new Map(), size = new Map(), who = new Map();
  for (const l of forced) {
    const i = currentOf(l), a = h.find(l.na), b = h.find(l.nb);
    if (a === b) continue;
    for (const [k, s] of [[a, -1], [b, 1]]) {
      sum.set(k, (sum.get(k) || 0) + s * i);
      size.set(k, (size.get(k) || 0) + Math.abs(i));
      who.set(k, [...(who.get(k) || []), l.part.id]);
    }
  }
  for (const [k, s] of sum) {
    if (Math.abs(s) > 1e-6 * Math.max(1e-12, size.get(k))) {
      const ids = who.get(k);
      const coils = ids.filter((id) => c.parts.find((p) => p.id === id).def.states);
      throw new SolveError('spike', `${when}, ${listNames(ids)} try to force different currents through the same path. ${listNames(coils)} would need an infinite voltage. Add a resistor in parallel with ${listNames(coils)}.`, ids);
    }
  }
}

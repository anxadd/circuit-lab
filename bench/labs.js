// Guided labs. A lab says which parts it needs, which nets each one joins, and
// in what order to build. Nothing says where on the board: any layout with the
// right connections passes.
//   join: { R1: ['P', 'a'] }   R1 goes between net P and net a
import { newBench } from './model.js';
import { PARTS } from './parts/index.js';
import { EXAMPLES } from './examples.js';
import * as M from './model.js';
import { nets, spot, end, place, column, stripHoles } from './nets.js';
import { holes } from './board.js';
import { tidy } from './group.js';
import { format } from '../parts/units.js';

const report = (name) => EXAMPLES.find((e) => e.name === name).build().report, mA = (x) => (x * 1000).toFixed(2), V = (x) => x.toFixed(2), sum = (a, b, t, f) => `${f(a)} + ${f(b)} = ${f(a + b)}, and ${t}`;
export const LABS = [
  { id: 'led', name: 'Light an LED', about: 'Start here if the breadboard is new to you. 3 steps.', supply: 5, parts: { R1: ['resistor', { r: 220 }], LED1: ['led', { colour: 'red' }] }, join: { PS1: ['P', 'G'], R1: ['P', 'a'], LED1: ['a', 'G'] },
    steps: [['PS1', 'Bring power to the board', 'Run a red wire from PS1 + to a red rail, and a black wire from PS1 − to a blue rail.'], ['R1', 'Add the resistor', 'Put one leg of R1 in the + rail. The other leg goes in any empty row.'], ['LED1', 'Add the LED', 'Its + leg shares a row with R1’s free leg. Its − leg goes to the − rail.']], end: 'It lights. R1 keeps the current at about 14 mA. Set R1 to 1 Ω if you want to see why it’s there.' },
  { id: 'ohm', name: 'Ohm’s law', about: 'One resistor, a voltmeter and an ammeter. 4 steps and a table.', supply: 2, parts: { R1: ['resistor', { r: 470 }], M1: ['panel', { kind: 'ma' }], M2: ['panel', { kind: 'v' }] }, join: { PS1: ['P', 'G'], M1: ['P', 'a'], R1: ['a', 'G'], M2: ['a', 'G'] },
    steps: [['PS1', 'Bring power to the board', 'Wire PS1 + to a red rail and PS1 − to a blue rail.'], ['M1', 'Put the ammeter in line', 'M1’s red lead goes in the + rail. Its black lead goes in an empty row. All the current has to pass through it.'], ['R1', 'Add the resistor', 'From the row with M1’s black lead to the − rail.'], ['M2', 'Put the voltmeter across R1', 'Red lead on the M1 side of R1, black lead on the − side.']],
    values: [2, 4, 6, 8, 10], cols: [['V', 'M2', 'v'], ['I', 'M1', 'i']], law: ([v, i]) => `${V(v)} V ÷ ${mA(i)} mA = ${(v / i).toFixed(0)} Ω`, end: 'V ÷ I gives the same resistance every time. That’s Ohm’s law.',
    report: () => ({ no: '', name: 'Verification of Ohm’s Law', caption: 'verification of Ohm’s Law', supply: '2, 4, 6, 8, 10', source: 'V1', cols: [{ key: 'VM1:p0', head: 'V' }, { key: 'AM1:p0', head: 'I' }] }) },
  { id: 'kcl', name: 'Kirchhoff’s current law', about: 'Your lab 3: five resistors, five ammeters. 7 steps and a table.', supply: 10, mine: true,
    parts: { R1: ['resistor', { r: 323.3 }], R2: ['resistor', { r: 329 }], R3: ['resistor', { r: 980 }], R4: ['resistor', { r: 976 }], R5: ['resistor', { r: 325 }], ...Object.fromEntries([1, 2, 3, 4, 5].map((k) => [`M${k}`, ['panel', { kind: 'ma' }]])) },
    join: { PS1: ['P', 'G'], R1: ['P', 'a'], M1: ['a', 'A'], M2: ['A', 'b'], R2: ['b', 'B'], M3: ['A', 'c'], R3: ['c', 'd'], M4: ['d', 'e'], R4: ['e', 'B'], M5: ['B', 'f'], R5: ['f', 'G'] },
    steps: [['PS1', 'Bring power to the board', 'Wire PS1 + to a red rail and PS1 − to a blue rail.'], ['R1', 'Add R1', 'One leg in the + rail, the other in an empty row.'], ['M1', 'Measure I1', 'M1’s red lead shares R1’s free row. Its black lead goes in a new row. That new row is the node where the current splits.'], ['M2 R2', 'First branch', 'M2’s red lead goes in the node. M2’s black lead goes in a new row with one leg of R2. R2’s other leg goes in another new row: the second node.'], ['M3 R3', 'Second branch', 'M3’s red lead goes in the first node, next to M2’s. Its black lead shares a new row with R3. R3’s other leg goes in a new row.'], ['M4 R4', 'Finish the second branch', 'M4’s red lead shares R3’s free row. Its black lead shares a new row with R4. R4 ends in the second node, with R2.'], ['M5 R5', 'Back to the supply', 'M5’s red lead goes in the second node. Its black lead shares a new row with R5. R5 ends in the − rail.']],
    values: [10, 12, 14, 16, 18, 20, 22], cols: [1, 2, 3, 4, 5].map((k) => [`I${k}`, `M${k}`, 'i']), law: (r) => sum(r[1], r[2], `I1 is ${mA(r[0])} mA`, mA), end: 'I2 + I3 equals I1 in every row. What flows into the node flows out. That’s KCL.', report: () => report('KCL lab') },
  { id: 'kvl', name: 'Kirchhoff’s voltage law', about: 'Your lab 4: a voltmeter on every resistor. 7 steps and a table.', supply: 6, mine: true,
    parts: { R1: ['resistor', { r: 2174 }], R2: ['resistor', { r: 975 }], R3: ['resistor', { r: 387 }], R4: ['resistor', { r: 469 }], R5: ['resistor', { r: 1957 }], ...Object.fromEntries([1, 2, 3, 4, 5].map((k) => [`M${k}`, ['panel', { kind: 'v' }]])), M6: ['panel', { kind: 'ma' }] },
    join: { PS1: ['P', 'G'], M6: ['P', 'a'], R1: ['a', 'b'], R2: ['b', 'c'], R3: ['b', 'd'], R4: ['d', 'c'], R5: ['c', 'G'], M1: ['a', 'b'], M2: ['b', 'c'], M3: ['b', 'd'], M4: ['d', 'c'], M5: ['c', 'G'] },
    steps: [['PS1', 'Bring power to the board', 'Wire PS1 + to a red rail and PS1 − to a blue rail.'], ['M6', 'Put the ammeter in line', 'M6’s red lead goes in the + rail and its black lead in an empty row.'], ['R1 R2', 'R1 and R2', 'R1 goes from M6’s row to a new row. R2 goes from there to another new row.'], ['R3 R4', 'The other way round', 'R3 starts in the row where R1 meets R2 and ends in a new row. R4 goes from there to R2’s far end.'], ['R5', 'Back to the supply', 'R5 goes from the row where R2 meets R4 to the − rail.'], ['M1 M5', 'Voltmeters on the main path', 'M1 goes across R1 and M5 across R5. Red leads on the side nearer PS1 +.'], ['M2 M3 M4', 'Voltmeters on the loop', 'A row only has 5 holes, and one of yours needs 6. When it fills up, run a wire from it to an empty row and carry on there. M2 across R2, M3 across R3, M4 across R4. Red leads on the side nearer PS1 +.']],
    values: [6, 8, 10, 12, 14, 16, 18], cols: [...[1, 2, 3, 4, 5].map((k) => [`V${k}`, `M${k}`, 'v']), ['Total I', 'M6', 'i']], law: (r) => `${V(r[0])} + ${V(r[1])} + ${V(r[4])} = ${V(r[0] + r[1] + r[4])} V. Inner loop: ${V(r[2])} + ${V(r[3])} = ${V(r[2] + r[3])} V`, end: 'V1 + V2 + V5 equals the supply, and V3 + V4 equals V2. The drops round any loop add up. That’s KVL.', report: () => report('KVL lab') },
];
export const labOf = (doc) => LABS.find((l) => l.id === doc.lab);

export function startLab(lab) { // everything it needs, laid out on the mat
  const d = { ...newBench(), name: lab.name, lab: lab.id }, R = Object.entries(lab.parts), loose = R.filter(([, [t]]) => PARTS[t].bendy), meters = R.filter(([, [t]]) => !PARTS[t].bendy), full = (t, p) => ({ ...Object.fromEntries((PARTS[t].params || []).map((s) => [s.key, s.default])), ...p });
  d.items.push({ id: 'PS1', type: 'supply', params: full('supply', { v: lab.supply, limit: 1 }), rot: 0, x: -33, z: -7 });
  meters.forEach(([id, [type, p]], k) => { const x = meters.length > 4 ? -11 + k * 10.2 : (k - (meters.length - 1) / 2) * 10.6 + 6, z = -17.5; d.items.push({ id, type, params: full(type, p), rot: 0, x, z, tips: PARTS[type].leads.map((l) => [x + l.x, z + l.z]) }); });
  loose.forEach(([id, [type, p]], k) => { const s = PARTS[type].span, x = (k - (loose.length - 1) / 2) * 9; d.items.push({ id, type, params: full(type, p), rot: 0, legs: [[x - s / 2, 18], [x + s / 2, 18]] }); });
  return d;
}

const swaps = (doc, id) => { const q = M.find(doc, id); return q?.type === 'resistor'; };
// How far the build has got: { step, problems, tried, flips }. step equals the
// number of steps when everything is right.
export function progress(doc, lab, parts, library) {
  const N = nets(doc, parts, library), known = new Map(), used = new Map(), flips = {}; // target net -> bench net, and back
  const boardy = (n) => N.on(n).some((x) => M.isHole(x.at)) || doc.wires.some((w) => (M.isHole(w.a) && N.at(w.a) === n) || (M.isHole(w.b) && N.at(w.b) === n));
  for (let s = 0; s < lab.steps.length; s++) {
    const ids = lab.steps[s][0].split(' '), gone = ids.filter((id) => !M.find(doc, id)); if (gone.length) return { step: s, flips, tried: true, problems: [`${gone.join(' and ')} is gone from the bench. Undo, or start the lab again.`], known };
    for (const id of ids) { const want = lab.parts[id]?.[1], q = M.find(doc, id); for (const k in want || {}) if (q.params[k] !== want[k]) return { step: s, flips, tried: true, problems: [`${id} should be ${k === 'r' ? format(want[k], 'Ω', 4) : k === 'kind' ? (want[k] === 'ma' ? 'an ammeter' : 'a voltmeter') : want[k]}. It’s been changed.`], known }; }
    if (ids[0] === 'PS1') {
      const [p, g] = [N.of('PS1', 0), N.of('PS1', 1)], miss = [p, g].map((n) => !boardy(n)), tried = doc.wires.some((w) => String(w.a).startsWith('PS1:') || String(w.b).startsWith('PS1:'));
      if (p === g) return { step: s, flips, tried: true, problems: ['PS1 + and − are joined together. That’s a short circuit, so take one of the wires out.'], known }; if (miss[0] || miss[1]) return { step: s, flips, tried, problems: tried ? [`PS1 ${miss[0] ? '+' : '−'} still needs a wire to the board.`] : [], known };
      known.set('P', p).set('G', g); used.set(p, 'P').set(g, 'G'); continue;
    }
    // Resistors work either way round, so try both and keep the better fit
    const free = ids.filter((id) => swaps(doc, id)); let best = null;
    for (let m = 0; m < 1 << free.length; m++) { const f = Object.fromEntries(free.map((id, k) => [id, !!(m & (1 << k))])), t = trial(doc, lab, parts, N, ids, f, known, used); if (!best || t.score < best.score) best = { ...t, f }; }
    if (best.problems.length) return { step: s, flips, tried: ids.some((id) => (M.find(doc, id).legs || M.find(doc, id).tips).some(M.isHole)), problems: best.problems, known };
    Object.assign(flips, best.f); for (const [t, n] of best.known) { known.set(t, n); used.set(n, t); }
  }
  return { step: lab.steps.length, flips, tried: true, problems: [], known };
}
function trial(doc, lab, parts, N, ids, flip, known, used) {
  const k2 = new Map(known), u2 = new Map(used), problems = []; let score = 0; const bad = (cost, t) => { score += cost; problems.push(t); };
  for (const id of ids) {
    const q = M.find(doc, id), at = (k) => (flip[id] ? 1 - k : k), n = [0, 1].map((k) => N.of(id, at(k))), want = lab.join[id];
    if (n[0] === n[1] && M.isHole(place(doc, q, 0, parts))) { bad(4, `${id} has both ${q.legs ? 'legs' : 'leads'} joined together, so it’s bypassed.${spot(place(doc, q, 0, parts)) ? ' Move one to a different row.' : ''}`); continue; }
    const meant = want.map((t, k) => [k2.get(t), n[1 - k]]); if (!flip[id] && !swaps(doc, id) && meant.every(([a, b]) => a == null || a === b) && meant.some(([a]) => a != null) && want.some((t, k) => k2.get(t) != null && k2.get(t) !== n[k])) { bad(1, q.type === 'led' ? `${id} is the wrong way round. Click it and press Swap ends.` : `${id} is backwards, so it would read negative. Swap its red and black leads.`); continue; }
    want.forEach((t, k) => {
      const p = place(doc, q, at(k), parts), who = end(q, at(k), parts, doc), goal = k2.get(t);
      if (Array.isArray(p) && !N.on(n[k]).some((x) => x.id !== id)) return bad(3, `${who} isn’t in the board yet.`);
      if (goal == null) { const other = u2.get(n[k]); if (other != null) return bad(2, `${who} should have a new row to itself, but it’s in ${spot(p) || 'one that’s in use'} with ${friend(doc, N, n[k], id, parts)}.`); k2.set(t, n[k]); u2.set(n[k], t); return; }
      if (goal === n[k]) return; const mate = N.on(goal).find((x) => x.id !== id && M.isHole(x.at) && ids.concat(Object.keys(lab.join)).includes(x.id)), mq = mate && M.find(doc, mate.id), mine = column(p), theirs = mate && column(mate.at), name = mate ? end(mq, mate.k, parts, doc) : t === 'P' ? 'PS1 +' : t === 'G' ? 'PS1 −' : 'the last part';
      if (mine && theirs && mine.b === theirs.b && mine.side === theirs.side && Math.abs(mine.n - theirs.n) === 1) return bad(2, `${who} is one row too far ${mine.n < theirs.n ? 'left' : 'right'}. It’s in row ${mine.n}, and ${name} is in row ${theirs.n}.`);
      if (mine && theirs && mine.b === theirs.b && mine.n === theirs.n) return bad(2, `${who} is on the wrong side of the middle gap. The two halves of row ${mine.n} aren’t joined.`);
      bad(2.5, `${who} should join ${name}${mate && spot(mate.at) ? ` in ${spot(mate.at)}` : t === 'P' ? ' in the + rail' : t === 'G' ? ' in the − rail' : ''}. Right now it’s in ${spot(p) || 'the wrong place'}.`);
    });
  }
  return { score, problems, known: k2 };
}
function friend(doc, N, n, id, parts) { const x = N.on(n).find((y) => y.id !== id); return x ? end(M.find(doc, x.id), x.k, parts, doc) : 'something else'; }

// Holes that belong to the nets this step has to reach, for the hint
export function hintHoles(doc, lab, parts, library, now = progress(doc, lab, parts, library)) {
  const step = lab.steps[now.step]; if (!step) return []; const N = nets(doc, parts, library), out = new Set(); if (step[0] === 'PS1') return doc.items.filter((q) => q.type === 'board').flatMap((b) => [...stripHoles(doc, `${b.id}/+b1`), ...stripHoles(doc, `${b.id}/-b1`)]);
  for (const id of step[0].split(' ')) for (const t of lab.join[id]) { const n = now.known.get(t); if (n == null) continue; const cand = N.on(n).filter((x) => M.isHole(x.at)).map((x) => x.at).concat(doc.wires.flatMap((w) => [w.a, w.b]).filter((p) => M.isHole(p) && N.at(p) === n)); cand.forEach((p) => stripHoles(doc, p).forEach((h) => out.add(h))); }
  return [...out];
}
const holeAt = (all, p) => all.find((h) => h.p === p);
const cross = (a, b, c, d) => { const s = (p, q, r) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x)); return s(a, b, c) !== s(a, b, d) && s(c, d, a) !== s(c, d, b); };
// Does the current step for you, on whatever board you have
export function showStep(doc, lab, parts, library) {
  let d = structuredClone(doc); const now = progress(d, lab, parts, library), step = lab.steps[now.step]; if (!step) return d;
  if (step[0] === 'PS1') { const have = (k) => { const N = nets(d, parts, library), n = N.of('PS1', k); return d.wires.some((w) => [w.a, w.b].some((p) => M.isHole(p) && N.at(p) === n)); }; d.wires = d.wires.filter((w) => !Array.isArray(w.a) && !Array.isArray(w.b)); if (nets(d, parts, library).of('PS1', 0) === nets(d, parts, library).of('PS1', 1)) d.wires = []; for (const [k, h, c] of [[0, '+b1', '#D23B2E'], [1, '-b1', '#23262D']]) if (!have(k)) { const r = M.addWire(d, parts, `PS1:${k}`, `BB1/${h}`, c); if (r.doc) d = r.doc; } return d; }
  const ids = step[0].split(' '), known = new Map(now.known), refresh = () => { for (const [t, n] of progress(d, lab, parts, library).known) known.set(t, n); };
  for (const id of ids) { const q = M.find(d, id); if (q.legs) q.legs = q.legs.map((_, k) => [40 + k * 3, 30]); else q.tips = q.tips.map((_, k) => [40 + k * 3, 34]); } // lift them out first
  const board = () => { const t = M.taken(d, parts), b = M.boards(d)[0], all = holes(b.size).map((h) => ({ p: `${b.id}/${h.name}`, x: h.x, z: h.z, s: h.strip, rail: /^[+-]/.test(h.name) })), busy = new Set(all.filter((h) => t.has(h.p)).map((h) => h.s)); return { t, all, fresh: all.filter((h) => !h.rail && !busy.has(h.s) && /[chbi]$/.test(h.p)) }; };
  // A row about to fill up gets a wire to an empty one, while there's still a hole for it
  const widen = (n) => { const N = nets(d, parts, library), { t, all, fresh } = board(), free = all.filter((h) => !t.has(h.p) && N.at(h.p) === n); if (free.length !== 1 || free[0].rail) return; const to = fresh.sort((a, b) => Math.hypot(a.x - free[0].x, a.z - free[0].z) - Math.hypot(b.x - free[0].x, b.z - free[0].z))[0], r = to && M.addWire(d, parts, free[0].p, to.p, '#F2B91D'); if (r?.doc) d = tidy(r.doc, parts, [r.id]); };
  for (const id of ids) {
    for (const t of lab.join[id]) if (known.has(t)) widen(known.get(t)); refresh(); // a new wire can rename nets
    const N = nets(d, parts, library), taken = M.taken(d, parts), b = M.boards(d)[0], q = M.find(d, id), all = holes(b.size).map((h) => ({ p: `${b.id}/${h.name}`, x: h.x, z: h.z, s: h.strip, rail: /^[+-]/.test(h.name) })), busy = new Set(all.filter((h) => taken.has(h.p)).map((h) => h.s));
    const cand = lab.join[id].map((t) => (known.has(t) ? all.filter((h) => !taken.has(h.p) && N.at(h.p) === known.get(t)) : all.filter((h) => !h.rail && !busy.has(h.s) && /[chbi]$/.test(h.p)))), span = parts[q.type].span || 4; let best = null;
    // Keep clear of what's already there: crossing another part costs most, sitting close costs a little
    const near = [...M.taken(d, parts).keys()].map((p) => holeAt(all, p)).filter(Boolean), bodies = d.items.filter((o) => o.legs?.every(M.isHole)).map((o) => o.legs.map((p) => holeAt(all, p))), crowd = (a, c, w) => { let t = 0; for (const [p, r] of bodies) if (cross(a, c, p, r)) t += 9 * w; const m = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }; for (const h of near) for (const e of [a, c, m]) { const D = Math.hypot(h.x - e.x, h.z - e.z); if (D < 3) t += (3 - D) * 0.8 * w; } return t; };
    for (const a of cand[0]) for (const c of cand[1]) { if (a.s === c.s) continue; const L = Math.hypot(a.x - c.x, a.z - c.z), cost = Math.abs(L - span) + (L < span ? 4 : 0) + (a.z * c.z < 0 ? (q.legs ? 6 : 1.5) : 0) + (q.legs ? Math.abs(a.z - c.z) * 1.2 : 0) + Math.abs(a.x + c.x) * 0.02 + crowd(a, c, q.legs ? 1 : 0.35); if (!best || cost < best.cost) best = { cost, l: [a.p, c.p] }; }
    if (!best) return doc; if (q.legs) q.legs = best.l; else q.tips = best.l; const M2 = nets(d, parts, library); lab.join[id].forEach((t, k) => known.set(t, M2.of(id, k)));
  }
  return d;
}

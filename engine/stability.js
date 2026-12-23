// A circuit with positive feedback can have a DC solution that it would never
// rest at, like a pencil balanced on its point. This catches two cases.
//
// 1. The solution runs away. Every circuit has natural responses e^(σt). If any
//    real σ is positive, the smallest nudge grows. Those are the real positive
//    zeros of the determinant of the circuit's matrix, with d/dt replaced by σ,
//    so look for the determinant changing sign. A picofarad at each node stands
//    in for stray capacitance, so that purely resistive latches count too.
// 2. An op-amp sits at one output limit but would sit at the other just as well.
import { ACStamper } from './ac-stamper.js';
import { factorReal } from './matrix.js';
import { solvePoint } from './solve.js';
import { SolveError, listNames } from './errors.js';

function determinantSign(ac, sigma) {
  const c = ac.c;
  ac.startReal(sigma);
  for (const p of c.parts) { ac.part = p; p.def.stampAC(ac, p.params); }
  const A = ac.A.map((row, r) => {
    const out = new Float64Array(c.size);
    for (let j = 0; j < c.size; j++) out[j] = row[2 * j];
    if (r < c.nodeCount) out[r] += sigma * 1e-12 * (1 + 0.01 * r);
    return out;
  });
  const f = factorReal(A);
  if (!f.rows) return 0;
  let sign = 1;
  f.rows.forEach((row, i) => { if (row[i] < 0) sign = -sign; });
  const order = [...f.order];
  for (let i = 0; i < order.length; i++) while (order[i] !== i) { const j = order[i]; [order[i], order[j]] = [order[j], order[i]]; sign = -sign; }
  return sign;
}

export function checkRests(s) {
  const active = s.c.parts.filter((p) => p.def.active);
  if (!active.length) return;
  const ac = new ACStamper(s.c, s);
  let last = 0;
  for (let e = 13; e >= -4; e -= 0.25) {
    const now = determinantSign(ac, 10 ** e);
    if (now && last && now !== last) {
      const ids = active.map((p) => p.id);
      throw new SolveError('unstable', `There is a DC balance point, but the circuit wouldn't stay there: with the feedback around ${listNames(ids)}, any tiny disturbance grows. It would flip to one side or oscillate. Use Time mode to see what it does.`, ids);
    }
    if (now) last = now;
  }

  for (const p of active) {
    const other = p.def.otherLimit?.(p.memory);
    if (!other) continue;
    const x = s.x, keep = s.c.parts.map((q) => q.memory);
    for (const q of s.c.parts) q.memory = { ...q.memory };
    p.memory = { ...other };
    let twin = false;
    try { solvePoint(s); twin = p.memory.at === other.at; } catch (err) { if (err.name !== 'SolveError') throw err; }
    s.x = x; s.c.parts.forEach((q, k) => { q.memory = keep[k]; });
    if (twin) throw new SolveError('two-states', `${p.id} has positive feedback and could be resting at either of its output limits. Which one depends on what happened before, so DC has no single answer. Use Time mode.`, [p.id]);
  }
}

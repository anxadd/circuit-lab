// Real-world parts: every part is a little off its label, and every meter reads
// a little off, the way they do in a lab. Off unless asked for, and the bench
// says so while it's on. The errors come from a seed kept with the bench, so a
// given part stays the same part.
import { digitsOf } from './digits.js';
import { bands } from './parts/resistor.js';

// A steady random number from -1 to 1 for one part, more often near the middle
export function luck(seed, id, what = '') {
  let h = 2166136261 ^ seed; for (const c of `${id}/${what}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  return next() + next() - 1;
}
// What a part of this type can be off by: [setting, fraction]
export function tolerance(q) {
  const p = q.params;
  return { resistor: ['r', bands(p.r).length > 4 ? 0.01 : 0.05], pot: ['r', 0.1], ceramic: ['c', 0.1], electrolytic: ['c', 0.2], inductor: ['l', 0.1], battery: ['v', 0.03], supply: ['v', 0.005] }[q.type] || null;
}
export const METER = { panel: 0.01, multimeter: 0.005 };
export function actual(q, seed) { const t = tolerance(q); return t ? q.params[t[0]] * (1 + t[1] * luck(seed, q.id, t[0])) : null; }
// The bench as it really is, for the solver
export function realBench(doc) {
  if (!doc.real) return doc;
  return { ...doc, items: doc.items.map((q) => { const t = q.params && tolerance(q); return t ? { ...q, params: { ...q.params, [t[0]]: actual(q, doc.real) } } : q; }) };
}
// What the meters show: a scale error, plus up to one step of the last digit.
// The circuit itself isn't touched.
export function throughMeters(doc, results) {
  if (!doc.real) return results; const out = { ...results };
  for (const q of doc.items) { const r = METER[q.type] && out[q.id]; if (!r) continue; const g = 1 + METER[q.type] * luck(doc.real, q.id, `${q.params.kind || q.params.mode}`); const o = q.params.mode === 'ohm' ? 0 : (q.type === 'panel' ? 0.01 : 0.001) * luck(doc.real, q.id, 'zero'); out[q.id] = { ...r, v: r.v * g + (r.v ? o : 0), i: r.i * g + (r.i ? o / 1000 : 0) }; }
  return out;
}
// The number a panel meter's display ends up showing, in volts or milliamps
export const written = (x, what) => (what === 'i' ? Number((x * 1000).toFixed(digitsOf(x * 1000))) / 1000 : Number(x.toFixed(digitsOf(x))));
export const newSeed = () => 1 + Math.floor(Math.random() * 1e9);

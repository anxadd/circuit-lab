// Questions about what touches what on a bench, in words a person would use.
// Shared by the guided labs and by Find my mistake.
import * as M from './model.js';
import { holes } from './board.js';

export function nets(doc, parts, library, state = {}) {
  const raw = M.toNetlist(doc, parts, library, state).raw, on = new Map(), add = (n, x) => on.set(n, [...(on.get(n) || []), x]);
  for (const q of doc.items) { const def = parts[q.type]; if (q.type === 'board') continue; const at = q.tips || (def.bendy || def.pins ? M.legs(doc, q, parts) : []); at.forEach((p, k) => add(raw(`${q.id}:${k}`), { id: q.id, k, at: p })); }
  return { of: (id, k) => raw(`${id}:${k}`), at: (p) => raw(p), on: (n) => on.get(n) || [], all: on };
}
export const place = (doc, q, k, parts) => (q.tips || M.legs(doc, q, parts))[k];
// "row 14, a to e", "the + rail", or null when it isn't in a board
export function spot(p) { if (!M.isHole(p)) return null; const n = p.split('/')[1]; if (/^[+-]/.test(n)) return `the ${n[1] === 't' ? 'top' : 'bottom'} ${n[0] === '+' ? '+' : '−'} rail`; const r = n.at(-1); return `row ${parseInt(n, 10)}, ${r <= 'e' ? 'a to e' : 'f to j'}`; }
export const column = (p) => (M.isHole(p) && /\/\d/.test(p) ? { n: parseInt(p.split('/')[1], 10), side: p.at(-1) <= 'e' ? 'lo' : 'hi', b: p.split('/')[0] } : null);
export function end(q, k, parts, doc) { // what to call one end of a part
  const def = parts[q.type]; if (def.leads) return `${q.id}’s ${def.leads.length > 2 ? def.leads[k].name : k ? 'black lead' : 'red lead'}`; if (def.ends) return `${q.id}’s ${def.ends[k]} leg`; if (def.post) return `${q.id} ${def.pins(q.params)[k].name}`; if (def.pins) return `${q.id} ${def.pins(q.params)[k].name}`;
  const a = M.where(doc, q.legs[0], parts), b = M.where(doc, q.legs[1], parts), first = Math.abs(a[0] - b[0]) > 0.4 ? a[0] < b[0] : a[2] < b[2]; return `${q.id}’s ${Math.abs(a[0] - b[0]) > 0.4 ? (first === !k ? 'left' : 'right') : first === !k ? 'back' : 'front'} leg`;
}
export const stripHoles = (doc, p) => { const i = M.isHole(p) && M.holeInfo(doc, p); return i ? holes(i.b.size).filter((h) => h.strip === i.h.strip).map((h) => `${i.b.id}/${h.name}`) : []; };

// Working on several things at once: moving, copying and deleting a selection,
// and laying jumper wires flat. Ids can be parts, boards or wires.
import * as M from './model.js';
import { nearestHole, onBoard } from './board.js';

const copy = (d) => structuredClone(d);
// The hole a shifted point lands in. A plugged-in leg has to find a hole again.
function shifted(from, to, p, dx, dz, moved, parts) {
  if (M.isPin(p) || (M.isHole(p) && moved.has(p.split('/')[0]))) return p;
  const [x, , z] = M.where(from, p, parts), was = M.isHole(p); for (const b of M.boards(to)) { const h = nearestHole(b, x + dx, z + dz, 0.3); if (h) return `${b.id}/${h.name}`; if (onBoard(b, x + dx, z + dz)) return null; } return was ? null : [p[0] + dx, p[1] + dz];
}
function clash(d, parts) { // two legs in one hole, or things inside each other
  const seen = new Map(), put = (p, id) => { if (!M.isHole(p)) return null; if (seen.has(p)) return `${seen.get(p)} is already in one of those holes.`; seen.set(p, id); return null; };
  for (const q of d.items) { for (const p of q.type === 'board' ? [] : M.legs(d, q, parts)) { const e = put(p, q.id); if (e) return e; } for (const p of q.tips || []) { const e = put(p, q.id); if (e) return e; } const hit = M.bump(d, parts, q); if (hit) return `${q.id} and ${hit.id} would be in the same place.`; }
  for (const w of d.wires) for (const p of [w.a, w.b]) { const e = put(p, w.id); if (e) return e; }
  return null;
}
const plugged = (d, q, parts) => !!parts[q.type].plugs && M.legs(d, q, parts).every(M.isHole);

export function moveGroup(d, parts, ids, dx, dz) {
  const n = copy(d), set = new Set(ids), moved = new Set(d.items.filter((q) => q.type === 'board' && set.has(q.id)).map((q) => q.id)), rides = (q) => parts[q.type]?.plugs && d.items.some((b) => moved.has(b.id) && onBoard(b, q.x, q.z)), no = { error: 'It doesn’t all fit there.' };
  for (const q of n.items) if (moved.has(q.id)) { q.x += dx; q.z += dz; }
  for (const q of n.items) {
    if (q.type === 'board') continue; const was = M.find(d, q.id); if (!set.has(q.id) && !rides(was)) continue;
    if (q.legs) { q.legs = was.legs.map((p) => shifted(d, n, p, dx, dz, moved, parts)); if (q.legs.includes(null)) return no; continue; }
    q.x += dx; q.z += dz; if (q.tips) q.tips = was.tips.map((p) => (!Array.isArray(p) ? p : [p[0] + dx, p[1] + dz])); if (plugged(d, was, parts) !== plugged(n, q, parts) || (parts[q.type].plugs && M.boardAt(n, q.x, q.z) && !plugged(n, q, parts))) return no;
  }
  for (const w of n.wires) if (set.has(w.id)) { const was = d.wires.find((v) => v.id === w.id); w.a = shifted(d, n, was.a, dx, dz, moved, parts); w.b = shifted(d, n, was.b, dx, dz, moved, parts); if (w.a === null || w.b === null) return no; }
  const why = clash(n, parts); return why ? { error: why } : { doc: n };
}
export function copyGroup(d, parts, ids, dx, dz) {
  const n = copy(d), set = new Set(ids), name = new Map(), items = d.items.filter((q) => set.has(q.id)), boards = new Set(items.filter((q) => q.type === 'board').map((q) => q.id)), no = { error: 'There’s no room for a copy.' };
  const mine = (p) => (M.isPin(p) ? (name.has(p.split(':')[0]) ? `${name.get(p.split(':')[0])}:${p.split(':')[1]}` : null) : M.isHole(p) && boards.has(p.split('/')[0]) ? `${name.get(p.split('/')[0])}/${p.split('/')[1]}` : shifted(d, n, p, dx, dz, new Set(), parts));
  for (const q of [...items].sort((a, b) => (b.type === 'board') - (a.type === 'board'))) {
    const c = copy(q); c.id = M.nextId(n, parts[q.type].prefix); name.set(q.id, c.id); delete c.broken;
    if (q.legs) { c.legs = q.legs.map(mine); if (c.legs.includes(null)) return no; } else { c.x += dx; c.z += dz; if (q.tips) c.tips = q.tips.map((p) => (Array.isArray(p) ? [p[0] + dx, p[1] + dz] : mine(p))); if (c.tips?.includes(null)) return no; if (q.type !== 'board' && plugged(d, q, parts) && !plugged(n, c, parts)) return no; }
    n.items.push(c);
  }
  for (const w of d.wires) if (set.has(w.id)) { const a = mine(w.a), b = mine(w.b); if (a === null || b === null) continue; const id = M.nextId(n, 'W'); name.set(w.id, id); n.wires.push({ ...copy(w), id, a, b }); }
  const why = clash(n, parts); return why ? no : { doc: n, ids: [...name.values()] };
}
// A copy in the nearest place it fits, looking right, left, then up and down
export function copyNearby(d, parts, ids) {
  const tries = []; for (let x = 1; x <= 90; x++) tries.push([x, 0], [-x, 0]); for (const z of [22, -22, 30, -30, 44]) for (let x = 0; x <= 60; x += 2) tries.push([x, z], [-x, z]);
  for (const [x, z] of tries) { const r = copyGroup(d, parts, ids, x, z); if (r.doc) return r; } return { error: 'There’s no room for a copy. Add another breadboard first.' };
}
export const removeGroup = (d, parts, ids) => ids.reduce((n, id) => (M.find(n, id) || n.wires.some((w) => w.id === id) ? M.remove(n, id, parts) : n), d);

// ---- flat jumpers ----
// Corners of a flat wire on the board surface, as [x, z] points
export function flatPath(a, b, bend = [0, 0]) {
  if (Math.abs(a[0] - b[0]) < 0.5) { const x = (a[0] + b[0]) / 2 + bend[0]; return Math.abs(x - a[0]) < 0.05 ? [[a[0], a[2]], [b[0], b[2]]] : [[a[0], a[2]], [x, a[2]], [x, b[2]], [b[0], b[2]]]; }
  const z = (a[2] + b[2]) / 2 + bend[1]; return Math.abs(a[2] - b[2]) < 0.05 && Math.abs(z - a[2]) < 0.05 ? [[a[0], a[2]], [b[0], b[2]]] : [[a[0], a[2]], [a[0], z], [b[0], z], [b[0], b[2]]];
}
export const canLie = (d, w) => M.isHole(w.a) && M.isHole(w.b) && w.a.split('/')[0] === w.b.split('/')[0];
// Lays every board jumper flat and picks a lane for each so they don't pile up
export function tidy(d, parts, only = null) {
  const n = copy(d), runs = [], hits = (r, s) => (r.v === s.v && Math.abs(r.at - s.at) < 0.45 && Math.min(r.to, s.to) - Math.max(r.from, s.from) > 0.1), seg = (p) => p.slice(1).map((q, k) => { const o = p[k], v = Math.abs(o[0] - q[0]) < 0.01; return { v, at: v ? o[0] : o[1], from: Math.min(o[v ? 1 : 0], q[v ? 1 : 0]), to: Math.max(o[v ? 1 : 0], q[v ? 1 : 0]) }; });
  const bodies = n.items.filter((q) => q.legs?.every(M.isHole)).map((q) => q.legs.map((p) => M.where(n, p, parts))).map(([a, b]) => ({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[2], b[2]) - 0.5, z1: Math.max(a[2], b[2]) + 0.5 }));
  const list = n.wires.filter((w) => canLie(n, w) && (!only || only.includes(w.id))).map((w) => ({ w, a: M.where(n, w.a, parts), b: M.where(n, w.b, parts) })).sort((p, q) => Math.hypot(p.a[0] - p.b[0], p.a[2] - p.b[2]) - Math.hypot(q.a[0] - q.b[0], q.a[2] - q.b[2]));
  for (const { w, a, b } of list) {
    const mid = (a[2] + b[2]) / 2, brd = M.find(n, w.a.split('/')[0]); let best = null; const same = Math.abs(a[0] - b[0]) < 0.5, lanes = same ? [0, 0.5, -0.5].map((x) => [x, 0]) : [...[-6.9, -6.4, -0.9, -0.45, 0, 0.45, 0.9, 6.4, 6.9].map((z) => [0, brd.z + z - mid]), [0, 0], [0, a[2] - mid], [0, b[2] - mid]];
    for (const bend of lanes) { const s = seg(flatPath(a, b, bend)); let cost = s.reduce((t, r) => t + r.to - r.from, 0) + s.length * 0.4; for (const r of s) { for (const o of runs) if (hits(r, o)) cost += r.v ? 14 : 30; for (const q of bodies) if (r.v ? r.at > q.x0 + 0.3 && r.at < q.x1 - 0.3 && r.from < q.z1 && r.to > q.z0 : r.at > q.z0 && r.at < q.z1 && r.from < q.x1 && r.to > q.x0) cost += 5; } if (!best || cost < best.cost - 1e-6) best = { cost, bend, s }; }
    w.flat = true; if (best.bend[0] || best.bend[1]) w.bend = best.bend.map((v) => Math.round(v * 100) / 100); else delete w.bend; runs.push(...best.s);
  }
  return n;
}

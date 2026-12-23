// Finds a path for a wire (A* on the grid). It never runs through a pin, a
// corner or along another wire, since any of those would join them by accident.
// Crossing another wire at right angles is allowed and does not connect.
import { key, walk, tidy, pinsOf, boxOf } from './geometry.js';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export function route(doc, library, from, to) {
  if (from[0] === to[0] && from[1] === to[1]) return null;
  const pins = new Set(), body = new Set(), corner = new Set(), used = new Map();
  let x0 = Math.min(from[0], to[0]), y0 = Math.min(from[1], to[1]), x1 = Math.max(from[0], to[0]), y1 = Math.max(from[1], to[1]);
  const grow = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const p of doc.parts) {
    const def = library[p.type];
    for (const [x, y] of pinsOf(p, def)) { pins.add(key(x, y)); grow(x, y); }
    const [a, b, c, d] = boxOf(p, def);
    for (let x = Math.ceil(a); x <= c; x++) for (let y = Math.ceil(b); y <= d; y++) body.add(key(x, y));
  }
  for (const w of doc.wires) {
    for (const p of w) { corner.add(key(...p)); grow(...p); }
    const cells = walk(w);
    for (let k = 0; k < cells.length; k++) {
      const n = cells[k + 1] || cells[k - 1];
      used.set(key(...cells[k]), n[0] === cells[k][0] ? 'v' : 'h');
    }
  }
  x0 -= 4; y0 -= 4; x1 += 4; y1 += 4;
  const goal = key(...to), W = x1 - x0 + 1;
  const id = (x, y, d) => ((y - y0) * W + (x - x0)) * 4 + d;
  const guess = (x, y) => Math.abs(x - to[0]) + Math.abs(y - to[1]);
  const best = new Map(), back = new Map(), heap = [];
  const push = (n) => {
    heap.push(n);
    for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[i].f <= heap[c].f) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; }
    }
    return top;
  };
  push({ x: from[0], y: from[1], d: -1, g: 0, f: guess(...from) });
  while (heap.length) {
    const n = pop();
    if (n.x === to[0] && n.y === to[1]) {
      const pts = [[n.x, n.y]];
      for (let b = back.get(id(n.x, n.y, n.d)); b; b = b.d < 0 ? null : back.get(id(b.x, b.y, b.d))) pts.push([b.x, b.y]);
      return tidy(pts.reverse());
    }
    if (n.d >= 0 && n.g > best.get(id(n.x, n.y, n.d))) continue;
    for (let d = 0; d < 4; d++) {
      if (n.d >= 0 && (d + 2) % 4 === n.d) continue;
      const here = key(n.x, n.y), lane = d % 2 ? 'v' : 'h';
      // Leaving a cell that another wire crosses: only straight across.
      if (n.d >= 0 && used.has(here) && (d !== n.d || used.get(here) === lane)) continue;
      const x = n.x + DIRS[d][0], y = n.y + DIRS[d][1], k = key(x, y);
      if (x < x0 || y < y0 || x > x1 || y > y1) continue;
      const wasOnWire = used.get(here) === lane || corner.has(here), nowOnWire = used.get(k) === lane || corner.has(k);
      if (wasOnWire && nowOnWire && doc.wires.some((w) => runsAlong(w, [n.x, n.y], [x, y]))) continue;
      if (k !== goal && (pins.has(k) || corner.has(k) || used.get(k) === lane)) continue;
      let g = n.g + 1 + (n.d >= 0 && d !== n.d ? 1.5 : 0) + (used.has(k) ? 1 : 0) + (k !== goal && body.has(k) ? 12 : 0);
      if (g < (best.get(id(x, y, d)) ?? Infinity)) {
        best.set(id(x, y, d), g); back.set(id(x, y, d), { x: n.x, y: n.y, d: n.d });
        push({ x, y, d, g, f: g + guess(x, y) });
      }
    }
  }
  return null;
}

function runsAlong(w, a, b) {
  for (let k = 1; k < w.length; k++) {
    const [p, q] = [w[k - 1], w[k]];
    const on = (c) => c[0] >= Math.min(p[0], q[0]) && c[0] <= Math.max(p[0], q[0]) && c[1] >= Math.min(p[1], q[1]) && c[1] <= Math.max(p[1], q[1]);
    if (on(a) && on(b)) return true;
  }
  return false;
}

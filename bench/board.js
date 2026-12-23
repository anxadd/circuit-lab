// The breadboard. One unit is one hole spacing, 2.54 mm. x runs along the
// numbered columns, z from row j at the back to row a at the front.
//
// Inside a real board, the five holes a-e of a column are one metal strip, and
// so are f-j. The gap down the middle separates them. Each long rail is one
// strip. Hole names: "BB1/12c" or "BB1/+t7" (top + rail, seventh hole).
export const TOP = 3.3; // height of the holes above the table
export const SIZES = { half: { cols: 30, rail: 25, name: 'Breadboard, 400 holes' }, full: { cols: 63, rail: 50, name: 'Breadboard, 830 holes' } };
const ROWS = 'abcdefghij', ROW_Z = [5.5, 4.5, 3.5, 2.5, 1.5, -1.5, -2.5, -3.5, -4.5, -5.5];
export const RAILS = [['+t', -9], ['-t', -8], ['+b', 8], ['-b', 9]];
export const rowZ = (r) => ROW_Z[ROWS.indexOf(r)];
export const footprint = (size) => [SIZES[size].cols + 3, 21.5];

// Rail holes come in fives with a gap, centred along the board
function railX(size, k) { const { rail } = SIZES[size], n = rail + rail / 5 - 1; return k + Math.floor(k / 5) - (n - 1) / 2 + ((SIZES[size].cols + n) % 2 ? 0.5 : 0); }
const colX = (size, c) => c - (SIZES[size].cols + 1) / 2;

const cache = {};
export function holes(size) { // [{name, x, z, strip}] in the board's own frame
  if (cache[size]) return cache[size];
  const out = [];
  for (let c = 1; c <= SIZES[size].cols; c++) for (const r of ROWS) out.push({ name: `${c}${r}`, x: colX(size, c), z: rowZ(r), strip: `${c}${r <= 'e' ? 'lo' : 'hi'}` });
  for (const [r, z] of RAILS) for (let k = 0; k < SIZES[size].rail; k++) out.push({ name: `${r}${k + 1}`, x: railX(size, k), z, strip: r });
  const byName = new Map(out.map((h) => [h.name, h])), grid = new Map(out.map((h) => [`${Math.round(h.x * 2)},${Math.round(h.z * 2)}`, h]));
  return (cache[size] = Object.assign(out, { byName, grid }));
}
export const spin = (x, z, rot) => { for (let k = 0; k < (rot & 3); k++) [x, z] = [-z, x]; return [x + 0, z + 0]; };
export const toWorld = (b, x, z) => { const [a, c] = spin(x, z, b.rot || 0); return [b.x + a, b.z + c]; };
export const toLocal = (b, x, z) => spin(x - b.x, z - b.z, 4 - (b.rot || 0));
export function onBoard(b, x, z, margin = 0) { const [lx, lz] = toLocal(b, x, z), [w, d] = footprint(b.size); return Math.abs(lx) <= w / 2 + margin && Math.abs(lz) <= d / 2 + margin; }
// Nearest hole to a spot on the board, or null when nothing is close
export function nearestHole(b, x, z, reach = 0.75) {
  const [lx, lz] = toLocal(b, x, z); let best = null, d = reach;
  for (const h of holes(b.size)) { const e = Math.hypot(h.x - lx, h.z - lz); if (e < d) { d = e; best = h; } }
  return best;
}

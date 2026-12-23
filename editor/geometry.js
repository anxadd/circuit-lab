// Grid geometry. One grid unit is 20 px on the sheet at 100% zoom.
export const UNIT = 20;
export const key = (x, y) => `${x},${y}`;

export function turn(x, y, rot) {
  for (let k = 0; k < (rot & 3); k++) [x, y] = [-y, x];
  return [x === 0 ? 0 : x, y === 0 ? 0 : y];
}
// A part's pins, box and picture may depend on its settings.
export const pinDefs = (def, params) => (typeof def.pins === 'function' ? def.pins(params || {}) : def.pins);
export const boxDef = (def, params) => (typeof def.box === 'function' ? def.box(params || {}) : def.box);
export const pinsOf = (part, def) => pinDefs(def, part.params).map((p) => {
  const [x, y] = turn(p.x, p.y, part.rot);
  return [part.x + x, part.y + y];
});
export function boxOf(part, def) {
  const [a, b, c, d] = boxDef(def, part.params), p = turn(a, b, part.rot), q = turn(c, d, part.rot);
  return [part.x + Math.min(p[0], q[0]), part.y + Math.min(p[1], q[1]), part.x + Math.max(p[0], q[0]), part.y + Math.max(p[1], q[1])];
}
// Drops repeated points and points in the middle of a straight run.
export function tidy(pts) {
  const out = [];
  for (const p of pts) {
    if (out.length && out[out.length - 1][0] === p[0] && out[out.length - 1][1] === p[1]) continue;
    while (out.length > 1) {
      const [a, b] = out.slice(-2);
      const flat = (a[0] === b[0] && b[0] === p[0]) || (a[1] === b[1] && b[1] === p[1]);
      if (!flat) break;
      out.pop();
    }
    out.push([p[0], p[1]]);
  }
  return out;
}
// Every grid point a wire passes through, in order.
export function walk(pts) {
  const out = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
    let [x, y] = pts[k - 1];
    const [X, Y] = pts[k], dx = Math.sign(X - x), dy = Math.sign(Y - y);
    while (x !== X || y !== Y) { x += dx; y += dy; out.push([x, y]); }
  }
  return out;
}

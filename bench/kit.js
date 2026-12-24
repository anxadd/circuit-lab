// Shapes and materials the bench parts are built from.
import * as T from '../vendor/three.js';

const mats = new Map();
export function mat(name, make) { if (!mats.has(name)) mats.set(name, make()); return mats.get(name); }
export const plastic = (colour, rough = 0.45, more = {}) => mat(`p${colour}${rough}${JSON.stringify(more)}`, () => { const { clearcoat, transmission, ...rest } = more; return new T.MeshStandardMaterial({ color: colour, roughness: clearcoat ? 0.12 : rough, metalness: 0, ...rest }); });
export const metal = (colour = '#C9CED6', rough = 0.28) => mat(`m${colour}${rough}`, () => new T.MeshStandardMaterial({ color: colour, roughness: rough, metalness: 1 }));
export const tin = () => metal('#C4C8CE', 0.3);

export function mesh(geo, material, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; }
const geos = new Map();
const geo = (k, make) => { if (!geos.has(k)) { const g = make(); g.userData.shared = true; geos.set(k, g); } return geos.get(k); };
export const box = (w, h, d, r, material, x, y, z) => mesh(geo(`b${w},${h},${d},${r}`, () => (r ? new T.RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d))), material, x, y, z);
export const cyl = (r1, r2, h, material, x, y, z, seg = 28) => mesh(geo(`c${r1},${r2},${h},${seg}`, () => new T.CylinderGeometry(r1, r2, h, seg)), material, x, y, z);
export const ball = (r, material, x, y, z) => mesh(geo(`s${r}`, () => new T.SphereGeometry(r, 24, 16)), material, x, y, z);
export const lathe = (key, pts, material, x, y, z) => mesh(geo(`l${key}`, () => new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), 32)), material, x, y, z);

// A bent wire through points, as a tube
export function tube(points, r, material, seg = 0) {
  const path = new T.CurvePath(); const v = points.map((p) => new T.Vector3(...p));
  for (let k = 1; k < v.length; k++) path.add(new T.LineCurve3(v[k - 1], v[k]));
  const curve = seg ? new T.CatmullRomCurve3(v, false, 'catmullrom', 0.5) : path;
  return mesh(new T.TubeGeometry(curve, seg || (v.length - 1) * 6, r, 8), material);
}
// Legs from two feet up to a body lying along the line between them.
//   returns { group, mid, along, len } so the part can add its body
export function axial(feet, height, bodyLen) {
  const g = new T.Group(), a = new T.Vector3(...feet[0]), b = new T.Vector3(...feet[1]), base = Math.max(a.y, b.y), y = base + height;
  const d = new T.Vector3(b.x - a.x, 0, b.z - a.z), len = Math.max(0.01, d.length()); d.divideScalar(len);
  const mid = new T.Vector3((a.x + b.x) / 2, y, (a.z + b.z) / 2), half = Math.min(bodyLen, Math.max(0.6, len - 0.5)) / 2, bend = 0.35;
  for (const [f, s] of [[a, -1], [b, 1]]) {
    const inner = mid.clone().addScaledVector(d, s * half * 0.96), up = f.clone(); up.y = y - bend; const over = f.clone().addScaledVector(d, -s * bend); over.y = y;
    const foot = f.clone(); foot.y -= f.y > 1 ? 1.2 : 0;
    const pts = len > 1.6 ? [foot, up, over, inner] : [foot, f, inner];
    g.add(tube(pts.map((p) => p.toArray()), 0.11, tin()));
  }
  const body = new T.Group(); body.position.copy(mid); body.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), d); g.add(body);
  return { group: g, body, len };
}
// Legs from two feet up to a body standing over the middle (LEDs, capacitors)
export function standing(feet, height, spread) {
  const g = new T.Group(), a = new T.Vector3(...feet[0]), b = new T.Vector3(...feet[1]), y = Math.max(a.y, b.y) + height, mid = new T.Vector3((a.x + b.x) / 2, y, (a.z + b.z) / 2);
  const d = new T.Vector3(b.x - a.x, 0, b.z - a.z); if (d.length() < 0.01) d.set(1, 0, 0); d.normalize();
  for (const [f, s] of [[a, -1], [b, 1]]) { const top = mid.clone().addScaledVector(d, (s * spread) / 2), foot = f.clone(), low = top.clone(); foot.y -= f.y > 1 ? 1.2 : 0; low.y -= Math.min(0.7, height * 0.5); g.add(tube([foot, f, low, top].map((p) => p.toArray()), 0.1, tin())); }
  const body = new T.Group(); body.position.copy(mid); body.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), d); g.add(body);
  return { group: g, body };
}

// Text and pictures on surfaces
export function paint(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
export const WIDE = '"Lab Wide", "Lab Text", sans-serif';
export const FONT = '"Lab Text", "Chakra Petch", sans-serif';
export function decal(w, d, pxW, draw, opts = {}) { // flat picture, facing up
  const pxH = Math.round((pxW * d) / w), m = new T.MeshStandardMaterial({ map: paint(pxW, pxH, draw), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, ...opts });
  const q = new T.Mesh(new T.PlaneGeometry(w, d), m); q.rotation.x = -Math.PI / 2; q.receiveShadow = true; return q;
}
// A glowing screen that can be redrawn. draw(g, w, h) is given each time.
export function screen(w, h, pxW, bg = '#04110C') {
  const pxH = Math.round((pxW * h) / w), tex = paint(pxW, pxH, (g) => { g.fillStyle = bg; g.fillRect(0, 0, pxW, pxH); });
  const q = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); let last = '';
  q.userData.draw = (key, fn) => { if (key === last) return false; last = key; const g = tex.image.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.shadowBlur = 0; g.globalAlpha = 1; g.fillStyle = bg; g.fillRect(0, 0, pxW, pxH); fn(g, pxW, pxH); tex.needsUpdate = true; return true; };
  return q;
}
// Seven-segment digits, for meters and supplies
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', L: 'def', O: 'abcdef', E: 'adefg', r: 'eg', F: 'aefg', ' ': '' };
export function digits(g, text, x, y, h, colour, ghost = 0.09) {
  const w = h * 0.52, t = h * 0.105, step = w + h * 0.2, chars = [...text];
  g.lineCap = 'butt'; g.lineWidth = t; g.shadowColor = colour;
  const seg = { a: [0.1, 0, 0.9, 0], b: [1, 0.06, 1, 0.46], c: [1, 0.54, 1, 0.94], d: [0.1, 1, 0.9, 1], e: [0, 0.54, 0, 0.94], f: [0, 0.06, 0, 0.46], g: [0.1, 0.5, 0.9, 0.5] };
  for (const ch of chars) {
    if (ch === '.') { g.globalAlpha = 1; g.shadowBlur = h * 0.12; g.fillStyle = colour; g.fillRect(x - h * 0.06, y + h - t * 1.1, t * 1.6, t * 1.6); x += h * 0.2; continue; }
    for (const [k, [x1, y1, x2, y2]] of Object.entries(seg)) { const on = (SEG[ch] ?? '').includes(k); g.globalAlpha = on ? 1 : ghost; g.shadowBlur = on ? h * 0.12 : 0; g.strokeStyle = colour; g.beginPath(); g.moveTo(x + x1 * w + (h - y1 * h) * 0.06, y + y1 * h); g.lineTo(x + x2 * w + (h - y2 * h) * 0.06, y + y2 * h); g.stroke(); }
    x += step;
  }
  g.globalAlpha = 1; g.shadowBlur = 0; return x;
}
let halo;
export function glow(colour, size) { // soft light around something lit
  halo ||= paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.25, 'rgba(255,255,255,.32)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const s = new T.Sprite(new T.SpriteMaterial({ map: halo, color: colour, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 })); s.scale.setScalar(size); s.raycast = () => {}; return s;
}
// A turned aluminium knob with a grip, or a dark one. The line shows where it points.
export function knob(r, h, colour = '#23272F') {
  const g = new T.Group(), n = 28, sh = new T.Shape(); for (let k = 0; k <= n * 4; k++) { const a = (k / (n * 4)) * Math.PI * 2, q = r * (k % 4 < 2 ? 1 : 0.94); k ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(q, 0); }
  const grip = new T.ExtrudeGeometry(sh, { depth: h * 0.8, bevelEnabled: false }); grip.rotateX(-Math.PI / 2);
  g.add(cyl(r * 1.16, r * 1.2, h * 0.16, plastic('#111213', 0.6), 0, h * 0.08, 0, 40), mesh(grip, plastic(colour, 0.55), 0, h * 0.16, 0), cyl(r * 0.8, r * 0.9, h * 0.12, metal('#B9B6AF', 0.32), 0, h * 1.0, 0, 40), box(r * 0.16, 0.1, r * 0.66, 0, plastic('#FF9F1C', 0.5), 0, h * 1.07, -r * 0.42)); return g;
}
// The case every bench instrument shares: warm grey shell with vents, dark
// front panel, rubber feet. z = d / 2 is the front.
export function cabinet(w, h, d) {
  const g = new T.Group(), shell = plastic('#D3D3CF', 0.6), y = h / 2 + 0.8;
  g.add(box(w, h, d, 1.1, shell, 0, y, 0), box(w - 1.1, h - 1.1, 0.5, 0.35, plastic('#8D8A83', 0.45), 0, y, d / 2), box(w - 1.7, h - 1.7, 0.5, 0.3, plastic('#1E1F21', 0.72), 0, y, d / 2 + 0.12));
  const slot = new T.InstancedMesh(new T.BoxGeometry(0.1, h * 0.42, 0.34), plastic('#4B4944', 0.9), 20), m = new T.Matrix4(); for (let k = 0; k < 20; k++) slot.setMatrixAt(k, m.makeTranslation(k < 10 ? -w / 2 : w / 2, y, -d * 0.3 + (k % 10) * 0.95)); slot.raycast = () => {}; g.add(slot);
  const top = new T.InstancedMesh(new T.BoxGeometry(w * 0.4, 0.08, 0.34), plastic('#4B4944', 0.9), 7); for (let k = 0; k < 7; k++) top.setMatrixAt(k, m.makeTranslation(0, h + 0.8, -d * 0.3 + k * 0.95)); top.raycast = () => {}; g.add(top);
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(cyl(1, 1.15, 0.9, plastic('#17181A', 0.95), x * (w / 2 - 2.4), 0.45, z * (d / 2 - 2.4)));
  return g;
}
// Labels printed on a front panel. list: [text, x, y] in the panel's own units.
export function legend(w, h, z, list, size = 1.05, colour = '#E9E6DF') { const u = 40, d = decal(w, h, w * u, (c) => { c.fillStyle = colour; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [t, x, y, s] of list) { c.font = `500 ${(s || size) * u}px ${FONT}`; c.fillText(t, (x + w / 2) * u, (h - y) * u); } }); d.material.emissive = new T.Color('#fff'); d.material.emissiveMap = d.material.map; d.material.emissiveIntensity = 0.55; d.rotation.x = 0; d.position.set(0, h / 2, z); d.raycast = () => {}; return d; }
export function free(o) { o.traverse((m) => { if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); if (m.material?.map && !m.isSprite && !m.userData.shade) { m.material.map.dispose(); m.material.dispose(); } }); }
export { T };

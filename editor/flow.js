// Makes the solved currents visible: dots travel along the wires in the
// direction of conventional current. Nothing here is guessed. The solver gives
// the current at every pin; inside a net that splits, each piece of wire is
// treated as having resistance in proportion to its length, which settles how
// the current shares between branches.
import { key, pinsOf, UNIT as U } from './geometry.js';
import { factorReal, substitute } from '../engine/matrix.js';

// Prepares a drawing once. Returns currents(parts) -> amps in each wire, from
// its first point to its last. parts[id].pinI is the current into each pin.
export function wireFlow(doc, library) {
  const index = new Map(), at = (p) => { const k = key(...p); if (!index.has(k)) index.set(k, index.size); return index.get(k); };
  const wires = doc.wires.map((w) => { let len = 0; for (let k = 1; k < w.length; k++) len += Math.abs(w[k][0] - w[k - 1][0]) + Math.abs(w[k][1] - w[k - 1][1]); return { a: at(w[0]), b: at(w[w.length - 1]), g: 1 / len }; });
  const pins = doc.parts.map((p) => ({ id: p.id, ground: !!library[p.type].isGround, at: pinsOf(p, library[p.type]).map(at) }));
  const n = index.size;
  if (!n) return () => [];
  const up = Array.from({ length: n }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const w of wires) up[find(w.a)] = find(w.b);
  // Each net needs one point to measure from. Current may leave at a ground.
  const fixed = new Set(), settled = new Set();
  for (const p of pins) if (p.ground) { fixed.add(p.at[0]); settled.add(find(p.at[0])); }
  for (let i = 0; i < n; i++) if (!settled.has(find(i))) { settled.add(find(i)); fixed.add(i); }
  const A = Array.from({ length: n }, () => new Float64Array(n));
  for (const w of wires) if (w.a !== w.b) { A[w.a][w.a] += w.g; A[w.b][w.b] += w.g; A[w.a][w.b] -= w.g; A[w.b][w.a] -= w.g; }
  for (const i of fixed) { A[i].fill(0); A[i][i] = 1; }
  const lu = factorReal(A);
  if (!lu.rows) return () => wires.map(() => 0);
  return (parts) => {
    const b = new Float64Array(n);
    for (const p of pins) { const r = parts[p.id]; if (r) p.at.forEach((i, k) => { b[i] -= r.pinI[k] || 0; }); }
    for (const i of fixed) b[i] = 0;
    const x = substitute(lu, b);
    return wires.map((w) => (x[w.a] - x[w.b]) * w.g);
  };
}

const GAP = 24, FASTEST = 95; // px between dots, px per second at the top current

export class Flow {
  constructor(canvas, app) {
    this.canvas = canvas; this.app = app; this.paths = []; this.on = false;
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    document.addEventListener('visibilitychange', () => this.wake());
  }
  // scale: the current that counts as full speed
  show(doc, library, parts, scale) {
    if (this.doc !== doc) {
      this.doc = doc; this.solve = wireFlow(doc, library); this.moved = new Map();
      this.lines = doc.wires.map((w) => w.map((p) => [p[0] * U, p[1] * U]));
      this.through = doc.parts.filter((p) => !library[p.type].isGround && pinsOf(p, library[p.type]).length === 2).map((p) => ({ id: p.id, pts: pinsOf(p, library[p.type]).map((q) => [q[0] * U, q[1] * U]) }));
      this.motors = doc.parts.filter((p) => library[p.type].rpm).map((p) => ({ id: p.id, x: p.x * U, y: p.y * U, def: library[p.type], turn: 0 }));
    }
    this.scale = scale; this.parts = parts;
    const amps = this.solve(parts);
    this.paths = [...this.lines.map((pts, k) => ({ id: `w${k}`, pts, i: amps[k] })), ...this.through.map((t) => ({ id: t.id, pts: t.pts, i: parts[t.id]?.pinI[0] || 0, inside: true }))];
    this.wake();
  }
  hide() { this.paths = []; this.doc = null; this.parts = null; this.clear(); }
  clear() { const c = this.canvas, g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); }
  wake() { if (!this.on && this.parts && !document.hidden && !this.still.matches) { this.on = true; this.last = performance.now(); requestAnimationFrame((t) => this.tick(t)); } }
  speed(i) { const r = Math.abs(i) / this.scale; return r < 1e-4 || !Number.isFinite(r) ? 0 : Math.sign(i) * (10 + (FASTEST - 10) * Math.sqrt(Math.min(1, r))); }

  tick(now) {
    if (!this.parts || document.hidden) { this.on = false; return; }
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)); this.last = now;
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight, s = Math.min(2, devicePixelRatio || 1), v = this.app.view, g = c.getContext('2d');
    if (c.width !== Math.round(w * s) || c.height !== Math.round(h * s)) { c.width = Math.round(w * s); c.height = Math.round(h * s); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    g.setTransform(s * v.k, 0, 0, s * v.k, -v.x * v.k * s, -v.y * v.k * s);
    const dot = this.sprite();
    for (const p of this.paths) {
      const sp = this.speed(p.i);
      if (!sp) continue;
      const off = ((this.moved.get(p.id) || 0) + sp * dt) % GAP; this.moved.set(p.id, off);
      g.globalAlpha = p.inside ? 0.55 : 1;
      let start = ((off % GAP) + GAP) % GAP;
      for (let k = 1; k < p.pts.length; k++) {
        const [a, b] = [p.pts[k - 1], p.pts[k]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        let d = start;
        for (; d < len; d += GAP) g.drawImage(dot, a[0] + ((b[0] - a[0]) * d) / len - 9, a[1] + ((b[1] - a[1]) * d) / len - 9, 18, 18);
        start = d - len;
      }
    }
    g.globalAlpha = 1;
    for (const m of this.motors) {
      const r = this.parts[m.id]; if (!r) continue;
      const rpm = m.def.rpm(r); // drawn slower than life so the eye can follow
      m.turn += Math.sign(rpm) * Math.min(3, Math.abs(rpm) / 700) * 2 * Math.PI * dt;
      g.strokeStyle = this.app.blueprint ? '#FFC247' : '#0F6B4C'; g.lineWidth = 3; g.lineCap = 'round';
      if (Math.abs(rpm) > 1) for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(m.x, m.y, 23, m.turn + k * 2.094, m.turn + k * 2.094 + 1.1); g.stroke(); }
    }
    requestAnimationFrame((t) => this.tick(t));
  }
  sprite() {
    const blue = this.app.blueprint;
    if (this.made?.blue === blue) return this.made.c;
    const c = document.createElement('canvas'); c.width = c.height = 54; const g = c.getContext('2d');
    if (blue) { const r = g.createRadialGradient(27, 27, 0, 27, 27, 27); r.addColorStop(0, '#FFFFFF'); r.addColorStop(0.2, '#FFE08A'); r.addColorStop(0.42, 'rgba(255,176,46,.5)'); r.addColorStop(1, 'rgba(255,150,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 54, 54); }
    else { g.fillStyle = '#FDFEFD'; g.beginPath(); g.arc(27, 27, 12, 0, 7); g.fill(); g.fillStyle = '#C4401C'; g.beginPath(); g.arc(27, 27, 8.5, 0, 7); g.fill(); }
    this.made = { blue, c }; return c;
  }
}

// Wire colour by voltage: one hue above ground, another below, plain at 0 V.
const mix = (a, b, t) => `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * t)).join(',')})`;
export function voltageColour(v, top, blueprint) {
  const t = top > 0 ? Math.min(1, Math.abs(v) / top) ** 0.7 : 0;
  const [zero, plus, minus] = blueprint ? [[111, 151, 212], [255, 122, 92], [64, 224, 190]] : [[74, 92, 134], [190, 52, 28], [14, 128, 104]];
  return mix(zero, v < 0 ? minus : plus, t);
}

// The place the bench stands in: a round concrete room lit through slots, a
// free-standing console, and the gauges built into it. The room goes all the way
// round, so there is nothing to see behind. The gauges show the real solved
// values of whatever is selected.
import { T, box, cyl, plastic, metal, paint, FONT, WIDE } from './kit.js';

export const ROOM = { radius: 285, top: 230, floor: -64 }; // how far the camera may go
const BAYS = 8, WALL = 330, HIGH = 330, rnd = ((n) => () => ((n = (n * 16807) % 2147483647) / 2147483647))(4242);
const BONE = '#C9C7BF', INK = '#1A1A19', HOT = '#FF5A1F';

// Works out a full-scale value for a needle: 1, 2 or 5 times a power of ten
export function fullScale(x, now = 0) {
  const a = Math.abs(x); if (now && a <= now && a >= now * 0.16) return now; if (now && a < 1e-9) return now; if (a < 1e-9) return 1;
  const p = 10 ** Math.floor(Math.log10(a * 1.15)), m = (a * 1.15) / p; return Number((p * (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10)).toPrecision(1));
}
// Volts, amps and watts for one part. Chips are measured at their supply pins,
// and parts made of several lights add up.
export function powerOf(q, def, R, volts) {
  const r = R[q.id], pins = def.pins?.(q.params) || [{ name: '' }, { name: '' }], sum = (x) => x.pinV.reduce((s, v, k) => s + (v || 0) * (x.pinI[k] || 0), 0);
  if (r && pins.length > 5) { const a = pins.findIndex((p) => /VCC|VDD|V\+/i.test(p.name)), b = pins.findIndex((p) => /GND|VSS|V−/i.test(p.name)); if (a >= 0 && b >= 0 && r.pinV.length === pins.length) return { v: r.pinV[a] - r.pinV[b], i: r.pinI[a], w: sum(r) }; }
  if (r) { const a = volts(0), b = volts(1), v = pins.length === 2 && a != null && b != null ? a - b : r.v || 0; return { v, i: r.i || 0, w: pins.length === 2 ? v * (r.i || 0) : sum(r) }; }
  if (q.type === 'battery' || (q.type === 'supply' && q.params.on === '1')) return { v: q.params.v, i: 0, w: 0 }; // on, with nothing connected
  const bits = Object.keys(R).filter((k) => k.startsWith(`${q.id}.`)).map((k) => R[k]); return { v: Math.max(0, ...bits.map((x) => Math.abs(x.v || 0))), i: bits.reduce((s, x) => s + Math.abs(x.i || 0), 0), w: bits.reduce((s, x) => s + Math.abs((x.v || 0) * (x.i || 0)), 0) };
}
const PRE = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']];
// Four rolling digits, where the point goes, and the unit. 0.01312 A is 1312, 1, mA.
export function rolled(x, unit) {
  const a = Math.abs(x); if (!(a >= 5e-10)) return { digits: '0000', point: 0, unit }; let [k, pre] = PRE.find(([p]) => a >= p * 0.99995) || PRE.at(-1);
  const m = a / k, whole = m >= 99.995 ? 3 : m >= 9.9995 ? 2 : 1; return { digits: String(Math.min(9999, Math.round(m * 10 ** (4 - whole)))).padStart(4, '0'), point: whole - 1, unit: pre + unit };
}

function concrete() { // one bay of wall: cast panels, tie holes, and light washing out of the slot
  return paint(1024, 1024, (g, w, h) => {
    g.fillStyle = '#76746F'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 420; k++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 130, q = g.createRadialGradient(x, y, 0, x, y, r), c = rnd() < 0.5 ? '30,26,22' : '176,166,150'; q.addColorStop(0, `rgba(${c},${0.03 + rnd() * 0.05})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let k = 0; k < 26; k++) { const x = rnd() * w, l = 120 + rnd() * 500, y = rnd() * 500; const q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(20,16,12,.13)'); q.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = q; g.fillRect(x, y, 3 + rnd() * 22, l); }
    for (let k = 0; k < 15000; k++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.09)' : 'rgba(255,244,226,.05)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
    for (const x of [0, 256, 512, 768]) { g.fillStyle = 'rgba(12,10,8,.55)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,240,216,.10)'; g.fillRect(x + 3, 0, 2, h); } for (const y of [210, 470, 730]) { g.fillStyle = 'rgba(12,10,8,.5)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,240,216,.09)'; g.fillRect(0, y + 3, w, 2); }
    for (const x of [60, 200, 316, 700, 828, 968]) for (const y of [50, 260, 420, 520, 680, 790]) { g.fillStyle = 'rgba(10,8,6,.6)'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,240,216,.12)'; g.beginPath(); g.arc(x, y + 1, 6, 0.3, 2.8); g.stroke(); }
    // Night first: darken it all, then let the slot light it back up
    g.globalCompositeOperation = 'multiply'; const wash = g.createLinearGradient(0, 0, w, 0); for (const [s, c] of [[0, '#4B4B4A'], [0.2, '#575452'], [0.36, '#8E7D70'], [0.485, '#FFC79A'], [0.515, '#FFC79A'], [0.64, '#8E7D70'], [0.8, '#575452'], [1, '#4B4B4A']]) wash.addColorStop(s, c); g.fillStyle = wash; g.fillRect(0, 0, w, h);
    const v = g.createLinearGradient(0, 0, 0, h); for (const [s, c] of [[0, '#4A4642'], [0.22, '#BDB7B0'], [0.45, '#FFFFFF'], [0.72, '#D6D0C9'], [1, '#6B645D']]) v.addColorStop(s, c); g.fillStyle = v; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#0D0A08'; g.fillRect(w / 2 - 17, 150, 34, 640); g.shadowColor = '#FF8A3C'; g.shadowBlur = 46; g.fillStyle = '#FFE2BC'; g.fillRect(w / 2 - 9, 162, 18, 616); g.shadowBlur = 0;
  });
}
const drumStrip = () => paint(96, 1280, (g, w, h) => { const c = h / 10; g.fillStyle = '#DDD8CA'; g.fillRect(0, 0, w, h); g.fillStyle = '#161615'; g.font = `80px ${WIDE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let d = 0; d < 10; d++) { g.save(); g.translate(w / 2, (d + 0.53) * c); g.scale(0.92, 1.05); g.fillText(String(d), 0, 0); g.restore(); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, d * c, w, 3); g.fillStyle = '#161615'; } });
const soft = (tex) => { tex.wrapT = T.RepeatWrapping; return tex; };
const plate = (w, h, r, depth, m, bevel = 0) => { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const q = new T.Mesh(new T.ExtrudeGeometry(s, { depth, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 }), m); q.rotation.x = -Math.PI / 2; q.receiveShadow = true; return q; };

export class Room {
  constructor(scene) {
    this.scene = scene; this.all = new T.Group(); scene.add(this.all); this.t = 9; this.on = true; this.bays = []; this.lamp = 1; this.value = { v: 0, i: 0, w: 0 }; this.pickQ = 'v'; this.size = '';
    const map = concrete(), num = paint(4096, 208, (g, w, h) => { g.font = `188px ${WIDE}`; g.textBaseline = 'middle'; g.fillStyle = 'rgba(14,11,9,.62)'; for (let k = 0; k < BAYS; k++) g.fillText(String(k + 1), (k * w) / BAYS + 330, h / 2 + 8); }); num.wrapS = T.RepeatWrapping; num.repeat.x = -1;
    map.wrapS = T.RepeatWrapping; map.repeat.x = -1; const turn = (Math.PI * 2) / BAYS;
    for (let k = 0; k < BAYS; k++) { const m = new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false }), q = new T.Mesh(new T.CylinderGeometry(WALL, WALL, HIGH, 12, 1, true, Math.PI - turn / 2 + k * turn, turn), m); q.position.y = ROOM.floor + HIGH / 2; this.all.add(q); this.bays.push({ m, k: 1 }); }
    const stencil = new T.Mesh(new T.CylinderGeometry(WALL - 1, WALL - 1, 105, 96, 1, true, Math.PI - turn / 2, Math.PI * 2), new T.MeshBasicMaterial({ map: num, side: T.BackSide, transparent: true, fog: false })); stencil.position.y = 46; this.all.add(stencil);
    this.floor = new T.MeshBasicMaterial({ fog: false, map: paint(1024, 1024, (g, w) => { g.fillStyle = '#1D1C1B'; g.fillRect(0, 0, w, w); for (let k = 0; k < 14000; k++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.14)' : 'rgba(255,236,210,.035)'; g.fillRect(rnd() * w, rnd() * w, 2, 2); } const c = w / 2; for (let k = 0; k < BAYS; k++) { const a = Math.PI / 2 + k * turn, q = g.createRadialGradient(c + Math.cos(a) * c, c + Math.sin(a) * c, 0, c + Math.cos(a) * c, c + Math.sin(a) * c, 270); q.addColorStop(0, 'rgba(255,170,115,.13)'); q.addColorStop(1, 'rgba(255,146,72,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } const p = g.createRadialGradient(c, c, 90, c, c, 330); p.addColorStop(0, 'rgba(0,0,0,.85)'); p.addColorStop(0.35, 'rgba(150,146,140,.20)'); p.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = p; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2; for (const r of [150, 260, 370, 470]) { g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); } for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12; g.beginPath(); g.moveTo(c + Math.cos(a) * 150, c + Math.sin(a) * 150); g.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c); g.stroke(); } }) });
    const fl = new T.Mesh(new T.CircleGeometry(WALL, 64), this.floor); fl.rotation.x = -Math.PI / 2; fl.position.y = ROOM.floor; const roof = new T.Mesh(new T.CircleGeometry(WALL, 48), new T.MeshBasicMaterial({ color: '#0B0908', fog: false })); roof.rotation.x = Math.PI / 2; roof.position.y = ROOM.floor + HIGH; this.all.add(fl, roof);
    // The lamp over the console: a lit ring on three rods
    this.halo = new T.Group(); this.tubeM = new T.MeshBasicMaterial({ color: '#FFF1DC', toneMapped: false, fog: false, transparent: true }); this.shellM = new T.MeshBasicMaterial({ color: '#15120F', fog: false, transparent: true }); const ring = new T.Mesh(new T.TorusGeometry(56, 1.1, 10, 96), this.tubeM), shell = new T.Mesh(new T.TorusGeometry(56, 2.4, 10, 96), this.shellM); for (const q of [ring, shell]) q.rotation.x = Math.PI / 2; shell.position.y = 2.6; this.halo.add(ring, shell); for (let k = 0; k < 3; k++) { const a = (k * Math.PI * 2) / 3 + 0.5, r = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 130, 6), this.shellM); r.position.set(Math.cos(a) * 56, 68, Math.sin(a) * 56); this.halo.add(r); } this.halo.position.y = 132; this.all.add(this.halo);
    this.gauges(); this.table(0, 0);
  }

  table(x, z) { // grows if something sits further out than the usual size
    const W = Math.max(166, Math.ceil((2 * x + 30) / 24) * 24), D = Math.max(112, Math.ceil((2 * z + 40) / 20) * 20), key = `${W},${D}`; if (key === this.size) return false; this.size = key; this.W = W; this.D = D;
    if (this.desk) { this.desk.removeFromParent(); this.desk.traverse((o) => { o.geometry?.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }); } const g = (this.desk = new T.Group()); this.all.add(g);
    const w = W - 9, d = D - 27, map = paint(2048, Math.round((2048 * d) / w), (c, pw, ph) => {
      c.fillStyle = '#3B3C39'; c.fillRect(0, 0, pw, ph); const u = pw / w; for (let k = 0; k < 16000; k++) { c.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.09)' : 'rgba(255,250,236,.03)'; c.fillRect(rnd() * pw, rnd() * ph, 2, 2); }
      const X = (a) => (a + w / 2) * u, Y = (b) => (b + d / 2) * u, nx = Math.floor((w / 2 - 6) / 10), ny = Math.floor((d / 2 - 6) / 10);
      c.fillStyle = 'rgba(232,226,212,.055)'; for (let a = -nx * 2; a <= nx * 2; a++) c.fillRect(X(a * 5) - 1, Y(-ny * 10), 2, ny * 20 * u); for (let b = -ny * 2; b <= ny * 2; b++) c.fillRect(X(-nx * 10), Y(b * 5) - 1, nx * 20 * u, 2);
      c.fillStyle = 'rgba(236,230,216,.42)'; for (let a = -nx; a <= nx; a++) for (let b = -ny; b <= ny; b++) { c.fillRect(X(a * 10) - 0.75 * u, Y(b * 10) - 1.2, 1.5 * u, 2.4); c.fillRect(X(a * 10) - 1.2, Y(b * 10) - 0.75 * u, 2.4, 1.5 * u); }
      c.strokeStyle = 'rgba(236,230,216,.34)'; c.lineWidth = 2.5; c.strokeRect(2.4 * u, 2.4 * u, pw - 4.8 * u, ph - 4.8 * u); c.fillStyle = HOT; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = a < 0 ? 2.4 * u : pw - 2.4 * u, py = b < 0 ? 2.4 * u : ph - 2.4 * u; c.fillRect(Math.min(px, px - a * 5 * u), py - 3, 5 * u, 6); c.fillRect(px - 3, Math.min(py, py - b * 5 * u), 6, 5 * u); }
      c.fillStyle = 'rgba(236,230,216,.62)'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `500 ${1.5 * u}px ${FONT}`; for (let a = -nx; a <= nx; a++) c.fillText(String((a + nx) * 10), X(a * 10), ph - 4.1 * u); for (let b = -ny; b <= ny; b++) c.fillText('ABCDEFGHIJKLMNOP'[b + ny] || '', 4.2 * u, Y(b * 10));
      c.textAlign = 'right'; c.font = `${2.5 * u}px ${WIDE}`; c.fillStyle = 'rgba(236,230,216,.8)'; c.fillText('Circuit Lab', pw - 6 * u, ph - 7.6 * u);
    });
    const shell = new T.MeshStandardMaterial({ color: BONE, roughness: 0.6 }), dark = new T.MeshStandardMaterial({ color: '#1D1C1A', roughness: 0.7 }), top = plate(W - 2, D - 2, 9, 5, shell, 1); top.position.set(0, -7.3, -5); top.castShadow = true;
    const band = plate(W + 0.5, D + 0.5, 9.8, 0.7, new T.MeshStandardMaterial({ color: HOT, roughness: 0.5, emissive: HOT, emissiveIntensity: 0.28 })); band.position.set(0, -5.4, -5);
    const mg = plate(w, d, 5, 0.42, new T.MeshStandardMaterial({ map, roughness: 0.66 })), uv = mg.geometry.attributes.uv, ps = mg.geometry.attributes.position; for (let k = 0; k < uv.count; k++) uv.setXY(k, ps.getX(k) / w + 0.5, ps.getY(k) / d + 0.5); mg.position.set(0, -0.44, 2.5);
    const under = plate(W - 22, D - 22, 6, 7, dark); under.position.set(0, -14.4, -5); const foot = new T.Mesh(new T.CylinderGeometry(24, 34, 50, 4, 1), dark); foot.rotation.y = Math.PI / 4; foot.scale.set(1.5, 1, 0.9); foot.position.set(0, -39, -5);
    g.add(top, band, mg, under, foot); this.bridge.position.set(0, this.bridge.position.y, -D / 2 + 2.2); this.posts?.forEach((p) => { p.position.z = this.bridge.position.z - 1; }); return true;
  }

  gauges() { // the instrument bridge at the back of the console
    const b = (this.bridge = new T.Group()), face = (this.face = new T.Group()); this.all.add(b); const shell = plastic(BONE, 0.62), dark = plastic('#141413', 0.55); b.add(box(100, 13, 9, 1.4, shell, 0, 7.1, -1)); face.position.set(0, 7.1, 3.54); b.add(face, box(96.5, 10.4, 0.3, 0.12, dark, 0, 7.1, 3.46));
    const vents = new T.InstancedMesh(new T.BoxGeometry(0.7, 7, 0.4), dark, 30), m4 = new T.Matrix4(); for (let k = 0; k < 30; k++) vents.setMatrixAt(k, m4.makeTranslation(-32 + k * 2.2, 7, -5.45)); vents.raycast = () => {}; b.add(vents);
    // Name plate
    this.nameTex = paint(640, 192, () => {}); const nm = new T.Mesh(new T.PlaneGeometry(27, 8.1), new T.MeshBasicMaterial({ map: this.nameTex, toneMapped: false })); nm.position.set(-33.2, 0, 0.16); face.add(nm);
    // Rolling digits
    const strip = soft(drumStrip()), shade = paint(8, 64, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); for (const [s, a] of [[0, 0.96], [0.14, 0.62], [0.36, 0.06], [0.5, 0], [0.64, 0.08], [0.86, 0.62], [1, 0.97]]) q.addColorStop(s, `rgba(6,6,5,${a})`); g.fillStyle = q; g.fillRect(0, 0, w, h); }); this.drums = [];
    for (let k = 0; k < 4; k++) { const t = strip.clone(); t.needsUpdate = true; t.repeat.set(1, 0.15); const mat = new T.MeshBasicMaterial({ map: t, toneMapped: false }), q = new T.Mesh(new T.PlaneGeometry(4.1, 6.9), mat); q.position.set(-15.2 + k * 5.1, 0, 0.17); face.add(q); const dot = new T.Mesh(new T.CircleGeometry(0.36, 16), new T.MeshBasicMaterial({ color: '#33160A', toneMapped: false })); dot.position.set(-15.2 + k * 5.1 + 2.55, -2.4, 0.26); face.add(dot); this.drums.push({ t, mat, dot, at: 0, to: 0 }); }
    const cover = new T.Mesh(new T.PlaneGeometry(19.8, 6.9), new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })); cover.position.set(-7.55, 0, 0.24); face.add(cover);
    this.unitTex = paint(192, 192, () => {}); const un = new T.Mesh(new T.PlaneGeometry(5.4, 5.4), new T.MeshBasicMaterial({ map: this.unitTex, toneMapped: false })); un.position.set(6.9, 0, 0.17); face.add(un);
    // Needles
    this.dials = [['v', 'V', 16.9], ['i', 'A', 29.3], ['w', 'W', 41.7]].map(([key, unit, x]) => { const tex = paint(512, 384, () => {}), mat = new T.MeshBasicMaterial({ map: tex, toneMapped: false }), q = new T.Mesh(new T.PlaneGeometry(11.6, 8.7), mat), pin = new T.Group(), arm = new T.Mesh(new T.PlaneGeometry(0.16, 6), new T.MeshBasicMaterial({ color: '#D23A12' })), hub = new T.Mesh(new T.CircleGeometry(0.75, 24), new T.MeshBasicMaterial({ color: '#1A1A19' })); q.position.set(x, 0, 0.17); q.userData.gauge = key; arm.position.y = 3; pin.position.set(x, -3.1, 0.22); hub.position.z = 0.03; pin.add(arm, hub); pin.rotation.z = 0.86; face.add(q, pin); return { key, unit, tex, mat, q, pin, at: 0, speed: 0, full: 0 }; });
    for (const o of [b]) o.traverse((m) => { if (m.isMesh && m.material.isMeshBasicMaterial) m.castShadow = m.receiveShadow = false; }); this.back = 1; this.say('', ''); this.unit('V'); for (const d of this.dials) this.scale(d, 10);
  }
  repaint(tex, f) { const c = tex.image, g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); f(g, c.width, c.height); tex.needsUpdate = true; }
  say(id, what) { const key = `${id}|${what}`; if (key === this.said) return false; this.said = key; this.repaint(this.nameTex, (g, w, h) => { g.fillStyle = '#171716'; g.fillRect(0, 0, w, h); g.fillStyle = HOT; g.fillRect(26, 40, 8, 112); g.textBaseline = 'middle'; g.fillStyle = '#EDEAE1'; g.font = `62px ${WIDE}`; g.fillText(id, 56, 68, w - 80); g.fillStyle = '#A9A59A'; g.font = `500 40px ${FONT}`; g.fillText(what, 56, 134, w - 80); }); return true; }
  unit(u) { if (u === this.u) return; this.u = u; this.repaint(this.unitTex, (g, w, h) => { g.fillStyle = '#171716'; g.fillRect(0, 0, w, h); g.fillStyle = '#FF7A3C'; g.font = `${u.length > 1 ? 74 : 96}px ${WIDE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(u, w / 2, h / 2 + 8); }); }
  scale(d, full) { // redraws a dial for a new range
    if (d.full === full && d.lit === (d.key === this.pickQ)) return; d.full = full; d.lit = d.key === this.pickQ; const [k, pre] = PRE.find(([p]) => full >= p * 0.999) || PRE.at(-1);
    this.repaint(d.tex, (g, w, h) => { const q = g.createRadialGradient(w / 2, h * 0.9, 40, w / 2, h * 0.75, w * 0.7); q.addColorStop(0, '#F3E9D2'); q.addColorStop(1, '#D8CDB4'); g.fillStyle = q; g.fillRect(0, 0, w, h); const cx = w / 2, cy = h * 0.856, R = 262, A = (f) => -Math.PI / 2 + (f - 0.5) * 1.72; g.strokeStyle = g.fillStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, R, A(0), A(1)); g.stroke(); g.strokeStyle = HOT; g.lineWidth = 14; g.beginPath(); g.arc(cx, cy, R + 9, A(0.9), A(1)); g.stroke(); g.strokeStyle = INK;
      const step = String(full / k).startsWith('5') ? 5 : String(full / k).startsWith('2') ? 4 : 5; for (let n = 0; n <= step * 5; n++) { const a = A(n / (step * 5)), big = n % 5 === 0, r = R - (big ? 34 : 18); g.lineWidth = big ? 5 : 3; g.beginPath(); g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke(); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 33px ${FONT}`; for (let n = 0; n <= step; n++) { const a = A(n / step); g.fillText(String(Number(((full / k) * (n / step)).toPrecision(3))), cx + Math.cos(a) * (R - 58), cy + Math.sin(a) * (R - 58)); } g.font = `46px ${WIDE}`; g.fillText(pre + d.unit, cx, cy - 92); g.fillStyle = d.lit ? HOT : 'rgba(26,26,25,.18)'; g.beginPath(); g.arc(30, h - 30, 11, 0, 7); g.fill(); });
  }
  // What the gauges are pointed at: { id, what, v, i }
  // Rises on two posts when something tall would hide it
  lift(to) { this.liftTo = to; if (!this.posts) { this.posts = [-1, 1].map((s) => { const p = box(3.2, 1, 3.2, 0, plastic('#1D1C1A', 0.7), s * 36, 0, -1); p.visible = false; this.bridge.parent.add(p); return p; }); } }
  rise(dt) { const b = this.bridge, y = b.position.y, to = this.liftTo || 0; if (Math.abs(y - to) < 0.01) { if (y !== to) b.position.y = to; else return false; } else b.position.y += (to - y) * Math.min(1, dt * 5); this.posts?.forEach((p) => { p.visible = b.position.y > 0.05; p.scale.y = Math.max(0.01, b.position.y + 1); p.position.y = p.scale.y / 2; p.position.z = b.position.z - 1; }); return true; }
  read(r, dt) {
    let moved = this.say(r.id, r.what); const ease = 1 - Math.exp(-dt / 0.15), sq = { v: (r.v || 0) ** 2, i: (r.i || 0) ** 2, w: r.w || 0 }; // true RMS, so AC reads sensibly too
    if (this.fresh !== r.id) { this.fresh = r.id; this.mean = sq; } else for (const k in sq) this.mean[k] = Math.abs(sq[k] - this.mean[k]) < 1e-9 * Math.abs(sq[k]) || (!sq[k] && Math.abs(this.mean[k]) < 1e-7) ? sq[k] : this.mean[k] + (sq[k] - this.mean[k]) * ease; this.value = { v: Math.sqrt(this.mean.v), i: Math.sqrt(this.mean.i), w: Math.abs(this.mean.w) };
    for (const d of this.dials) { const x = Math.abs(this.value[d.key]), full = fullScale(x, d.full); if (full !== d.full || d.lit !== (d.key === this.pickQ)) { this.scale(d, full); moved = true; } const to = Math.min(1.03, x / full), h = Math.min(dt, 0.03); for (let n = 0; n < Math.ceil(dt / 0.03) && n < 5; n++) { d.speed += ((to - d.at) * 190 - d.speed * 19) * h; d.at += d.speed * h; } if (Math.abs(to - d.at) < 4e-4 && Math.abs(d.speed) < 4e-3) { d.at = to; d.speed = 0; } const z = (0.5 - d.at) * 1.72; if (Math.abs(z - d.pin.rotation.z) > 6e-4) { d.pin.rotation.z = z; moved = true; } }
    if ((this.hold = (this.hold || 0) - dt) <= 0) { this.hold = 0.22; const q = this.dials.find((d) => d.key === this.pickQ), k = rolled(this.value[this.pickQ], q.unit); this.unit(k.unit); this.drums.forEach((d, n) => { d.to = Number(k.digits[n]); d.dot.material.color.set(n === k.point ? '#FF6A2A' : '#2A1710'); }); }
    for (const d of this.drums) { let go = d.to - d.at; go -= Math.round(go / 10) * 10; if (Math.abs(go) < 0.004) { if (d.at !== d.to) { d.at = d.to; moved = true; } } else { d.at = (d.at + go * Math.min(1, dt * 11) + 10) % 10; moved = true; } d.t.offset.y = 1 - (d.at + 0.5) / 10 - 0.075; } return moved;
  }

  // Lights: they strike one after another, and go out the same way
  power(on, slowly) { if (on === this.on && !slowly) return; this.on = on; this.t = 0; if (slowly) { this.lamp = 0; for (const b of this.bays) b.k = 0; } }
  tick(dt) {
    if (this.t > 3) return false; this.t += dt; const strike = (t, at) => { const x = (t - at) / 0.42; if (x <= 0) return 0; if (x >= 1) return 1; return x < 0.12 ? 0.7 : x < 0.3 ? 0.12 : x < 0.42 ? 0.85 : x < 0.52 ? 0.35 : 0.6 + 0.4 * ((x - 0.52) / 0.48); }, order = [0, 1, 7, 2, 6, 3, 5, 4];
    this.bays.forEach((b, k) => { const f = strike(this.t, 0.1 + order.indexOf(k) * 0.1); b.k = this.on ? Math.max(f, this.t > 2 ? 1 : 0) : Math.max(0.06, 1 - f); }); const l = strike(this.t, this.on ? 0.55 : 0.15); this.lamp = this.on ? l : 1 - l; if (this.t > 3) { this.lamp = this.on ? 1 : 0; } this.paintLights(); return true;
  }
  paintLights() { for (const b of this.bays) b.m.color.setScalar(b.k); const mean = this.bays.reduce((s, b) => s + b.k, 0) / BAYS; this.floor.color.setScalar(0.12 + 0.88 * mean); this.tubeM.color.set('#FFF1DC').multiplyScalar(0.05 + 2.8 * this.lamp); const g = 0.62 + 0.3 * this.lamp; for (const d of this.dials) d.mat.color.setScalar(g); }
  see(cam) { // the lamp must never block the view down
    const y = cam.position.y, a = Math.max(0, Math.min(1, (124 - y) / 22)); if (a === this.seen) return; this.seen = a; this.halo.visible = a > 0.01; this.tubeM.opacity = this.shellM.opacity = a;
  }
  keepIn(cam, target) { // inside the walls, above the table, and never through the gauges
    const p = cam.position, r = Math.hypot(p.x, p.z); if (r > ROOM.radius) { p.x *= ROOM.radius / r; p.z *= ROOM.radius / r; } p.y = Math.min(ROOM.top, p.y); target.x = Math.max(-this.W / 2, Math.min(this.W / 2, target.x)); target.z = Math.max(-this.D / 2, Math.min(this.D / 2, target.z)); target.y = Math.max(0, Math.min(40, target.y));
    const low = Math.abs(p.x) < this.W / 2 + 6 && Math.abs(p.z + 5) < this.D / 2 + 6 ? 3 : -30, z = this.bridge.position.z; p.y = Math.max(low, p.y); if (Math.abs(p.x) < 56 && Math.abs(p.z - z) < 11) p.y = Math.max(18 + this.bridge.position.y, p.y);
  }
}

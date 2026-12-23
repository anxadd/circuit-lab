// The 3D view: table, boards, parts, wires, light and camera. It draws a bench
// and says what is under the pointer. It never changes the bench itself.
import { T, box, cyl, tube, mesh, plastic, metal, tin, mat, paint, decal, glow, free, FONT, knob } from './kit.js';
import { OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from '../vendor/three.js';
import { holes, footprint, SIZES, TOP, RAILS, rowZ } from './board.js';
import * as M from './model.js';
import { flatPath, canLie } from './group.js';

const UP = new T.Vector3(0, 1, 0), V = (a) => new T.Vector3(...a);
// Size of a thing itself, without its soft shadow or glow
export function bounds(g) { const b = new T.Box3(), e = new T.Box3(); g.updateWorldMatrix(true, true); g.traverse((o) => { if (!o.geometry || o.isSprite || o.userData.shade) return; if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); e.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); e.copy(o.geometry.boundingBox); } b.union(e.applyMatrix4(o.matrixWorld)); }); return b; }
const POST_WAY = { supply: [0, 0, 1], motor: [-1, 0, 0] };
export const voltColour = (v, top) => { if (v == null) return new T.Color('#3A465E'); const k = Math.max(-1, Math.min(1, v / (top || 1))); return new T.Color('#4F6FA8').lerp(new T.Color(k >= 0 ? '#FF5A36' : '#36B8FF'), Math.abs(k) ** 0.7); };

export class Stage {
  constructor(canvas, parts, { still = false } = {}) {
    this.parts = parts; this.canvas = canvas; this.views = new Map(); this.dirty = true; this.show = { current: false, xray: false }; this.fx = []; this.clock = 0;
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: still }));
    r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
    const s = (this.scene = new T.Scene()); s.background = new T.Color('#0A0908'); s.fog = new T.Fog('#0A0908', 130, 330);
    s.environment = this.studio(); s.environmentIntensity = 0.62; this.lamps = [0, 1, 2].map(() => { const l = new T.PointLight('#fff', 0, 46, 1.6); s.add(l); return l; });
    const cam = (this.cam = new T.PerspectiveCamera(32, 1, 1, 900)); cam.position.set(6, 62, 82);
    const c = (this.orbit = new OrbitControls(cam, canvas)); c.target.set(0, 2, -2); c.enableDamping = true; c.dampingFactor = 0.12; c.maxPolarAngle = 1.5; c.minDistance = 9; c.maxDistance = 430; c.zoomToCursor = true; c.addEventListener('change', () => { c.target.y = Math.max(0, c.target.y); this.dirty = true; });
    // One warm lamp overhead makes the pool of light; a cool rim comes from behind
    const lamp = (this.sun = new T.SpotLight('#FFF7EC', 3.5, 0, 0.62, 0.85, 0)); lamp.position.set(-30, 118, 46); lamp.target.position.set(-2, 0, -4); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); Object.assign(lamp.shadow.camera, { near: 40, far: 240 }); lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.08; lamp.shadow.radius = 5;
    const rim = new T.DirectionalLight('#C9D6EE', 0.3); rim.position.set(50, 38, -80); s.add(lamp, lamp.target, rim); this.room = [[lamp, 3.5, 0.2], [rim, 0.3, 0.26]]; this.lit = 1;
    this.table(); this.wires = new T.Group(); this.items = new T.Group(); this.over = new T.Group(); s.add(this.items, this.wires, this.over);
    const g = new T.RingGeometry(0.36, 0.56, 24); g.rotateX(-Math.PI / 2); this.ring = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: '#FFB02E', toneMapped: false, transparent: true, depthTest: false }), 64); this.ring.count = 0; this.ring.renderOrder = 9; this.ring.frustumCulled = false; this.over.add(this.ring);
    this.dots = new T.InstancedMesh(new T.SphereGeometry(0.3, 10, 8), new T.MeshBasicMaterial({ color: '#FFE27A', toneMapped: false }), 1200); this.dots.count = 0; this.dots.frustumCulled = false; this.over.add(this.dots);
    this.handles = [0, 1, 2].map((_, k) => { const h = new T.Mesh(new T.SphereGeometry(k === 2 ? 0.46 : 0.62, 20, 14), new T.MeshBasicMaterial({ color: k === 2 ? '#FFFFFF' : '#FFB02E', transparent: true, opacity: 0.85, depthTest: false, toneMapped: false })); h.visible = false; h.renderOrder = 10; this.over.add(h); return h; });
    this.composer = new EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); this.composer.addPass(new RenderPass(s, cam)); this.bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.5, 0.55, 1.15); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    this.fine = true; this.ratio = Math.min(Math.max(1, devicePixelRatio || 1), 2); this.ray = new T.Raycaster();
  }

  studio() { // what shiny things reflect: a soft lamp, a cool window, a dark room
    const e = new T.Scene(), put = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new T.Color('#1B1917'); put('#FFF4E6', 8.4, 9, 6, -3, 9, 4); put('#C6D2E8', 2.6, 3, 8, 10, 3, -6); put('#FFF4E4', 2.2, 8, 3, 0, 4, 11); put('#2A2723', 1, 40, 40, 0, -8, 0);
    const pm = new T.PMREMGenerator(this.r), t = pm.fromScene(e, 0.03).texture; pm.dispose(); return t;
  }
  table() { // walnut desk, cutting mat, and the parts drawers behind it
    const rnd = ((n) => () => ((n = (n * 16807) % 2147483647) / 2147483647))(77);
    const wood = paint(1024, 1024, (g, w, h) => { for (let p = 0; p < 4; p++) { const y0 = p * 256, l = 17 + rnd() * 5; g.fillStyle = `hsl(${22 + rnd() * 5},27%,${l}%)`; g.fillRect(0, y0, w, 256); g.save(); g.beginPath(); g.rect(0, y0, w, 256); g.clip(); const cx = rnd() * w, cy = y0 + 60 + rnd() * 140; for (let k = 0; k < 150; k++) { const y = y0 - 40 + k * 2.3 + rnd() * 2, bend = 26 * Math.exp(-(((y - cy) / 60) ** 2)); g.strokeStyle = rnd() < 0.5 ? `rgba(12,6,3,${0.06 + rnd() * 0.16})` : `rgba(188,146,110,${0.02 + rnd() * 0.07})`; g.lineWidth = 0.6 + rnd() * 1.8; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(cx - 200, y, cx - 90, y + (y < cy ? -bend : bend), cx, y + (y < cy ? -bend : bend)); g.bezierCurveTo(cx + 90, y + (y < cy ? -bend : bend), cx + 200, y, w, y); g.stroke(); } g.restore(); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, y0, w, 1.6); } }); wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(4, 6);
    const desk = new T.Mesh(new T.PlaneGeometry(520, 300), new T.MeshStandardMaterial({ map: wood, roughness: 0.62, envMapIntensity: 0.55 })); desk.rotation.x = -Math.PI / 2; desk.position.set(0, -0.5, 48); desk.receiveShadow = true;
    const W = 132, D = 84, map = paint(2048, 1303, (g, w, h) => { g.fillStyle = '#1C443B'; g.fillRect(0, 0, w, h); const u = w / W; for (let k = 0; k < 9000; k++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.025)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
      for (let x = 6; x <= W - 6; x += 5) { g.fillStyle = `rgba(214,232,214,${(x - 6) % 10 ? 0.07 : 0.17})`; g.fillRect(x * u, 6 * u, 1.6, h - 12 * u); } for (let y = 6; y <= D - 6; y += 6) { g.fillStyle = `rgba(214,232,214,${(y - 6) % 12 ? 0.07 : 0.17})`; g.fillRect(6 * u, y * u, w - 12 * u, 1.6); }
      g.strokeStyle = 'rgba(222,236,220,.5)'; g.lineWidth = 2.4; g.strokeRect(6 * u, 6 * u, w - 12 * u, h - 12 * u); g.fillStyle = 'rgba(222,236,220,.62)'; for (let k = 0; k <= (W - 12) * 2; k++) { const x = (6 + k / 2) * u, t = k % 20 ? (k % 10 ? 0.7 : 1.2) : 1.8; g.fillRect(x, (6 - t) * u, 1.4, t * u); g.fillRect(x, h - 6 * u, 1.4, t * u); }
      g.font = `500 ${1.5 * u}px ${FONT}`; g.textAlign = 'center'; for (let k = 10; k < W - 12; k += 10) g.fillText(String(k), (6 + k) * u, 3.2 * u); g.textAlign = 'right'; g.font = `600 ${2.6 * u}px ${FONT}`; g.fillText('Circuit Lab', w - 8 * u, h - 8.4 * u); });
    const sh = new T.Shape(), R = 2.4, x = W / 2, z = D / 2; sh.moveTo(-x + R, -z); sh.lineTo(x - R, -z); sh.quadraticCurveTo(x, -z, x, -z + R); sh.lineTo(x, z - R); sh.quadraticCurveTo(x, z, x - R, z); sh.lineTo(-x + R, z); sh.quadraticCurveTo(-x, z, -x, z - R); sh.lineTo(-x, -z + R); sh.quadraticCurveTo(-x, -z, -x + R, -z);
    const mg = new T.ExtrudeGeometry(sh, { depth: 0.45, bevelEnabled: false }), uv = mg.attributes.uv, ps = mg.attributes.position; for (let k = 0; k < uv.count; k++) uv.setXY(k, ps.getX(k) / W + 0.5, ps.getY(k) / D + 0.5); const pad = new T.Mesh(mg, new T.MeshStandardMaterial({ map, roughness: 0.78 })); pad.rotation.x = -Math.PI / 2; pad.position.y = -0.46; pad.receiveShadow = pad.castShadow = true;
    const wall = new T.Mesh(new T.PlaneGeometry(520, 190), new T.MeshStandardMaterial({ color: '#3B3733', roughness: 0.95 })); wall.position.set(0, 90, -98); this.scene.add(desk, pad, wall);
    // Drawers: clear fronts with coloured parts inside
    const cols = 15, rows = 6, n = cols * rows, cell = [11.4, 7.4], cab = new T.Group(), M4 = new T.Matrix4(), hue = ['#C24A34', '#D79A2B', '#3E8E5A', '#3C6FB6', '#A9A49A', '#7D5AA8', '#C97B3A']; cab.position.set(0, 0, -86);
    const inst = (geo, m, f) => { const q = new T.InstancedMesh(geo, m, n); for (let k = 0; k < n; k++) f(q, k, ((k % cols) - (cols - 1) / 2) * (cell[0] + 0.8), 5 + Math.floor(k / cols) * (cell[1] + 0.8)); q.raycast = () => {}; cab.add(q); };
    const frame = new T.Mesh(new T.BoxGeometry(cols * 12.2 + 3, rows * 8.2 + 2.6, 17), new T.MeshStandardMaterial({ color: '#23211F', roughness: 0.8 })); frame.position.set(0, rows * 4.1 + 0.9, -1.2); cab.add(frame);
    inst(new T.BoxGeometry(cell[0], cell[1], 0.6), new T.MeshStandardMaterial({ color: '#8E8A82', roughness: 0.22 }), (q, k, x, y) => { q.setMatrixAt(k, M4.makeTranslation(x, y, 7.6)); q.setColorAt(k, new T.Color('#8E8A82').lerp(new T.Color(hue[Math.floor(rnd() * 7)]), 0.16 + rnd() * 0.26).multiplyScalar(0.42 + rnd() * 0.22)); });
    inst(new T.BoxGeometry(4.6, 1.7, 0.2), new T.MeshStandardMaterial({ color: '#8F897C', roughness: 0.9 }), (q, k, x, y) => q.setMatrixAt(k, M4.makeTranslation(x, y + 1.4, 8))); inst(new T.BoxGeometry(3, 0.7, 1.2), new T.MeshStandardMaterial({ color: '#2A2826', roughness: 0.6 }), (q, k, x, y) => q.setMatrixAt(k, M4.makeTranslation(x, y - 1.6, 8.2)));
    this.scene.add(cab); const spill = new T.PointLight('#FFC691', 1500, 130, 1.7); spill.position.set(44, 62, -58); this.scene.add(spill); this.room.push([spill, 1500, 40]);
    const blob = paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(0.55, 'rgba(0,0,0,.34)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); this.blob = new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  }

  board(q) {
    const g = new T.Group(), [w, d] = footprint(q.size), cols = SIZES[q.size].cols, H = holes(q.size), skin = new T.MeshStandardMaterial({ color: '#DADAD6', roughness: 0.55, transparent: true });
    const body = mesh(new T.RoundedBoxGeometry(w, TOP, d, 2, 0.22), skin, 0, TOP / 2, 0); g.add(body);
    const print = decal(w, d, 2048, (c, W, D) => {
      const u = W / w, X = (x) => (x + w / 2) * u, Y = (z) => (z + d / 2) * u; c.fillStyle = 'rgba(30,34,44,.16)'; c.fillRect(0, Y(-0.55), W, 1.1 * u); c.fillStyle = 'rgba(30,34,44,.12)'; for (const z of [-6.9, 6.9]) c.fillRect(0, Y(z) - 1, W, 3);
      c.fillStyle = '#3F4655'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `500 ${0.72 * u}px ${FONT}`; for (const h of H) if (h.name.endsWith('a') || h.name.endsWith('j')) { const n = parseInt(h.name, 10); if (n === 1 || n % 5 === 0) c.fillText(n, X(h.x), Y(h.z + Math.sign(h.z) * 0.86)); }
      for (const h of H) { const x = X(h.x), y = Y(h.z), a = 0.33 * u; c.fillStyle = 'rgba(60,56,48,.20)'; c.fillRect(x - a, y - a, 2 * a, 2 * a); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x - a, y + a - 2, 2 * a, 2); c.fillStyle = '#3F4655'; }
      for (const r of 'abcdefghij') for (const s of [-1, 1]) c.fillText(r, X(s * (cols / 2 + 0.55)), Y(rowZ(r)));
      for (const [r, z] of RAILS) { const plus = r[0] === '+', zz = z + (z < 0 ? (plus ? -0.75 : 0.75) : plus ? -0.75 : 0.75); c.strokeStyle = plus ? '#D6382C' : '#2A62C9'; c.lineWidth = 0.14 * u; c.beginPath(); c.moveTo(X(-cols / 2 + 0.6), Y(zz)); c.lineTo(X(cols / 2 - 0.6), Y(zz)); c.stroke(); c.fillStyle = c.strokeStyle; c.font = `600 ${1.1 * u}px ${FONT}`; for (const s of [-1, 1]) c.fillText(plus ? '+' : '−', X(s * (cols / 2 + 0.5)), Y(z)); }
    }); print.position.y = TOP + 0.012; g.add(print);
    const pg = new T.PlaneGeometry(0.46, 0.46); pg.rotateX(-Math.PI / 2); const pits = new T.InstancedMesh(pg, mat('pit', () => new T.MeshStandardMaterial({ color: '#0B0C10', roughness: 1 })), H.length), m = new T.Matrix4(); H.forEach((h, k) => pits.setMatrixAt(k, m.makeTranslation(h.x, TOP + 0.022, h.z))); pits.raycast = () => {}; g.add(pits);
    // The metal strips inside, for the X-ray view
    const strips = [...new Set(H.map((h) => h.strip))], bars = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: '#fff', roughness: 0.35, metalness: 0.4, emissive: '#fff', emissiveIntensity: 0 }), strips.length); strips.forEach((s, k) => { const a = H.filter((h) => h.strip === s), x = a.reduce((t, h) => t + h.x, 0) / a.length, z = a.reduce((t, h) => t + h.z, 0) / a.length, rail = a.length > 5; bars.setMatrixAt(k, m.makeScale(rail ? w - 3 : 0.62, 1.1, rail ? 0.6 : 4.7).setPosition(x, 1.7, z)); bars.setColorAt(k, new T.Color('#333')); }); bars.visible = false; bars.raycast = () => {}; g.add(bars);
    g.userData = { id: q.id, skin, bars, strips, print }; return g;
  }

  // ---- keeping up with the bench ----
  set(doc, picked = this.picked, group = this.group) {
    this.doc = doc; this.picked = picked; const seen = new Set();
    for (const q of doc.items) {
      const def = this.parts[q.type], feet = def.bendy ? q.legs.map((p) => M.where(doc, p, this.parts)) : null, onto = def.plugs && M.boardAt(doc, q.x, q.z);
      const look = { ...q, x: 0, z: 0, tips: 0, legs: 0, params: this.shape(def, q.params) }, key = JSON.stringify([look, feet, !!onto]); seen.add(q.id); let v = this.views.get(q.id);
      if (!v || v.key !== key) { if (v) this.drop(q.id); const g = q.type === 'board' ? this.board(q) : def.build(q, feet, onto ? TOP : 0); if (!def.bendy && !onto) { const b = new T.Box3().setFromObject(g), z = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), m = new T.Mesh(new T.PlaneGeometry(z.x * 1.35 + 3, z.z * 1.35 + 3), this.blob); m.rotation.x = -Math.PI / 2; m.position.set(c.x, 0.03, c.z); m.raycast = () => {}; m.userData.shade = true; g.add(m); } g.traverse((o) => { o.userData.id = q.id; }); v = { key, g, def, leads: [] }; this.items.add(g); this.views.set(q.id, v); }
      if (!def.bendy) { v.g.position.set(q.x, onto && def.plugs ? TOP : 0, q.z); v.g.rotation.y = (-(q.rot || 0) * Math.PI) / 2; }
      if (def.leads) this.leads(doc, q, def, v);
    }
    for (const w of doc.wires) { const flat = w.flat && canLie(doc, w), a = M.where(doc, w.a, this.parts), b = M.where(doc, w.b, this.parts), key = JSON.stringify([a, b, w.colour, flat, w.bend]); seen.add(w.id); const v = this.views.get(w.id); if (v?.key === key) continue; if (v) this.drop(w.id); const n = this.wire(a, b, this.way(doc, w.a), this.way(doc, w.b), w.colour, M.isHole(w.a), M.isHole(w.b), flat, w.bend); n.g.traverse((o) => { o.userData.id = w.id; }); this.wires.add(n.g); this.views.set(w.id, { key, ...n, wire: true }); }
    for (const id of [...this.views.keys()]) if (!seen.has(id)) this.drop(id);
    this.pick2(picked, (group || []).filter((id) => this.views.has(id))); this.r.shadowMap.needsUpdate = true; this.dirty = true;
  }
  // Settings that change how a part looks, not just what its screen says
  shape(def, p) { return def.bendy || def.type === 'transistor' || def.type === 'battery' ? p : 0; }
  drop(id) { const v = this.views.get(id); v.g.removeFromParent(); free(v.g); for (const l of v.leads || []) { l.g.removeFromParent(); free(l.g); } this.views.delete(id); }
  way(doc, p) { if (M.isPin(p)) { const q = M.find(doc, p.split(':')[0]), d = POST_WAY[q.type]; if (d) return V(d).applyAxisAngle(UP, (-(q.rot || 0) * Math.PI) / 2); } return UP; }
  curve(a, b, da, db, slack = 0.42) {
    const A = V(a), B = V(b), L = A.distanceTo(B), k = Math.min(16, Math.max(1.8, L * slack)), c = new T.CubicBezierCurve3(A, A.clone().addScaledVector(da, da.y > 0.9 ? k : k * 1.1), B.clone().addScaledVector(db, k), B), pts = c.getPoints(Math.min(40, 14 + Math.round(L / 3)));
    const hang = Math.max(0, L - 14) * 0.16; pts.forEach((p, i) => { const t = i / (pts.length - 1); p.y = Math.max(0.24, p.y - Math.sin(Math.PI * t) * hang); }); return new T.CatmullRomCurve3(pts, false, 'centripetal');
  }
  flat(a, b, bend) { // a jumper cut to length, lying on the board with neat corners
    const y = TOP + 0.3, p = flatPath(a, b, bend).map(([x, z]) => new T.Vector3(x, y, z)), path = new T.CurvePath(), R = 0.45; let at = p[0]; const ends = [new T.Vector3(a[0], TOP, a[2]), new T.Vector3(b[0], TOP, b[2])]; path.add(new T.LineCurve3(ends[0], at));
    for (let k = 1; k < p.length; k++) { if (k === p.length - 1) { if (at.distanceTo(p[k]) > 0.01) path.add(new T.LineCurve3(at, p[k])); break; } const i = p[k].clone().sub(p[k - 1]), o = p[k + 1].clone().sub(p[k]), c = Math.min(R, i.length() / 2, o.length() / 2), s = p[k].clone().addScaledVector(i.normalize(), -c), e = p[k].clone().addScaledVector(o.normalize(), c); if (at.distanceTo(s) > 0.01) path.add(new T.LineCurve3(at, s)); if (c > 0.01) path.add(new T.QuadraticBezierCurve3(s, p[k], e)); at = e; }
    path.add(new T.LineCurve3(p.at(-1), ends[1])); return path;
  }
  wire(a, b, da, db, colour, ha, hb, flat, bend) {
    if (flat) { const g = new T.Group(), curve = this.flat(a, b, bend), length = curve.getLength(); g.add(mesh(new T.TubeGeometry(curve, Math.min(160, 24 + Math.round(length * 5)), 0.2, 8), new T.MeshStandardMaterial({ color: colour, roughness: 0.4 }))); return { g, curve, length }; }
    const g = new T.Group(), up = (p, h) => (h ? [p[0], p[1] + 0.35, p[2]] : p); let curve = this.curve(up(a, ha), up(b, hb), da, db); if (bend && (bend[0] || bend[1])) { const pts = curve.points; pts.forEach((p, i) => { const s = Math.sin((Math.PI * i) / (pts.length - 1)); p.x += bend[0] * s; p.z += bend[1] * s; }); curve = new T.CatmullRomCurve3(pts, false, 'centripetal'); }
    const skin = new T.MeshStandardMaterial({ color: colour, roughness: 0.34 }), m = mesh(new T.TubeGeometry(curve, Math.min(90, 24 + Math.round(curve.getLength())), 0.24, 9), skin); g.add(m);
    for (const [p, h] of [[a, ha], [b, hb]]) if (h) g.add(cyl(0.1, 0.1, 1.6, tin(), p[0], p[1] - 0.45, p[2], 10), cyl(0.31, 0.27, 0.9, mat(`boot${colour}`, () => new T.MeshStandardMaterial({ color: new T.Color(colour).multiplyScalar(0.55), roughness: 0.6 })), p[0], p[1] + 0.6, p[2], 14)); else g.add(mesh(new T.TorusGeometry(0.75, 0.16, 8, 20), metal('#D9B457', 0.3), ...p));
    return { g, curve, length: curve.getLength() };
  }
  leads(doc, q, def, v) {
    q.tips.forEach((t, k) => {
      const l = def.leads[k], tip = V(M.where(doc, t, this.parts)), j = def.jack(k), jack = new T.Vector3(...j).applyAxisAngle(UP, (-(q.rot || 0) * Math.PI) / 2).add(new T.Vector3(q.x, 0, q.z)), key = `${tip.toArray()}|${jack.toArray()}`;
      if (v.leads[k]?.key === key) return; if (v.leads[k]) { v.leads[k].g.removeFromParent(); free(v.leads[k].g); }
      const g = new T.Group(), big = q.type === 'multimeter', flat = jack.clone().sub(tip).setY(0).normalize(), side = new T.Vector3(-flat.z, 0, flat.x), lean = flat.multiplyScalar(big ? 0.55 : 0.16).addScaledVector(side, (k - (def.leads.length - 1) / 2) * (big ? 0.35 : 0.12)).add(UP).normalize(), body = new T.Group();
      const skin = plastic(l.colour, 0.45); body.position.copy(tip); body.quaternion.setFromUnitVectors(UP, lean);
      if (big) body.add(cyl(0.2, 0.05, 2.2, tin(), 0, 0.7, 0, 12), cyl(0.5, 0.34, 1.2, skin, 0, 2.3, 0, 20), cyl(0.85, 0.85, 0.35, skin, 0, 3, 0, 24), cyl(0.62, 0.56, 7, skin, 0, 6.6, 0, 20), cyl(0.3, 0.5, 1.3, plastic('#0E1014', 0.6), 0, 10.6, 0, 16));
      else body.add(cyl(0.11, 0.11, 1.6, tin(), 0, -0.3, 0, 10), cyl(0.36, 0.24, 1.9, skin, 0, 1.3, 0, 16), cyl(0.2, 0.34, 0.7, plastic('#0E1014', 0.6), 0, 2.55, 0, 12));
      const tail = tip.clone().addScaledVector(lean, big ? 11.2 : 2.8), out = q.type === 'multimeter' ? new T.Vector3(0, 0.25, 1) : new T.Vector3(0, 0, 1); out.applyAxisAngle(UP, (-(q.rot || 0) * Math.PI) / 2);
      const curve = this.curve(jack.toArray(), tail.toArray(), out, lean, 0.36), cable = mesh(new T.TubeGeometry(curve, 50, big ? 0.27 : 0.17, 8), plastic(l.colour, 0.6)); g.add(body, cable); g.traverse((o) => { o.userData.id = q.id; o.userData.end = k; }); this.wires.add(g); v.leads[k] = { g, key, curve, length: curve.getLength() };
    });
  }

  pick2(id, group = []) { // mark what's chosen and show handles on its ends
    this.picked = id; this.group = group; const w = this.doc?.wires.find((q) => q.id === id), q = this.doc && M.find(this.doc, id), ends = w ? [w.a, w.b] : q?.legs || [];
    this.handles.forEach((h, k) => { h.visible = !!ends[k]; if (ends[k]) { h.position.copy(V(M.where(this.doc, ends[k], this.parts))); h.position.y += 0.5; h.userData = { id, end: k, handle: true }; } });
    if (w) { const v = this.views.get(id), h = this.handles[2]; if (v && v.length > 3) { h.visible = true; v.curve.getPointAt(0.5, h.position); h.userData = { id, end: 2, handle: true, bend: true }; } }
    for (const o of this.marks || []) { o.removeFromParent(); o.geometry.dispose(); } this.marks = (group.length ? group : [id]).map((k) => this.outline(k)).filter(Boolean); for (const o of this.marks) this.over.add(o); this.dirty = true;
  }
  outline(id) {
    const v = this.views.get(id); if (!v) return null; const paintIt = new T.MeshBasicMaterial({ color: '#FFB02E', toneMapped: false }), make = (geo) => { const m = new T.Mesh(geo, paintIt); m.raycast = () => {}; return m; };
    if (v.wire) return make(new T.TubeGeometry(v.curve, 60, 0.34, 7)).translateY(-0.05); const q = M.find(this.doc, id), b = bounds(v.g), c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()), small = !!q.legs || this.parts[q.type].plugs; if (q.legs && !this.group.length) return null;
    const o = small ? 0.45 : 1.1, W = s.x / 2 + o, D = s.z / 2 + o, r = small ? 0.5 : 1.4, p = new T.Shape(); p.moveTo(-W + r, -D); p.lineTo(W - r, -D); p.quadraticCurveTo(W, -D, W, -D + r); p.lineTo(W, D - r); p.quadraticCurveTo(W, D, W - r, D); p.lineTo(-W + r, D); p.quadraticCurveTo(-W, D, -W, D - r); p.lineTo(-W, -D + r); p.quadraticCurveTo(-W, -D, -W + r, -D);
    const m = make(new T.TubeGeometry(new T.CatmullRomCurve3(p.getPoints(10).map((u) => new T.Vector3(u.x, 0, u.y)), true, 'centripetal'), 160, small ? 0.09 : 0.16, 6)); m.position.set(c.x, M.boardAt(this.doc, c.x, c.z) && q.type !== 'board' ? TOP + 0.1 : 0.2, c.z); return m;
  }
  ghost(doc, id, bad) { // preview of something about to be placed
    this.clearGhost(); if (!doc) return; const q = M.find(doc, id), def = this.parts[q.type], g = new T.Group(), onto = def.plugs && M.boardAt(doc, q.x, q.z), inner = q.type === 'board' ? this.board(q) : def.build(q, def.bendy ? q.legs.map((p) => M.where(doc, p, this.parts)) : null, onto ? TOP : 0);
    if (!def.bendy) { inner.position.set(q.x, onto ? TOP : 0, q.z); inner.rotation.y = (-(q.rot || 0) * Math.PI) / 2; } def.live?.(inner, {}, q, 1, {}); g.add(inner); this.ghostG = g; this.over.add(g); this.dirty = true; this.r.shadowMap.needsUpdate = true;
  }
  clearGhost() { if (this.ghostG) { this.ghostG.removeFromParent(); free(this.ghostG); this.ghostG = null; this.dirty = true; this.r.shadowMap.needsUpdate = true; } if (this.draftG) { this.draftG.removeFromParent(); free(this.draftG); this.draftG = null; this.dirty = true; } }
  draft(doc, a, b, colour) { this.clearGhost(); const n = this.wire(M.where(doc, a, this.parts), M.where(doc, b, this.parts), this.way(doc, a), this.way(doc, b), colour, M.isHole(a), M.isHole(b)); this.draftG = n.g; this.over.add(n.g); this.dirty = true; }
  rings(points) { const m = new T.Matrix4(); this.ring.count = Math.min(64, points.length); points.slice(0, 64).forEach((p, k) => this.ring.setMatrixAt(k, m.makeTranslation(p[0], p[1] + 0.05, p[2]))); this.ring.instanceMatrix.needsUpdate = true; this.dirty = true; }

  // Name tags that float over parts
  tags(ids) { const box = (this.tagBox ||= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'tags' }))); if (String(ids) === this.tagKey) return; this.tagKey = String(ids); box.replaceChildren(...ids.map((id) => Object.assign(document.createElement('span'), { textContent: id }))); this.tagIds = ids; this.dirty = true; }
  moveTags() { (this.tagIds || []).forEach((id, k) => { const v = this.views.get(id), n = this.tagBox.children[k]; if (!v) { n.hidden = true; return; } const b = bounds(v.g), c = b.getCenter(new T.Vector3()); c.y = b.max.y + 0.6; const [x, y, z] = this.toScreen(c); n.hidden = z > 1; n.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`; }); }
  focus(id) { const v = this.views.get(id); if (!v) return; const b = bounds(v.g), c = b.getCenter(new T.Vector3()), way = this.cam.position.clone().sub(this.orbit.target).normalize(), D = Math.max(34, b.getSize(new T.Vector3()).length() * 2.4); this.fly = { from: this.cam.position.clone(), to: c.clone().addScaledVector(way, D), a: this.orbit.target.clone(), b: c, t: 0 }; this.dirty = true; }

  // ---- pointer ----
  aim(px, py) { const b = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2(((px - b.left) / b.width) * 2 - 1, 1 - ((py - b.top) / b.height) * 2), this.cam); }
  ground(px, py, y = 0) { this.aim(px, py); const o = this.ray.ray.origin, d = this.ray.ray.direction, t = (y - o.y) / d.y; return t > 0 && t < 700 ? [o.x + d.x * t, o.z + d.z * t] : null; }
  // Board surface first, then the table, so holes are found where they appear
  spot(px, py) { const a = this.ground(px, py, TOP); if (a && M.boardAt(this.doc, ...a)) return a; return this.ground(px, py, 0); }
  under(px, py, touch) { // what is there: {id, end, control, handle}
    const tries = [[0, 0]]; if (touch) for (const r of [7, 14]) for (let k = 0; k < 8; k++) tries.push([Math.cos((k * Math.PI) / 4) * r, Math.sin((k * Math.PI) / 4) * r]); else tries.push([3, 0], [-3, 0], [0, 3], [0, -3]);
    for (const h of this.handles) if (h.visible) { const p = this.toScreen(h.position); if (Math.hypot(p[0] - px, p[1] - py) < (touch ? 26 : 13)) return { ...h.userData }; }
    let first = null; const votes = new Map(); // a finger covers several things, so the one it covers most of wins
    for (const [dx, dy] of tries) {
      this.aim(px + dx, py + dy); const hit = this.ray.intersectObjects([this.items, this.wires], true)[0]; if (!hit) continue;
      let o = hit.object, control = null; for (let n = o; n; n = n.parent) if (n.userData.control) { control = n.userData.control; break; }
      const out = { id: o.userData.id, end: o.userData.end, control, board: M.find(this.doc, o.userData.id)?.type === 'board', at: hit.point }; if (out.board) { first ||= out; continue; } if (!touch) return out;
      const v = votes.get(out.id) || { out, n: 0 }, far = Math.hypot(dx, dy); v.n += far < 1 ? 4 : far < 8 ? 2 : 1; votes.set(out.id, v);
    }
    return [...votes.values()].sort((a, b) => b.n - a.n)[0]?.out || first;
  }
  toScreen(v) { const b = this.canvas.getBoundingClientRect(), p = v.clone().project(this.cam); return [b.left + ((p.x + 1) / 2) * b.width, b.top + ((1 - p.y) / 2) * b.height, p.z]; }
  // Nearest place a wire can go: a free-standing terminal, or a hole
  post(px, py, touch) { let best = null, d = touch ? 20 : 13; for (const q of this.doc?.items || []) if (this.parts[q.type].post) this.parts[q.type].pins(q.params).forEach((_, k) => { const s = this.toScreen(V(M.where(this.doc, `${q.id}:${k}`, this.parts))), e = Math.hypot(s[0] - px, s[1] - py); if (s[2] < 1 && e < d) { d = e; best = `${q.id}:${k}`; } }); return best; }
  socket(px, py, touch) {
    let best = null, d = touch ? 30 : 16; const near = (p, id) => { const s = this.toScreen(V(M.where(this.doc, p, this.parts))); if (s[2] > 1) return; const e = Math.hypot(s[0] - px, s[1] - py); if (e < d) { d = e; best = p; } };
    for (const q of this.doc.items) if (this.parts[q.type].post) this.parts[q.type].pins(q.params).forEach((_, k) => near(`${q.id}:${k}`)); if (best) return best;
    const g = this.ground(px, py, TOP), s = g && M.snap(this.doc, ...g, touch ? 1.1 : 0.72); if (M.isHole(s)) return s;
    d = touch ? 24 : 12; for (const q of this.doc.items) if (q.legs) q.legs.forEach((p, k) => { if (Array.isArray(p)) near(`${q.id}:${k}`); }); return best;
  }

  // ---- drawing ----
  warm() { return this.r.compileAsync(this.scene, this.cam).catch(() => {}); }
  plain() { if (!this.r.shadowMap.enabled) return; this.r.shadowMap.enabled = false; this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); this.dirty = true; } // for very slow graphics
  size(w, h) { const px = this.ratio; this.r.setPixelRatio(px); this.r.setSize(w, h, false); this.composer.setPixelRatio(px); this.composer.setSize(w, h); this.bloom.resolution.set(w / 2, h / 2); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.dirty = true; }
  frameAll(instant, inset = {}, only = null) { // point the camera at everything on the bench
    const b = new T.Box3(), boxes = this.items.children.filter((g) => !only || only.includes(g.userData.id)).map(bounds); for (const x of boxes) { x.max.y = Math.min(x.max.y, 40); b.union(x); } if (b.isEmpty()) b.set(new T.Vector3(-20, 0, -15), new T.Vector3(20, 4, 15)); const c = b.getCenter(new T.Vector3()); c.y = 3;
    const way = new T.Vector3(0.1, 0.78, 1).normalize(); let D = 30; const probe = this.cam.clone(), pts = []; for (const e of boxes.length ? boxes : [b]) for (const x of [e.min.x, e.max.x]) for (const y of [e.min.y, e.max.y]) for (const z of [e.min.z, e.max.z]) pts.push(new T.Vector3(x, y, z));
    const L = -1 + 2 * (inset.left || 0), R = 1 - 2 * (inset.right || 0), U = 1 - 2 * (inset.top || 0), B = -1 + 2 * (inset.bottom || 0); let off = [0, 0];
    for (; D < 420; D += 1.5) { probe.position.copy(c).addScaledVector(way, D); probe.lookAt(c); probe.updateMatrixWorld(); probe.updateProjectionMatrix(); const s = pts.map((p) => p.clone().project(probe)), x0 = Math.min(...s.map((p) => p.x)), x1 = Math.max(...s.map((p) => p.x)), y0 = Math.min(...s.map((p) => p.y)), y1 = Math.max(...s.map((p) => p.y)); if (x1 - x0 < (R - L) * 0.95 && y1 - y0 < (U - B) * 0.95) { off = [(x0 + x1) / 2 - (L + R) / 2, (y0 + y1) / 2 - (B + U) / 2]; break; } }
    const half = Math.tan((this.cam.fov * Math.PI) / 360) * D, right = new T.Vector3().crossVectors(way.clone().negate(), UP).normalize(), fwd = way.clone().setY(0).normalize().negate(); c.addScaledVector(right, off[0] * half * this.cam.aspect).addScaledVector(fwd, (off[1] * half) / Math.max(0.4, way.y)); const pos = c.clone().addScaledVector(way, D);
    if (instant) { this.cam.position.copy(pos); this.orbit.target.copy(c); this.orbit.update(); } else this.fly = { from: this.cam.position.clone(), to: pos, a: this.orbit.target.clone(), b: c, t: 0 }; this.dirty = true;
  }
  live(runner, dt) { // screens, lights, knobs, motors, currents
    const R = runner.results; let top = 0; for (const k in runner.nodes) top = Math.max(top, Math.abs(runner.nodes[k])); this.top = top; const sig = `${runner.time.toFixed(4)}${runner.paused}`; if (sig !== this.sig) { this.sig = sig; this.dirty = true; }
    for (const q of this.doc.items) { const v = this.views.get(q.id); if (!v) continue; if (q.type === 'board') { const u = v.g.userData, on = this.show.xray; if (u.bars.visible !== on) { u.bars.visible = on; u.skin.opacity = on ? 0.16 : 1; u.skin.depthWrite = !on; u.print.material.opacity = on ? 0.45 : 1; this.dirty = true; } if (on) { u.strips.forEach((s, k) => u.bars.setColorAt(k, voltColour(this.stripVolts(runner, q, s), top))); u.bars.instanceColor.needsUpdate = true; } continue; } v.def.live?.(v.g, R, q, dt, runner.stateOf(q.id)); }
    const want = this.show.dark ? 0 : 1; if (Math.abs(this.lit - want) > 0.004) { this.lit += (want - this.lit) * Math.min(1, dt * 7); this.dirty = true; const k = this.lit; for (const [l, day, night] of this.room) l.intensity = night + (day - night) * k; this.scene.environmentIntensity = 0.07 + 0.55 * k; }
    let n = 0; for (const q of this.doc.items) if (q.type === 'led' && n < 3) { const h = this.views.get(q.id)?.g.userData.halo; if (!h || h.material.opacity < 0.02) continue; const l = this.lamps[n++]; h.getWorldPosition(l.position); l.position.y += 1.2; l.color.copy(h.material.color); l.intensity = h.material.opacity * (this.show.dark ? 190 : 26); } for (; n < 3; n++) this.lamps[n].intensity = 0;
    this.dots.count = 0; if (this.show.current && runner.sim) this.flow(runner, dt); 
  }
  stripHoles({ b, h }) { return holes(b.size).filter((q) => q.strip === h.strip).map((q) => M.where(this.doc, `${b.id}/${q.name}`, this.parts)); }
  stripVolts(runner, b, strip) { const h = holes(b.size).find((q) => q.strip === strip); return runner.volts(`${b.id}/${h.name}`); }
  flow(runner, dt) {
    if ((this.flowT = (this.flowT || 0) - dt) <= 0) { this.flowT = 0.12; this.amps = runner.wires(); } const m = new T.Matrix4(), p = new T.Vector3(); let n = 0;
    const run = (v, i) => { const a = Math.abs(i); if (a < 2e-6) return; v.at = (v.at || 0) + Math.sign(i) * Math.min(22, 3.2 + 4.2 * Math.max(0, Math.log10(a / 1e-4))) * dt * (runner.paused ? 0 : 1); const gap = 2.6, L = v.length, s = 0.7 + Math.min(0.5, Math.max(0, Math.log10(a / 1e-3) * 0.2)); for (let d = ((v.at % gap) + gap) % gap; d < L && n < 1200; d += gap) { v.curve.getPointAt(d / L, p); m.makeScale(s, s, s).setPosition(p.x, p.y + 0.1, p.z); this.dots.setMatrixAt(n++, m); } this.dirty = true; };
    for (const w of this.doc.wires) { const v = this.views.get(w.id); if (v) run(v, this.amps?.[w.id] || 0); }
    for (const q of this.doc.items) { const v = this.views.get(q.id), r = runner.results[q.id]; if (!v?.leads?.length || !r || q.type === 'scope') continue; run(v.leads[0], r.i); run(v.leads[1], -r.i); }
    this.dots.count = n; this.dots.instanceMatrix.needsUpdate = true;
  }
  boom(id, kind) { const v = this.views.get(id); if (!v) return; const c = new T.Box3().setFromObject(v.g).getCenter(new T.Vector3()); if (kind !== 'fuse') { const l = glow('#FFB060', 26); l.position.copy(c); l.material.opacity = 1; this.over.add(l); this.fx.push({ o: l, t: 0, life: 0.35, step: (o, k) => { o.material.opacity = 1 - k; } }); for (let k = 0; k < 14; k++) { const s = glow('#8E98A8', 3); s.material.blending = T.NormalBlending; s.position.copy(c); const dx = Math.sin(k * 7.1) * 0.9, dz = Math.cos(k * 4.3) * 0.9, wait = k * 0.09; this.over.add(s); this.fx.push({ o: s, t: -wait, life: 2.4, step: (o, u) => { o.position.set(c.x + dx * u * 4, c.y + u * 15, c.z + dz * u * 4); o.scale.setScalar(2 + u * 9); o.material.opacity = 0.34 * Math.sin(Math.PI * Math.min(1, u * 1.02)); } }); } } this.dirty = true; }
  render(dt) {
    if (this.fly) { const f = this.fly; f.t = Math.min(1, f.t + dt / 0.55); const e = 1 - (1 - f.t) ** 3; this.cam.position.lerpVectors(f.from, f.to, e); this.orbit.target.lerpVectors(f.a, f.b, e); if (f.t >= 1) this.fly = null; this.dirty = true; }
    for (const h of this.handles) if (h.visible) h.scale.setScalar(Math.max(0.35, Math.min(2.2, this.cam.position.distanceTo(h.position) / 75)));
    const far = this.cam.position.distanceTo(this.orbit.target); this.scene.fog.near = far + 55; this.scene.fog.far = far + 250;
    this.orbit.update(); this.fx = this.fx.filter((f) => { f.t += dt; this.dirty = true; if (f.t >= f.life) { f.o.removeFromParent(); f.o.material.dispose(); return false; } f.step(f.o, Math.max(0, f.t / f.life)); return true; });
    if (!this.dirty) return false; this.dirty = false; if (this.tagIds?.length) this.moveTags(); for (const v of this.views.values()) if (v.g.userData.busy) { this.r.shadowMap.needsUpdate = true; break; }
    if (this.fine) this.composer.render(dt); else this.r.render(this.scene, this.cam); return true;
  }
  // Small pictures of every part, taken with the real models
  portraits(list, w = 168, h = 120) {
    const s = new T.Scene(); s.environment = this.scene.environment; s.environmentIntensity = 0.75; const l = new T.DirectionalLight('#FFF4E4', 2.6); l.position.set(-3, 6, 5); s.add(l); const cam = new T.PerspectiveCamera(26, w / h, 0.1, 900), rt = new T.WebGLRenderTarget(w * 2, h * 2, { samples: 4, colorSpace: T.SRGBColorSpace }), out = {}, c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'), buf = new Uint8Array(w * h * 16);
    this.r.shadowMap.enabled = false;
    for (const def of list) { const q = { id: 'x', type: def.type, size: 'half', params: Object.fromEntries((def.params || []).map((p) => [p.key, p.default])) }, span = def.span || 0, o = q.type === 'board' ? this.board(q) : def.build(q, def.bendy ? [[-span / 2, 0.2, 0], [span / 2, 0.2, 0]] : null, 0); def.live?.(o, def.type === 'led' ? { x: { i: 0.004 } } : {}, q, 1, {}); for (const m of o.getObjectsByProperty('isSprite', true)) m.removeFromParent(); s.add(o);
      const b = new T.Box3().setFromObject(o), m = b.getCenter(new T.Vector3()), R = b.getSize(new T.Vector3()).length() / 2; cam.position.copy(m).add(new T.Vector3(0.45, def.type === 'multimeter' || def.type === 'board' ? 1.5 : 0.62, 1).normalize().multiplyScalar(R / Math.sin((13 * Math.PI) / 180) * 0.92)); cam.lookAt(m);
      this.r.setRenderTarget(rt); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(s, cam); this.r.readRenderTargetPixels(rt, 0, 0, w * 2, h * 2, buf); const im = g.createImageData(w * 2, h * 2); for (let y = 0; y < h * 2; y++) im.data.set(buf.subarray((h * 2 - 1 - y) * w * 8, (h * 2 - y) * w * 8), y * w * 8); g.putImageData(im, 0, 0); out[def.type] = c.toDataURL('image/png'); s.remove(o); free(o); }
    this.r.setRenderTarget(null); rt.dispose(); this.r.shadowMap.enabled = true; return out;
  }
}

// Joins the bench, the 3D view and the running circuit. Every change goes
// through commit(), so undo, saving and the simulation can't drift apart.
import { PARTS, LIST } from './parts/index.js';
import { BENCH_LIBRARY } from './electric.js';
import { Stage } from './stage.js';
import { Runner } from './runner.js';
import { Panel, el, COLOURS } from './panel.js';
import { EXAMPLES } from './examples.js';
import { format } from '../parts/units.js';
import { download, safeName, toCSV } from '../output/files.js';
import { toSchematic } from './schematic.js';
import { newSeed } from './real.js';
import { bar, closeButton } from '../output/closer.js';
import { backstep, visit, arrive } from '../output/backstep.js';
import { makeBackup, restoreBackup, isBackup, protect, MOST_FILE } from '../output/backup.js';
import { readings } from '../output/report.js';
import { toNetlist as drawnNet, readDoc } from '../editor/document.js';
import { LIBRARY as PAPER_PARTS } from '../parts/index.js';
import { Side, labMenu } from './side.js';
import * as Keep from './keep.js';
import * as M from './model.js';
import * as G from './group.js';
import { Vector3 as V3 } from '../vendor/three.js';

const $ = (id) => document.getElementById(id), view = $('view'), body = document.body, small = matchMedia('(max-width: 760px), (max-height: 480px)');
let stage; window.boot?.step('Starting 3D graphics');
try { stage = new Stage(view, PARTS); } catch (e) { $('nogl').hidden = false; window.boot?.ready(); for (const n of ['parts', 'dock', 'top']) $(n).hidden = true; throw e; }
document.fonts?.load('600 20px "Lab Text"').catch(() => {});

const past = [], future = [];
let picked = null, group = [], clip = null, selecting = false, tool = null, colour = COLOURS[0][0], drag = null, soft = null, noteFor = '';
const app = (window.lab = {
  doc: M.newBench(), parts: PARTS, library: BENCH_LIBRARY, stage,
  setParam(id, change, isSoft) { if (isSoft && !soft) soft = app.doc; const n = M.setParam(app.doc, id, change); isSoft ? preview(n) : commit(n); },
  settle() { if (!soft) return; const from = soft, to = app.doc; soft = null; app.doc = from; commit(to); },
  repair(id) { const n = structuredClone(app.doc); delete M.find(n, id).broken; delete app.runner.kept[id]; app.runner.state[id] = {}; commit(n); note(); },
  flip(id) { const n = structuredClone(app.doc), q = M.find(n, id); q.legs.reverse(); commit(n); },
  turn(id) { const q = M.find(app.doc, id); if (!q) return; const [x, z] = spotOf(q); for (let k = 1; k < 4; k++) { const r = M.moveItem(app.doc, PARTS, id, x, z, ((q.rot || 0) + k) & 3); if (r.doc) return commit(r.doc); } toast('There’s no room to turn it there.'); },
  duplicate(id) { const q = M.find(app.doc, id); place(q.type, { ...q.params }, q.rot); },
  remove(id) { pick(null); commit(M.remove(app.doc, id, PARTS)); },
  removeAll(ids) { select([]); commit(G.removeGroup(app.doc, PARTS, ids)); },
  copyAll(ids) { const r = G.copyNearby(app.doc, PARTS, ids); if (r.error) return toast(r.error); group = r.ids; picked = null; commit(r.doc); },
  shape(id, flat) { const n = structuredClone(app.doc), w = n.wires.find((q) => q.id === id); delete w.bend; if (flat) w.flat = true; else delete w.flat; commit(flat ? G.tidy(n, PARTS, [id]) : n); },
  tidy() { if (!app.doc.wires.some((w) => G.canLie(app.doc, w))) return toast('There are no wires between two holes to lay flat.'); commit(G.tidy(app.doc, PARTS)); },
  paint(id, c) { const n = structuredClone(app.doc); n.wires.find((w) => w.id === id).colour = c; colour = c; swatch(); commit(n); },
  scopeCSV(id) { const log = app.runner.stateOf(id).held || app.runner.stateOf(id).log || []; if (!log.length) return toast('The scope hasn’t recorded anything yet.'); download(`${safeName(app.doc.name)}-scope.csv`, new Blob([toCSV([{ csvHeads: ['Time (s)', 'Channel 1 (V)', 'Channel 2 (V)'], rows: log.map((r) => r.map((v) => v ?? '')) }])], { type: 'text/csv' })); },
});
const runner = (app.runner = new Runner(PARTS, BENCH_LIBRARY, { onBreak(q, why, kind) {
  const n = structuredClone(app.doc); M.find(n, q.id).broken = true; stage.boom(q.id, kind); commit(n); sound(kind);
  const what = kind === 'fuse' ? `${q.id} blew its fuse: ${why}.` : `${q.id} burnt out: ${why}.`; note(what, true, [kind === 'fuse' ? 'Replace fuse' : 'Replace it', () => app.repair(q.id)]);
} }));
const panel = new Panel($('panel'), app), side = (app.side = new Side($('side'), app));
app.closeCheck = () => { if (side.checking) $('check').click(); };

// ---- changes ----
function preview(doc) { app.doc = doc; $('real').hidden = !doc.real; runner.update(doc); stage.set(doc, picked, group); showPanel(); trouble(); if (!drag) side.update(); }
function commit(doc, { fresh = false } = {}) {
  if (!fresh) { past.push(app.doc); if (past.length > 200) past.shift(); future.length = 0; }
  const there = (id) => M.find(doc, id) || doc.wires.some((w) => w.id === id); if (picked && !there(picked)) picked = null; group = group.filter(there); if (group.length === 1) { picked = group[0]; group = []; }
  preview(doc); Keep.autosave(doc); $('name').value = doc.name; $('undo').disabled = !past.length; $('redo').disabled = !future.length; document.title = `${doc.name} in Circuit Lab`;
}
function step(from, to) { if (!from.length || drag) return; cancel(); group = []; to.push(app.doc); const d = from.pop(); preview(d); Keep.autosave(d); $('name').value = d.name; if (picked && !M.find(d, picked) && !d.wires.some((w) => w.id === picked)) pick(null); $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function load(doc) { if (side.checking) $('check').click(); cancel(); savedAs = null; picked = null; group = []; past.length = future.length = 0; runner.kept = {}; runner.state = {}; runner.sim = null; runner.time = 0; note(); commit(doc, { fresh: true }); near = false; fit(true); }
function trouble() { const e = runner.error, t = e ? e.message.replace(/^This circuit/, 'The circuit') : ''; if (t === noteFor) return; if (t) note(t, true); else if (noteFor) note(); noteFor = t; }
const showPanel = () => (group.length ? panel.many(group) : panel.show(picked));
function pick(id) { picked = id; group = []; stage.pick2(id); panel.show(id); }
function select(ids) { ids = [...new Set(ids)]; if (ids.length < 2) return pick(ids[0] ?? null); picked = null; group = ids; stage.pick2(null, group); showPanel(); }
const chosen = () => (group.length ? group : picked ? [picked] : []);
function inBox(x0, y0, x1, y1) { // everything whose every end is inside
  const ok = (p) => { const [x, y, z] = stage.toScreen(new V3(...p)); return z < 1 && x >= x0 && x <= x1 && y >= y0 && y <= y1; }, out = [];
  for (const q of app.doc.items) { const at = q.legs ? q.legs.map((p) => M.where(app.doc, p, PARTS)) : [[q.x, M.boardAt(app.doc, q.x, q.z) && q.type !== 'board' ? 4 : 1, q.z]]; if (at.every(ok) && (q.type !== 'board' || [[-1, -1], [1, 1]].every(([a, b]) => ok([q.x + a * 12, 3, q.z + b * 8])))) out.push(q.id); }
  for (const w of app.doc.wires) if ([w.a, w.b].every((p) => ok(M.where(app.doc, p, PARTS)))) out.push(w.id); return out;
}
function boxTo(x, y) { const b = $('box'), d = down, r = [Math.min(d.x, x), Math.min(d.y, y), Math.max(d.x, x), Math.max(d.y, y)]; b.hidden = false; Object.assign(b.style, { left: `${r[0]}px`, top: `${r[1]}px`, width: `${r[2] - r[0]}px`, height: `${r[3] - r[1]}px` }); d.box = r; }
function nudge(dx, dz) { const r = G.moveGroup(app.doc, PARTS, chosen(), dx, dz); if (r.error) toast(r.error); else commit(r.doc); }
const spotOf = (q) => { if (!q.legs) return [q.x, q.z]; const w = M.where(app.doc, q.legs[0], PARTS); return [w[0], w[2]]; };

// ---- tools ----
function cancel() { tool = null; stage.clearGhost(); stage.rings([]); $('wire').setAttribute('aria-pressed', false); $('colours').hidden = true; view.style.cursor = ''; for (const b of $('tray').querySelectorAll('[aria-pressed=true]')) b.setAttribute('aria-pressed', false); if (hintUp) note(); }
let hintUp = false;
function hint(t) { note(t); hintUp = true; }
function place(type, params = {}, rot = 0) { cancel(); pick(null); if (small.matches) body.classList.remove('parts'); tool = { kind: 'place', type, params, rot, key: '' }; $('tray').querySelector(`[data-type=${type}]`)?.setAttribute('aria-pressed', true); view.style.cursor = 'crosshair'; hint(matchMedia('(pointer: coarse)').matches ? `Tap where the ${PARTS[type].name.toLowerCase()} should go.` : `Click where the ${PARTS[type].name.toLowerCase()} should go. R turns it.`); }
function wireTool() { if (tool?.kind === 'wire') return cancel(); cancel(); pick(null); tool = { kind: 'wire', from: null }; $('wire').setAttribute('aria-pressed', true); $('colours').hidden = false; view.style.cursor = 'crosshair'; hint('Tap a hole or terminal, then where the other end goes.'); }
function aimPart(x, y) { // show the part where it would land
  const at = stage.spot(x, y); if (!at) return; const def = PARTS[tool.type]; let r = M.addItem(app.doc, PARTS, tool.type, at[0], at[1], tool.rot, tool.params);
  const key = JSON.stringify(r.doc ? M.find(r.doc, r.id) : at.map((v) => Math.round(v * 2))); if (key === tool.key) return; tool.key = key; tool.result = r; tool.at = [x, y]; stage.ghost(r.doc, r.id);
  if (r.doc) { const q = M.find(r.doc, r.id); stage.rings((def.bendy || def.plugs ? M.legs(r.doc, q, PARTS) : []).filter(M.isHole).map((p) => M.where(r.doc, p, PARTS))); } else stage.rings([]);
}
function drop() { const r = tool.result; if (!r?.doc) return toast(r?.error || 'It can’t go there.'); cancel(); picked = r.id; commit(r.doc); }
function wireAt(p) {
  if (!p) return; if (!tool.from) { tool.from = p; stage.rings([M.where(app.doc, p, PARTS)]); return; }
  const r = M.addWire(app.doc, PARTS, tool.from, p, colour); if (r.error) toast(r.error); else commit(r.doc); tool.from = null; stage.clearGhost(); stage.rings([]);
}

// ---- pointer ----
const touches = new Set(); let down = null;
view.addEventListener('pointerdown', (e) => {
  touches.add(e.pointerId); closeMenu(); if (touches.size > 1) { endDrag(true); down = null; return; } if (e.button !== 0) return;
  view.focus({ preventScroll: true }); const touch = e.pointerType !== 'mouse'; down = { x: e.clientX, y: e.clientY, touch, id: e.pointerId, t: performance.now() };
  if (tool?.kind === 'place') { aimPart(e.clientX, e.clientY); return; } if (tool?.kind === 'wire') { const p = stage.socket(e.clientX, e.clientY, touch); if (p) { down.pull = p; stage.orbit.enabled = false; if (!tool.from) stage.rings([M.where(app.doc, p, PARTS)]); } return; }
  const sel = selecting || e.shiftKey; if (sel) { const h = stage.under(e.clientX, e.clientY, touch); down.hit = h; down.add = true; if (h && group.includes(h.id) && !e.shiftKey) down.many = true; stage.orbit.enabled = false; return; }
  const term = stage.post(e.clientX, e.clientY, touch); if (term) { stage.orbit.enabled = false; down.pull = term; down.hit = { id: term.split(':')[0] }; return; }
  const h = stage.under(e.clientX, e.clientY, touch); down.hit = h;
  if (h?.control) { const q = M.find(app.doc, h.id); if (h.control.press) { stage.orbit.enabled = false; runner.press(h.id, true); down.pressing = h.id; stage.dirty = true; return; } if (h.control.drag) { stage.orbit.enabled = false; down.knob = { id: h.id, ...h.control, from: q.params[h.control.drag] }; pick(h.id); return; } return; }
  if (h && group.includes(h.id) && !h.control) { stage.orbit.enabled = false; down.many = true; return; }
  if (h && (h.handle || h.end != null || (!h.board && (!touch || h.id === picked)) || (h.board && h.id === picked && !touch))) { stage.orbit.enabled = false; down.grab = h; return; }
  if (!touch) { const p = stage.socket(e.clientX, e.clientY, false); if (p && (!h || h.board)) { stage.orbit.enabled = false; down.pull = p; } }
}, { capture: true });

view.addEventListener('pointermove', (e) => {
  const touch = e.pointerType !== 'mouse'; if (!down || down.id !== e.pointerId) { if (!touch && !e.buttons) hover(e.clientX, e.clientY); return; } $('tip').hidden = true;
  const dx = e.clientX - down.x, dy = e.clientY - down.y; if (!down.moved && Math.hypot(dx, dy) < (touch ? 9 : 4)) return; down.moved = true;
  if (down.knob) { const k = down.knob, s = PARTS[M.find(app.doc, k.id).type].params.find((p) => p.key === k.drag), by = dx - dy; let v; if (k.list) { const n = s.choices.length, at = s.choices.findIndex(([c]) => c === k.from); v = s.choices[Math.max(0, Math.min(n - 1, at + Math.round(by / 26)))][0]; } else if (k.log) v = Number(Math.max(s.min, Math.min(s.max, k.from * 10 ** (by / 160))).toPrecision(2)); else { const st = s.step || 1; v = Number((Math.round(Math.max(s.min, Math.min(s.max, k.from + by * k.per)) / st) * st).toFixed(4)); } if (v !== M.find(app.doc, k.id).params[k.drag]) { app.setParam(k.id, { [k.drag]: v }, true); say(e.clientX, e.clientY, s.choices ? s.choices.find(([c]) => c === v)[1] : s.unit === '%' ? `${Math.round(v)}%` : format(v, s.unit)); } return; }
  if (down.many) return dragMany(e.clientX, e.clientY); if (down.add) return boxTo(e.clientX, e.clientY);
  if (down.grab) return dragTo(e.clientX, e.clientY, touch);
  if (down.pull) { const p = stage.socket(e.clientX, e.clientY, touch), g = p || stage.spot(e.clientX, e.clientY); if (g && String(g) !== down.last && !M.same(g, down.pull)) { down.last = String(g); down.to = p; stage.draft(app.doc, down.pull, g, tint(down.pull, g)); stage.rings([down.pull, ...(p ? [p] : [])].map((q) => M.where(app.doc, q, PARTS))); } return; }
  if (tool?.kind === 'place' && !touch) aimPart(e.clientX, e.clientY);
});
// Red from +, black from −, unless a colour was picked with the wire tool
const tint = (a, b) => { if (tool) return colour; for (const p of [a, b]) if (M.isPin(p)) { const [i, k] = p.split(':'), t = M.find(app.doc, i)?.type; if (['supply', 'battery', 'motor', 'solar', 'trainer'].includes(t)) return k === '0' ? '#D23B2E' : '#23262D'; } return colour; };
function dragMany(x, y) {
  const g = stage.spot(x, y); if (!g) return; if (!drag) drag = { from: app.doc, start: stage.spot(down.x, down.y) || g, key: '0,0' };
  const a = [Math.round(g[0] - drag.start[0]), Math.round(g[1] - drag.start[1])]; if (String(a) === drag.key) return; drag.key = String(a); const r = G.moveGroup(drag.from, PARTS, group, a[0], a[1]); if (r.doc) { drag.error = null; drag.last = r.doc; preview(r.doc); } else drag.error = r.error;
}
function bendTo(x, y) { // pulls a wire sideways by its middle
  const w = drag.from.wires.find((q) => q.id === drag.id), a = M.where(app.doc, w.a, PARTS), b = M.where(app.doc, w.b, PARTS), h = stage.handles[2].position, g = stage.ground(x, y, drag.h ??= h.y); if (!g) return; drag.at ??= [h.x - g[0], h.z - g[1]]; drag.was ??= w.bend || [0, 0]; drag.mid ??= [h.x, h.z];
  const flat = w.flat && G.canLie(app.doc, w), n = structuredClone(drag.from), v = n.wires.find((q) => q.id === drag.id), d = [g[0] + drag.at[0] - drag.mid[0] + drag.was[0], g[1] + drag.at[1] - drag.mid[1] + drag.was[1]].map((k) => Math.max(-40, Math.min(40, Math.round(k * (flat ? 2 : 4)) / (flat ? 2 : 4)))); if (flat) d[Math.abs(a[0] - b[0]) < 0.5 ? 1 : 0] = 0;
  if (d[0] || d[1]) v.bend = d; else delete v.bend; drag.last = n; preview(n);
}
function dragTo(x, y, touch) {
  if (!drag) { drag = { from: app.doc, id: down.grab.id, end: down.grab.end, key: '' }; pick(drag.id); const q = M.find(app.doc, drag.id), g = stage.spot(down.x, down.y) || [0, 0], s = q ? spotOf(q) : [0, 0]; drag.off = [s[0] - g[0], s[1] - g[1]]; }
  if (drag.end === 2) return bendTo(x, y);
  const d = drag, w = d.from.wires.find((q) => q.id === d.id), lift = touch ? 34 : 0; let r;
  if (d.end != null) { const p = stage.socket(x, y - lift, touch) || stage.spot(x, y - lift); if (!p) return; const to = Array.isArray(p) ? M.snap(app.doc, ...p, 0) : p; if (String(to) === d.key) return; d.key = String(to); r = M.moveEnd(d.from, PARTS, d.id, d.end, to); }
  else if (w) { drag.end = 2; return bendTo(x, y); }
  else { const g = stage.spot(x, y); if (!g) return; const q = M.find(d.from, d.id), board = q.type === 'board'; let a = [g[0] + d.off[0], g[1] + d.off[1]].map((v) => Math.max(-80, Math.min(80, Math.round(v * (board ? 1 : 2)) / (board ? 1 : 2)))); if (String(a) === d.key) return; d.key = String(a); r = M.moveItem(d.from, PARTS, d.id, a[0], a[1]); }
  if (r.doc) { d.error = null; d.last = r.doc; preview(r.doc); const q = M.find(r.doc, d.id), p = w ? [r.doc.wires.find((v) => v.id === d.id)].flatMap((v) => [v.a, v.b]) : q.tips ? [q.tips[d.end]] : M.legs(r.doc, q, PARTS); stage.rings(p.filter((v) => v && M.isHole(v)).map((v) => M.where(r.doc, v, PARTS))); } else d.error = r.error;
}
function endDrag(abort) {
  if (drag) { const d = drag; drag = null; app.doc = d.from; if (!abort && d.last) commit(d.last); else preview(d.from); if (d.error && !abort) toast(d.error); stage.rings([]); }
  if (down?.pressing) runner.press(down.pressing, false); if (down?.knob) app.settle(); if (down?.pull) { stage.clearGhost(); stage.rings([]); } stage.orbit.enabled = true;
}
function up(e) {
  touches.delete(e.pointerId); if (!down || down.id !== e.pointerId) return; const d = down, dragging = !!drag; endDrag(e.type === 'pointercancel'); down = null; $('tip').hidden = true; if (e.type === 'pointercancel') return;
  if (d.add || d.many) { $('box').hidden = true; if (d.moved) { if (d.box) select([...(d.touch || group.length ? group : picked ? [picked] : []), ...inBox(...d.box)]); return; } const id = d.hit?.id; if (d.many && !d.add) return pick(id ?? null); if (id) { const c = chosen(); select(c.includes(id) ? c.filter((v) => v !== id) : [...c, id]); } return; }
  if (d.pull && d.moved) { if (d.to) { const r = M.addWire(app.doc, PARTS, d.pull, d.to, tint(d.pull, d.to)); if (r.error) toast(r.error); else commit(r.doc); } if (tool?.from) tool.from = null; return; }
  if (d.moved) return;
  if (!d.hit && !tool) { const g = stage.gauge(e.clientX, e.clientY); if (g) { stage.room.pickQ = g; stage.room.hold = 0; stage.dirty = true; return; } }
  if (tool?.kind === 'place') { aimPart(e.clientX, e.clientY); return drop(); } if (tool?.kind === 'wire') return wireAt(stage.socket(e.clientX, e.clientY, d.touch));
  if (d.hit?.control?.tap) { const q = M.find(app.doc, d.hit.id); if (picked !== q.id) pick(q.id); return commit(M.setParam(app.doc, q.id, d.hit.control.tap(q.params))); }
  if (d.pressing) return pick(d.pressing); if (!dragging) pick(d.hit?.id ?? null);
}
addEventListener('pointerup', up); addEventListener('pointercancel', up); view.addEventListener('pointerleave', () => { $('tip').hidden = true; if (!drag && !tool) stage.rings([]); }); view.addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toast('Your graphics driver restarted. Bringing the bench back.'); }); view.addEventListener('webglcontextrestored', () => { stage.r.shadowMap.needsUpdate = true; stage.dirty = true; });
view.addEventListener('dblclick', (e) => { const h = stage.under(e.clientX, e.clientY); if (h && !h.board && !h.control) app.turn(h.id); });

let hovered = '';
function hover(x, y) {
  if (tool?.kind === 'place') return aimPart(x, y); const h = tool || stage.post(x, y, false) ? null : stage.under(x, y), p = !h || h.board ? stage.socket(x, y, false) : null;
  if (tool?.kind === 'wire' && tool.from) { const g = p || stage.spot(x, y); if (g && !M.same(g, tool.from)) { stage.draft(app.doc, tool.from, g, colour); stage.rings([tool.from, ...(p ? [p] : [])].map((q) => M.where(app.doc, q, PARTS))); } return; }
  view.style.cursor = tool ? 'crosshair' : h?.control ? 'pointer' : h && (!h.board || h.handle) ? 'grab' : p ? 'crosshair' : '';
  if (p) { const v = runner.volts(p), strip = M.isHole(p) ? M.holeInfo(app.doc, p) : null; if (hovered !== p) { hovered = p; stage.rings(strip ? stage.stripHoles(strip) : [M.where(app.doc, p, PARTS)]); } const leg = strip && legAt(p); say(x, y, `${leg || (strip ? holeName(p) : pinName(p))}${v == null ? '' : `: ${format(Math.abs(v) < 1e-9 ? 0 : v, 'V', 3)}`}`); }
  else { if (hovered) { hovered = ''; stage.rings([]); } if (h && !h.board && !h.control) { const q = M.find(app.doc, h.id); say(x, y, q ? `${q.id}${PARTS[q.type].label(q.params, q) ? `, ${PARTS[q.type].label(q.params, q)}` : ''}` : 'Wire'); } else $('tip').hidden = true; }
}
const legAt = (p) => { for (const q of app.doc.items) { const d = PARTS[q.type], k = d.pins && !d.post ? M.legs(app.doc, q, PARTS).indexOf(p) : -1; if (k >= 0) return `${q.id} ${d.pins(q.params)[k].name}`; } return null; };
const holeName = (p) => { const n = p.split('/')[1]; return /^[+-]/.test(n) ? `${n[0] === '+' ? '+' : '−'} rail` : `Hole ${n}`; }, pinName = (p) => { const [i, k] = p.split(':'), q = M.find(app.doc, i), d = PARTS[q.type]; return `${i} ${d.bendy ? d.ends?.[k] || 'leg' : d.pins(q.params)[k].name}`; };
function say(x, y, t) { const n = $('tip'); n.textContent = t; n.hidden = false; n.style.left = `${Math.min(innerWidth - n.offsetWidth - 8, x + 14)}px`; n.style.top = `${Math.max(8, y - 38)}px`; }

// ---- messages and sound ----
function note(text, bad, action) { hintUp = false; const n = $('note'); n.hidden = !text; if (!text) return; n.classList.toggle('bad', !!bad); n.replaceChildren(el('span', { textContent: text }), ...(action ? [el('button', { textContent: action[0], onclick: action[1] })] : []), closeButton('this message', () => { if (bad || !hintUp) return note(); if (selecting) $('select').click(); cancel(); note(); })); }
let toastT; function toast(t) { $('toast').textContent = t; $('toast').hidden = false; placeToast(); clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, 3200); }
// On a phone the part card, the guide and the parts tray rise from the bottom, so a message sits just above whichever is open instead of over its text
function placeToast() { const n = $('toast'), mid = innerWidth / 2, tops = ['panel', 'side', 'parts', 'menu', 'colours'].map((id) => $(id).getBoundingClientRect()).filter((r) => r.width && r.left < mid && r.right > mid && r.bottom > innerHeight - 200).map((r) => r.top), want = tops.length ? `${Math.min(innerHeight - 150, innerHeight - Math.min(...tops) + 10)}px` : ''; if (n.style.bottom !== want) n.style.bottom = want; }
app.toast = toast;
let audio; function sound(kind) { try { audio ||= new AudioContext(); if (audio.state === 'suspended') audio.resume(); const n = audio.createBuffer(1, audio.sampleRate * 0.3, audio.sampleRate), d = n.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.exp(-k / (audio.sampleRate * (kind === 'fuse' ? 0.012 : 0.05))); const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); f.type = 'lowpass'; f.frequency.value = kind === 'fuse' ? 5000 : 1100; g.gain.value = 0.5; s.buffer = n; s.connect(f).connect(g).connect(audio.destination); s.start(); } catch { /* sound is optional */ } }

// Buzzers really beep and relays click. Browsers only allow sound after a tap.
let beep = null; const clicked = {};
function noises() {
  let t = null; for (const q of app.doc.items) { const d = PARTS[q.type]; if (d.tone && runner.sim && !runner.paused) { const n = d.tone(q, runner.results); if (n && (!t || n.level > t.level)) t = n; } if (d.click && runner.sim) { const on = d.click(null, runner.results, q); if (clicked[q.id] !== undefined && clicked[q.id] !== on) sound('fuse'); clicked[q.id] = on; } }
  if (!t && !beep) return; try { if (t && !beep && navigator.userActivation?.hasBeenActive !== false) { audio ||= new AudioContext(); if (audio.state === 'suspended') audio.resume(); const o = audio.createOscillator(), g = audio.createGain(); o.type = 'square'; o.frequency.value = t.f; g.gain.value = 0; o.connect(g).connect(audio.destination); o.start(); beep = { o, g }; } if (beep) beep.g.gain.setTargetAtTime(t && !document.hidden ? t.level * 0.05 : 0, audio.currentTime, 0.01); } catch { /* sound is optional */ }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && beep) beep.g.gain.value = 0; });

// ---- bars ----
const swatch = () => { $('swatch').style.background = colour; for (const b of $('colours').querySelectorAll('[data-c]')) b.setAttribute('aria-checked', b.dataset.c === colour); };
$('colours').append(...COLOURS.map(([c, n]) => { const b = el('button', { title: n, ariaLabel: n, onclick: () => { colour = c; swatch(); } }); b.setAttribute('role', 'radio'); b.dataset.c = c; b.style.background = c; return b; }), closeButton('the wire tool', cancel)); swatch();
const toggle = (id, key) => { $(id).onclick = () => { stage.show[key] = !stage.show[key]; stage.dirty = true; $(id).setAttribute('aria-pressed', stage.show[key]); }; }; toggle('current', 'current'); toggle('xray', 'xray'); toggle('dark', 'dark');
// On a phone the dock scrolls sideways; its ends fade while there is more to reach that way
const dockEnds = () => { const d = $('dock'), l = d.scrollLeft > 2, r = d.scrollLeft + d.clientWidth < d.scrollWidth - 2, m = `${l ? 'l' : ''}${r ? 'r' : ''}`; if (d.dataset.more !== m) d.dataset.more = m; };
$('dock').addEventListener('scroll', dockEnds, { passive: true }); addEventListener('resize', dockEnds); setTimeout(dockEnds, 0);
$('wire').onclick = wireTool; $('select').onclick = () => { selecting = !selecting; if (selecting) { cancel(); hint(small.matches ? 'Tap things to add them, or drag a box around them.' : 'Click things to add them, or drag a box. Holding Shift does the same.'); } else if (hintUp) note(); $('select').setAttribute('aria-pressed', selecting); }; let near = false; const fit = (now) => { near = small.matches && innerHeight > innerWidth && !near; stage.frameAll(now, inset(), near ? [...M.boards(app.doc).slice(0, 1).map((b) => b.id), ...side.wants()] : null); };
app.refit = () => { if (small.matches && innerHeight > innerWidth) { near = false; fit(false); } }; $('home').onclick = () => fit(false); $('undo').onclick = () => step(past, future); $('redo').onclick = () => step(future, past);
$('play').onclick = () => { runner.paused = !runner.paused; $('play').querySelector('span').textContent = runner.paused ? 'Run' : 'Pause'; $('play').querySelector('path').setAttribute('d', runner.paused ? 'M8 5l11 7-11 7z' : 'M9 6v12M15 6v12'); $('play').setAttribute('aria-pressed', runner.paused); };
$('speed').onchange = () => { runner.speed = runner.pace = Number($('speed').value); };
$('find').parentNode.append(closeButton('parts', () => $('partsBtn').click())); $('partsBtn').onclick = () => { const on = body.classList.toggle('parts'); $('partsBtn').setAttribute('aria-expanded', on); };
$('name').onchange = () => { const n = structuredClone(app.doc); n.name = $('name').value.trim() || 'My bench'; commit(n); }; $('name').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') $('name').blur(); };
const inset = () => (!innerWidth || !innerHeight ? {} : small.matches ? (innerWidth > innerHeight ? { top: 50 / innerHeight, bottom: 66 / innerHeight, right: body.classList.contains('side') ? 300 / innerWidth : 0 } : { top: 80 / innerHeight, bottom: body.classList.contains('side') ? 0.46 : 66 / innerHeight }) : { left: (body.classList.contains('side') ? 352 : 236) / innerWidth, top: 70 / innerHeight, bottom: 78 / innerHeight, right: 20 / innerWidth });

function tray() {
  const word = $('find').value.trim().toLowerCase(), hits = LIST.filter((p) => !word || `${p.name} ${p.about} ${p.group}`.toLowerCase().includes(word)), groups = [...new Set(hits.map((p) => p.group))];
  $('tray').replaceChildren(...groups.flatMap((g) => [el('h2', { textContent: g }), el('div', { className: 'row' }, ...hits.filter((p) => p.group === g).map((p) => { const b = el('button', { title: p.about, onclick: () => (tool?.type === p.type ? cancel() : place(p.type)) }, el('img', { src: `assets/parts/${p.type}.png`, alt: '', onerror() { this.onerror = null; this.src = stage.portraits([p])[p.type]; } }), el('span', { textContent: p.name }), p.chip ? el('small', { textContent: p.about }) : null); b.dataset.type = p.type; b.setAttribute('aria-pressed', false); return b; }))]), ...(hits.length ? [] : [el('p', { textContent: 'No part by that name.' })]));
}
function closeMenu() { $('menu').hidden = true; $('files').setAttribute('aria-expanded', false); }
$('files').onclick = () => {
  if (!$('menu').hidden) return closeMenu(); const item = (t, s, f) => el('button', { onclick: () => { closeMenu(); f(); } }, el('span', { textContent: t }), s ? el('small', { textContent: s }) : null), saved = Keep.list();
  const ex = (mine, group = 'Examples') => EXAMPLES.filter((e) => !!e.mine === mine && (e.group || 'Examples') === group).map((e) => item(e.name, e.about, () => load(e.build())));
  $('menu').replaceChildren(bar('Open', 'the menu', closeMenu), item('New bench', 'An empty breadboard', () => load(M.newBench())), item('Open a file', 'A bench you saved to this device', () => $('file').click()), item('Save to a file', '', () => download(`${safeName(app.doc.name)}.json`, new Blob([JSON.stringify(app.doc)], { type: 'application/json' }))), item('Back up all my work', 'Every saved bench and drawing, in one file. To restore, use Open a file', backUp), item('Save a picture', 'What you see now, as a PNG', shot), item('Lay all wires flat', 'Neat jumpers along the board (T)', app.tidy), item(app.doc.real ? 'Use perfect parts' : 'Use real-world parts', app.doc.real ? 'Every part exactly its label, every meter exact' : 'Parts and meters slightly off, as in the lab', () => app.setReal(app.doc.real ? 0 : newSeed())), ...(app.doc.real ? [item('Swap for a new set of parts', 'Same labels, different errors', () => app.setReal(newSeed()))] : []),
    ...(small.matches ? [item('Share link', '', share)] : []), ...(saved.length ? [el('h2', { textContent: 'Saved' }), ...saved.map((s) => el('div', { className: 'pair' }, item(s.name, new Date(s.when).toLocaleDateString(), () => { open(s.doc); if (app.doc.name === s.name) savedAs = s.name; }), el('button', { textContent: 'Delete', ariaLabel: `Delete ${s.name}`, onclick: (e) => { e.stopPropagation(); const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Delete for good?'; return; } Keep.forget(s.name); if (savedAs === s.name) savedAs = null; closeMenu(); toast(`Deleted ${s.name}.`); } })))] : []), el('h2', { textContent: 'Guided labs' }), ...labMenu(item, load), el('h2', { textContent: 'Your labs, already wired' }), ...ex(true), ...[...new Set(EXAMPLES.filter((e) => !e.mine).map((e) => e.group || 'Examples'))].flatMap((g) => [el('h2', { textContent: g }), ...ex(false, g)]));
  $('menu').hidden = false; $('files').setAttribute('aria-expanded', true);
};
function backUp() { const b = makeBackup(), n = b.benches.length + b.drawings.length; download(`circuit-lab-backup-${new Date().toISOString().slice(0, 10)}.json`, new Blob([JSON.stringify(b)], { type: 'application/json' })); toast(`Backed up ${n} ${n === 1 ? 'thing' : 'things'}. Keep the file somewhere safe.`); }
function restore(raw) { try { const r = restoreBackup(raw, { bench: (d) => M.readBench(d, PARTS), drawing: (d) => readDoc(d, PAPER_PARTS) }); toast(`${r.added ? `Restored ${r.added}. They’re under Open, here and in the blueprint.` : 'Everything in that backup is already here.'}${r.bad ? ` ${r.bad} couldn’t be read.` : ''}`); } catch { toast('This browser’s storage is full, so the backup couldn’t be restored.'); } }
function open(raw) { if (isBackup(raw)) return restore(raw); const was = app.doc; let d; try { d = M.readBench(raw, PARTS); load(d); } catch (e) { if (d) { console.error(e); load(was); } toast(e.message.startsWith('This file') ? e.message : 'This file can’t be opened: it isn’t a Circuit Lab bench.'); } }
$('file').onchange = async () => { const f = $('file').files[0]; $('file').value = ''; if (!f) return; if (f.size > MOST_FILE) return toast('This file is too big to be a bench or a backup.'); let raw = null; try { raw = JSON.parse(await f.text()); } catch { /* open() explains */ } open(raw); };
// Saving never quietly replaces another saved bench that happens to share the name
let savedAs = null; app.savedAs = () => savedAs;
$('save').onclick = () => {
  protect(); const name = app.doc.name, clash = Keep.has(name) && savedAs !== name, doc = clash ? { ...structuredClone(app.doc), name: Keep.freeName(name) } : app.doc;
  if (!Keep.save(doc)) return toast('This browser won’t store it. Use Open, then Save to a file.');
  savedAs = doc.name; if (!clash) return toast(`Saved ${name} in this browser.`);
  commit(doc); note(`Saved as ${doc.name}, because another bench is already saved as ${name}.`, false, [`Replace ${name} instead`, () => { const back = { ...structuredClone(app.doc), name }; Keep.forget(doc.name); Keep.save(back); savedAs = name; commit(back); note(); toast(`Replaced the saved ${name}.`); }]);
};
async function share() { try { const url = `${location.origin}${location.pathname}#b=${await Keep.pack(app.doc)}`; if (small.matches && navigator.share) await navigator.share({ title: app.doc.name, url }); else { await navigator.clipboard.writeText(url); toast('Link copied. The whole bench is inside it.'); } } catch (e) { if (e.message === 'too big') toast('This bench is too big for a link. Use Open, then Save to a file.'); else if (e.name !== 'AbortError') toast('Couldn’t copy a link here. Use Open, then Save to a file.'); } }
$('share').onclick = share; app.setReal = (seed) => { const n = structuredClone(app.doc), was = !!n.real; if (seed) n.real = seed; else delete n.real; commit(n); toast(seed ? (was ? 'New set of parts, each off by a different amount.' : 'Real-world parts are on. Click a part to see how far off it is.') : 'Parts and meters are perfect again.'); };
$('real').onclick = () => app.setReal(0);
app.schematic = (report, taken) => {
  try { const { doc, notes } = toSchematic(report ? { ...app.doc, report } : app.doc, PARTS, BENCH_LIBRARY, runner.results, (p) => runner.volts(p));
    if (taken && doc.report) { const cols = doc.report.cols, t = readings(drawnNet(doc, PAPER_PARTS).netlist, PAPER_PARTS, { source: doc.report.source, values: taken.supply, cols }), by = (list) => Object.fromEntries(cols.map((c, k) => [c.key, list(k)])); Object.assign(doc.report, { from: 'bench', compare: true, bench: { supply: taken.supply, raw: by((k) => taken.rows.map((r) => r[k])), theory: by((k) => t.raw[k]) } }); }
    localStorage.setItem('circuit-lab.from-bench', JSON.stringify({ doc, notes, report: !!report })); visit('blueprint.html'); } catch (e) { toast(e.name === 'QuotaExceededError' ? 'This browser’s storage is full, so the drawing couldn’t be passed on.' : e.message); }
};
$('draw').onclick = () => app.schematic();
app.preview = preview; $('check').onclick = () => { $('check').setAttribute('aria-pressed', side.toggleCheck()); if (small.matches) body.classList.remove('parts'); };
function shot() { stage.rings([]); stage.dirty = true; stage.render(0); view.toBlob((b) => b && download(`${safeName(app.doc.name)}.png`, b)); }

addEventListener('keydown', (e) => {
  if (e.target.matches?.('input, select, textarea')) return; const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && k === 'z') { e.preventDefault(); return e.shiftKey ? step(future, past) : step(past, future); } if (ctrl && k === 'y') { e.preventDefault(); return step(future, past); } if (ctrl && k === 's') { e.preventDefault(); return $('save').click(); } if (ctrl && k === 'd') { e.preventDefault(); if (group.length) return app.copyAll(group); const q = M.find(app.doc, picked); return q && q.type !== 'board' && app.duplicate(picked); } if (ctrl && k === 'a') { e.preventDefault(); return select([...app.doc.items, ...app.doc.wires].map((q) => q.id)); } if (ctrl && k === 'c' && chosen().length) { clip = chosen(); return toast(`Copied ${clip.length} ${clip.length > 1 ? 'things' : 'thing'}. Ctrl+V pastes.`); } if (ctrl && k === 'v' && clip) { e.preventDefault(); const c = clip.filter((id) => M.find(app.doc, id) || app.doc.wires.some((w) => w.id === id)); return c.length ? app.copyAll(c) : toast('What you copied isn’t on the bench any more.'); } if (ctrl || e.altKey) return;
  if (k === 'escape') { closeMenu(); endDrag(true); down = null; $('box').hidden = true; if (tool) cancel(); else if (selecting) $('select').click(); else pick(null); } else if ((k === 'delete' || k === 'backspace') && chosen().length) group.length ? app.removeAll(group) : app.remove(picked); else if (k.startsWith('arrow') && chosen().length) { e.preventDefault(); nudge(...{ arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]); } else if (k === 'r') { if (tool?.kind === 'place') { tool.rot = (tool.rot + 1) & 3; tool.key = ''; if (tool.at) aimPart(...tool.at); } else if (picked && M.find(app.doc, picked)) app.turn(picked); } else if (k === 'w') wireTool(); else if (k === 's') $('select').click(); else if (k === 't') app.tidy(); else if (k === 'c') $('current').click(); else if (k === 'x') $('xray').click(); else if (k === 'l') $('dark').click(); else if (k === 'h') $('home').click(); else if (k === 'f') $('check').click(); else if (k === ' ' && !e.target.matches('button, a')) { e.preventDefault(); $('play').click(); }
});

// ---- the loop ----
let was = performance.now(), slow = 0, frames = 0;
let blind = false; function resize() { if (!innerWidth || !innerHeight) { blind = true; return stage.size(800, 600); } stage.size(innerWidth, innerHeight); if (blind) { blind = false; near = false; fit(true); } } // some browsers start a tab with no size
addEventListener('resize', resize);
function frame(now) { // steps time on by hand in tests: lab.frame(ms)
  const dt = Math.max(0, Math.min(0.1, (now - was) / 1000 || 0.016)); was = now; runner.tick(dt, small.matches ? 7 : 9); trouble(); noises(); if (!$('toast').hidden) placeToast(); stage.live(runner, dt); const drew = stage.render(dt); panel.tick(now / 1000);
  if (drew && !app.still) { frames++; slow = slow * 0.95 + dt * 0.05; if (frames > 25 && slow > 0.034) { frames = 0; if (stage.fine) stage.fine = false; else if (stage.ratio > 1.25) stage.ratio = 1.25; else stage.plain(); resize(); } } // drop the glow, then the sharpness, if this device can't keep up
}
app.where = (d, q) => M.where(d, q, PARTS); app.V = V3; app.frame = frame; app.commit = commit; app.load = load; app.pick = pick; app.examples = EXAMPLES;
const loop = (t) => { try { if (!app.still) frame(t); } catch (e) { console.error(e); window.boot?.crash(e); return; } requestAnimationFrame(loop); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function start() {
  resize(); const link = location.hash.startsWith('#b='); let doc = null;
  if (link) { try { doc = M.readBench(await Keep.unpack(location.hash.slice(3)), PARTS); history.replaceState(history.state, '', location.pathname); } catch { toast('That link is damaged, so its bench couldn’t be opened.'); } }
  if (!doc) { const l = Keep.last(); if (l) { try { doc = M.readBench(l, PARTS); } catch { /* start fresh */ } } } await Promise.race([document.fonts.load('600 20px "Lab Text"').catch(() => {}), wait(1500)]);
  tray(); $('find').oninput = tray;
  window.boot?.step('Placing the parts'); await wait(0);
  try { load(doc || EXAMPLES[0].build()); } catch (e) { if (!doc) throw e; console.error(e); load(EXAMPLES[0].build()); toast('Your last bench couldn’t be shown, so here is an example instead.'); }
  // Graphics programs are built in the background where the browser can, so the page keeps responding
  window.boot?.step('Warming up the graphics'); await wait(30); await Promise.race([stage.warm(), wait(12000)]); resize(); near = false; fit(true); app.ready = true;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || app.still; // the lights come up as you walk in, unless motion is off
  if (!calm) { stage.room.power(true, true); body.classList.add('waking'); const wake = () => { if (!body.classList.contains('waking')) return; body.classList.add('awake'); body.classList.remove('waking'); }; setTimeout(wake, 750); addEventListener('pointerdown', wake, { once: true }); addEventListener('keydown', wake, { once: true }); }
  frame(performance.now()); window.boot?.ready(); requestAnimationFrame(loop);
}
// What the phone's back swipe closes, before it leaves the bench
arrive(); $('blueprint').onclick = (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); visit('blueprint.html'); };
backstep(() => [
  !side.checking && !!app.doc.lab && !$('side').hidden && { key: 'lab', close() { side.leave(); toast('Left the lab. Undo brings the guide back.'); } },
  body.classList.contains('parts') && { key: 'parts', close: () => $('partsBtn').click() },
  side.checking && { key: 'check', close: () => $('check').click() },
  selecting && { key: 'select', close: () => $('select').click() },
  tool && { key: 'tool', close: cancel },
  chosen().length > 0 && { key: 'chosen', close: () => pick(null) },
  !$('menu').hidden && { key: 'menu', close: closeMenu },
].filter(Boolean));
start();
if ('serviceWorker' in navigator) {
  let had = !!navigator.serviceWorker.controller; // everything is saved as you go, so reloading loses only the undo steps
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) { had = true; return; } if (!past.length) return location.reload(); $('update').hidden = false; });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { r.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {});
}
$('update').onclick = () => location.reload();

// On a short screen the keyboard leaves little room, so the dock gets out of the way while a box is being typed in.
{ const typing = (e) => e.target.matches?.('input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]), textarea'), short = () => (visualViewport?.height ?? innerHeight) < 420;
  const set = () => document.body.classList.toggle('typing', short() && typing({ target: document.activeElement }));
  addEventListener('focusin', set); addEventListener('focusout', () => setTimeout(set)); visualViewport?.addEventListener('resize', set); addEventListener('resize', set); }

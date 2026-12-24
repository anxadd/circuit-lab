// Ties the pieces together: drawing, engine, results, saving.
import { LIBRARY, PARTS, LOGIC_PARTS } from './parts/index.js';
import { LogicSim, truthTable, show } from './logic/sim.js';
import { LogicPanel } from './output/logic-panel.js';
import { parseValue, format } from './parts/units.js';
import { solveDC, solvePhasor, sweep, vary, timeRun } from './engine/index.js';
import * as C from './engine/complex.js';
import { emptyDoc, addPart, addWire, relocate, removePart, removeWire, rename, toNetlist, readDoc, History } from './editor/document.js';
import { route } from './editor/router.js';
import { UNIT, pinsOf, boxOf, boxDef, key } from './editor/geometry.js';
import { sheet, symbol, bounds, sheetImage, SHEET_CSS } from './editor/view.js';
import { Flow, voltageColour } from './editor/flow.js';
import { setScreen } from './output/theme.js';
import { attachInput } from './editor/input.js';
import { EXAMPLES } from './editor/examples.js';
import * as store from './editor/storage.js';
import { protect } from './output/backup.js';
import { bar, closeButton } from './output/closer.js';
import { backstep, visit, goUp, arrive } from './output/backstep.js';
import { Panel } from './output/panel.js';
import { readTrace, traceList } from './output/traces.js';
import { download, safeName, svgImage, fontCSS } from './output/files.js';
import { openReport } from './output/report-dialog.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const svg = $('sheet');
document.head.append(el('style', { textContent: SHEET_CSS.replace(/^text\{/m, ':where(#sheet,#palette) text{') }));

const app = {
  library: LIBRARY, history: null, view: { x: 0, y: 0, k: 1 },
  selected: null, armed: null, wireFrom: null, dragDoc: null, ghost: null, draft: null, target: null,
  result: null, bad: [], running: null,
  get doc() { return this.history.doc; },
  get logic() { return this.doc.kind === 'logic'; },

  // ---- drawing and view ----
  refresh() {
    const doc = this.dragDoc || this.doc, dc = this.result?.kind === 'dc', now = !this.dragDoc && this.present();
    $('ink').innerHTML = sheet(doc, LIBRARY, {
      selected: this.selected, bad: this.bad, ghost: this.ghost, draft: this.draft, target: this.target,
      readings: this.readings(), nodeAt: this.nodeAt, results: now ? now.parts : null,
      wireColour: now ? (w) => voltageColour(now.nodes[this.nodeAt(...w[0])] || 0, now.volts, this.blueprint) : null,
      ...this.logicLook(),
      nodes: dc ? Object.fromEntries(Object.entries(this.result.nodes).map(([n, v]) => [n, `${n}  ${format(v, 'V')}`])) : null,
    });
    if (now) this.flow.show(doc, LIBRARY, now.parts, now.amps); else this.flow.hide();
    this.plate(now);
    svg.classList.toggle('placing', !!this.armed); svg.classList.toggle('wiring', !!this.wireFrom);
  },
  // How a running logic circuit looks: parts with their values, wires by level.
  logicLook() {
    if (!this.sim || this.dragDoc) return {};
    const at = new Map(this.sim.nets.map((n) => [n.name, n.value]));
    return { live: this.sim.state(), level: (w) => { const v = at.get(this.nodeAt(...w[0])); return v === 1 ? 'one' : v === 0 ? 'zero' : 'unknown'; } };
  },
  // What the circuit is doing right now: the DC answer, or one moment of a
  // Time run. `volts` and `amps` are the largest in the result, for scaling.
  present() {
    const r = this.result;
    if (!r || (r.kind !== 'dc' && !(r.kind === 'time' && this.moment))) return null;
    if (this.sized !== r) {
      this.sized = r; const big = (m, v) => (Array.isArray(v) ? v.reduce(big, m) : Math.max(m, Math.abs(v) || 0));
      this.volts = Object.values(r.nodes).reduce(big, 0); this.amps = Object.values(r.parts).reduce((m, p) => big(m, p.pinI), 0);
    }
    return { ...(r.kind === 'dc' ? r : this.moment), volts: this.volts, amps: this.amps };
  },
  showMoment(t) {
    const r = this.result;
    if (r?.kind !== 'time') return;
    let a = 0, b = r.t.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (r.t[m] <= t) a = m; else b = m; }
    const f = r.t[b] === r.t[a] ? 1 : (t - r.t[a]) / (r.t[b] - r.t[a]), at = (y) => (y ? y[a] + (y[b] - y[a]) * f : 0);
    this.moment = { t, nodes: Object.fromEntries(Object.entries(r.nodes).map(([k, y]) => [k, at(y)])), parts: Object.fromEntries(Object.entries(r.parts).map(([k, p]) => [k, { v: at(p.v), i: at(p.i), pinV: p.pinV.map(at), pinI: p.pinI.map(at), extra: p.extra?.map(at), wired: p.wired }])) };
    this.refresh();
  },
  // Plays the run over about 8 seconds, on the graph and the circuit together.
  startReplay() {
    const r = this.result; if (r?.kind !== 'time') return;
    const end = r.t.at(-1), from = this.moment && this.moment.t < end * 0.98 ? this.moment.t / end : 0, job = (this.replay = { began: performance.now() - from * 8000, last: 0 });
    const step = (now) => {
      if (this.replay !== job) return;
      const f = Math.max(0, now - job.began) / 8000;
      if (now - job.last > 30) { job.last = now; const t = Math.min(1, f) * end; this.showMoment(t); this.panel.mark(t); }
      if (f >= 1) return this.pauseReplay();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step); this.replayLabel();
  },
  pauseReplay() { this.replay = null; this.replayLabel(); },
  replayLabel() { const b = $('replay'); if (b) b.textContent = this.replay ? 'Pause' : 'Replay'; },

  // The plate in the corner, like the title block on a real drawing. It says
  // what the colours and dots mean.
  plate(now) {
    const p = $('plate'), name = this.doc.name, kind = this.logic ? 'Logic' : { dc: 'DC', time: 'Time', phasor: 'Phasor', sweep: 'Sweep', vary: 'Vary' }[this.doc.run.mode];
    const rows = [['name', name]];
    if (now) {
      const lo = Math.min(0, ...Object.values(this.result.nodes).flatMap((y) => (Array.isArray(y) ? [Math.min(...y.filter((_, k) => k % 7 === 0))] : [y])));
      rows.push(['scale', `linear-gradient(90deg, ${[lo < -1e-6 * now.volts ? -now.volts : 0, 0, now.volts].map((v) => voltageColour(v, now.volts, this.blueprint)).join(',')})`, lo < -1e-6 * now.volts ? `−${format(now.volts, 'V', 3)}` : '0 V', format(now.volts, 'V', 3)]);
      rows.push(['say', `Fastest dots: ${format(now.amps, 'A', 3)}`]);
      if (this.moment) rows.push(['clock', `t = ${format(this.moment.t, 's', 4)}`]);
    } else rows.push(['say', `${kind} drawing, ${this.doc.parts.length} parts`]);
    const text = JSON.stringify(rows); if (p.dataset.text === text) return; p.dataset.text = text;
    p.replaceChildren(...rows.map(([k, a, b, c]) => { const d = el('div', { className: k }); if (k === 'scale') { const bar = el('i'); bar.style.background = a; d.append(b, bar, c); } else d.textContent = a; return d; }));
    this.placePlate();
  },
  // Keep the plate off the circuit: use the emptiest corner, and shrink to one
  // line if every corner is busy.
  placePlate() {
    const p = $('plate'), r = svg.getBoundingClientRect(), v = this.view;
    if (!r.width) return;
    const boxes = this.doc.parts.map((q) => { const b = boxOf(q, LIBRARY[q.type]), tall = b[3] - b[1] > b[2] - b[0]; return [b[0] - 0.3, b[1] - 1, b[2] + (tall ? 3 : 0.3), b[3] + 1]; });
    for (const w of this.doc.wires) for (let k = 1; k < w.length; k++) boxes.push([Math.min(w[k - 1][0], w[k][0]) - 0.3, Math.min(w[k - 1][1], w[k][1]) - 0.3, Math.max(w[k - 1][0], w[k][0]) + 0.3, Math.max(w[k - 1][1], w[k][1]) + 0.3]);
    const px = boxes.map(([a, b, c, d]) => [(a * UNIT - v.x) * v.k, (b * UNIT - v.y) * v.k, (c * UNIT - v.x) * v.k, (d * UNIT - v.y) * v.k]);
    const covers = (x, y, w, h) => px.reduce((s, [a, b, c, d]) => s + Math.max(0, Math.min(x + w, c) - Math.max(x, a)) * Math.max(0, Math.min(y + h, d) - Math.max(y, b)), 0);
    const m = innerWidth <= 760 || innerHeight <= 500 ? 7 : 12;
    for (const small of [false, true]) {
      p.classList.toggle('small', small);
      const w = p.offsetWidth, h = p.offsetHeight, at = [['right', 'bottom', r.width - w - m, r.height - h - m], ['left', 'bottom', m, r.height - h - m], ['right', 'top', r.width - w - m, m], ['left', 'top', m, m]].map((c) => [covers(c[2], c[3], w, h), ...c]).sort((a, b) => a[0] - b[0])[0];
      for (const s of ['left', 'right', 'top', 'bottom']) p.style[s] = s === at[1] || s === at[2] ? `${m}px` : 'auto';
      if (at[0] < 1) return;
    }
  },
  look(blueprint) {
    this.blueprint = blueprint; setScreen(blueprint);
    document.documentElement.classList.toggle('blue', blueprint);
    document.querySelector('meta[name=theme-color]').content = blueprint ? '#051433' : '#0F4A3C';
    try { localStorage.setItem('circuit-lab.look', blueprint ? 'blueprint' : 'paper'); } catch { /* only a preference */ }
    if (this.history) { this.refresh(); if (this.result) this.panel.render(); }
  },

  readings() {
    const r = this.result?.kind === 'time' && this.moment ? { kind: 'dc', parts: this.moment.parts } : this.result;
    if (!r || (r.kind !== 'dc' && r.kind !== 'phasor')) return null;
    const out = {};
    for (const t of traceList(this.doc, LIBRARY)) {
      if (!t.meter) continue;
      const v = readTrace(t, r.parts);
      if (v == null) continue;
      const m = C.abs(v) * (this.doc.run.peak ? 1 : Math.SQRT1_2);
      const s = r.kind === 'dc' ? format(v, t.unit) : `${format(m, t.unit)}${m > 1e-15 ? ` ∠ ${format(Math.abs(C.deg(v)) < 1e-9 ? 0 : C.deg(v), '°', 3)}` : ''}`;
      (out[t.id] ||= []).push(t.probe.name ? `${t.probe.name}: ${s}` : s);
    }
    return out;
  },
  clampZoom: (k) => Math.max(0.25, Math.min(4, k)),
  setView(v) {
    this.view = v;
    const { width: w, height: h } = svg.getBoundingClientRect();
    if (!w || !h) return;
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${w / v.k} ${h / v.k}`);
    const p = $('paper'), x = Math.floor(v.x / 100) * 100 - 100, y = Math.floor(v.y / 100) * 100 - 100;
    for (const [a, b] of [['x', x], ['y', y], ['width', w / v.k + 300], ['height', h / v.k + 300]]) p.setAttribute(a, b);
    clearTimeout(this.plateTimer); this.plateTimer = setTimeout(() => this.placePlate(), 120);
  },
  fit() {
    const r = svg.getBoundingClientRect(), b = bounds(this.doc, LIBRARY);
    if (!b) return this.setView({ k: 1, x: -r.width / 2, y: -r.height / 2 });
    const k = Math.min(1.6, (r.width - 24) / (b[2] - b[0]), (r.height - 24) / (b[3] - b[1]));
    const z = this.clampZoom(k);
    this.setView({ k: z, x: (b[0] + b[2]) / 2 - r.width / 2 / z, y: (b[1] + b[3]) / 2 - r.height / 2 / z });
  },

  // ---- changing the circuit ----
  commit(doc) {
    this.stop();
    if (this.history.commit(doc)) { this.clearResults(true); this.autosave(); }
    this.update();
  },
  autosave() {
    if (!store.autosave(this.doc) && !this.warned) { this.warned = true; this.toast("This browser won't let the app save here. Use Save as file from the menu."); }
  },
  update() {
    if (this.selected?.part && !this.doc.parts.some((p) => p.id === this.selected.part)) this.selected = null;
    if (this.selected?.wire != null && !this.doc.wires[this.selected.wire]) this.selected = null;
    $('undo').disabled = !this.history.past.length; $('redo').disabled = !this.history.future.length;
    if (document.activeElement !== $('name')) $('name').value = this.doc.name;
    this.nodeAt = toNetlist(this.doc, LIBRARY).nodeAt;
    this.inspector(); this.runbar(); this.refresh();
  },
  load(doc) {
    this.stop();
    if (this.history) this.history.reset(doc); else this.history = new History(doc);
    this.selected = null; this.disarm(); this.clearResults(true); this.message(null);
    this.palette(); this.autosave(); this.update(); this.fit();
  },
  step(which) {
    const { run, traces, name, report } = this.doc;
    this.stop();
    if (!this.history[which]()) return;
    const ids = new Set(this.doc.parts.map((p) => p.id));
    this.history.doc = { ...this.doc, name, ...(report ? { report } : {}), run: { ...run, source: ids.has(run.source) ? run.source : null }, traces: traces && traces.map((t) => (t && ids.has(t.split(':')[0]) ? t : null)) };
    this.disarm(); this.clearResults(true); this.autosave(); this.update();
  },

  // ---- actions from the sheet ----
  arm(type, from) {
    if (!from && this.armed?.type === type) return this.disarm();
    const def = LIBRARY[type], rot = from ? from.rot : 0;
    this.wireFrom = this.draft = null; this.selected = null;
    this.armed = { type, rot, params: from ? { ...from.params } : Object.fromEntries(def.params.map((s) => [s.key, s.default])) };
    this.message(`Tap the sheet to place the ${def.name.toLowerCase()}.`, 'hint'); this.palette(); this.update();
  },
  disarm() {
    const was = this.armed || this.wireFrom;
    this.armed = this.ghost = this.wireFrom = this.draft = this.target = null;
    if (was) { if (this.hinting) this.message(null); this.palette(); if (this.history) this.refresh(); }
  },
  showGhost(at) {
    if (!this.armed || !at) { if (this.ghost) { this.ghost = null; this.refresh(); } return; }
    if (this.ghost && this.ghost.x === at[0] && this.ghost.y === at[1] && this.ghost.rot === this.armed.rot) return;
    this.ghost = { ...this.armed, x: at[0], y: at[1] }; this.refresh();
  },
  showTarget(at) {
    if (String(at) === String(this.target)) return;
    this.target = at; this.refresh();
  },
  place([x, y], again) {
    const { type, rot, params } = this.armed, def = LIBRARY[type], pins = pinsOf({ x, y, rot }, def).map((p) => key(...p));
    for (const p of this.doc.parts) {
      const other = pinsOf(p, LIBRARY[p.type]).map((q) => key(...q));
      if (pins.length > 1 && other.length === pins.length && pins.every((k) => other.includes(k))) return this.toast(`${p.id} is already there.`);
    }
    const r = addPart(this.doc, LIBRARY, type, x, y, rot, params);
    this.ghost = null;
    if (!again) { this.disarm(); this.selected = { part: r.id }; }
    this.commit(r.doc);
  },
  select(s) {
    // While logic runs, tapping a switch flips it.
    if (this.sim && s?.part && LIBRARY[this.doc.parts.find((p) => p.id === s.part).type].toggles) return this.logicDo(() => this.sim.toggle(s.part));
    this.selected = s; this.update();
  },
  startWire(at) {
    this.selected = null; this.wireFrom = at; this.target = at;
    this.message('Tap where the wire should end.', 'hint'); this.update();
  },
  previewWire(from, to) {
    const same = key(...from) === key(...to.at), pts = same ? null : route(this.doc, LIBRARY, from, to.at);
    this.draft = same ? null : pts ? { pts, ok: true } : { pts: [from, to.at], ok: false };
    this.target = to.joins ? to.at : null; this.refresh();
  },
  finishWire(from, to, tapping) {
    this.draft = this.target = null;
    if (key(...from) === key(...to.at)) return this.disarm(), this.update();
    const next = addWire(this.doc, LIBRARY, from, to.at);
    if (!next) { this.toast('No clear path there. Make some room, or draw it in shorter pieces.'); return this.refresh(); }
    if (tapping && !to.joins) { this.wireFrom = to.at; this.target = to.at; this.message('Tap the next corner, or the end point.', 'hint'); } else this.disarm();
    this.commit(next);
  },
  previewMove(id, x, y) {
    const now = (this.dragDoc || this.doc).parts.find((p) => p.id === id);
    if (now.x === x && now.y === y && !this.stuck) return;
    const next = relocate(this.doc, LIBRARY, id, { x, y });
    this.stuck = !next; if (next) this.dragDoc = next;
    this.selected = { part: id }; this.refresh();
  },
  finishMove() {
    const d = this.dragDoc; this.dragDoc = null;
    if (this.stuck) this.toast('There was no room for the wires there, so it stopped short.');
    this.stuck = false;
    if (d) this.commit(d); else this.update();
  },
  cancelDrag() { this.dragDoc = this.draft = this.target = null; this.stuck = false; this.refresh(); },
  rotate() {
    if (this.armed) { this.armed.rot = (this.armed.rot + 1) & 3; if (this.ghost) { this.ghost.rot = this.armed.rot; this.refresh(); } return; }
    const id = this.selected?.part, p = id && this.doc.parts.find((q) => q.id === id);
    if (!p) return;
    const next = relocate(this.doc, LIBRARY, id, { rot: (p.rot + 1) & 3 });
    if (!next) return this.toast('No room to turn it here. Move it somewhere clearer first.');
    this.commit(next);
  },
  duplicate() { const p = this.doc.parts.find((q) => q.id === this.selected?.part); if (p) this.arm(p.type, p); },
  remove() {
    if (!this.selected) return;
    const s = this.selected; this.selected = null;
    this.commit(s.part ? removePart(this.doc, LIBRARY, s.part) : removeWire(this.doc, LIBRARY, s.wire));
  },
  partIsSource: (id) => !!LIBRARY[app.doc.parts.find((p) => p.id === id)?.type]?.phasor,
  sourceUnit: (id) => (LIBRARY[app.doc.parts.find((p) => p.id === id).type].links({}, 'ac')[0].kind === 'voltage' ? 'V' : 'A'),

  // ---- side panels ----
  palette() {
    const list = this.history && this.logic ? LOGIC_PARTS : PARTS, groups = [...new Set(list.map((p) => p.group))], kind = list === PARTS ? 'circuit' : 'logic';
    if ($('palette').dataset.kind !== kind) {
      $('palette').dataset.kind = kind; $('palette').replaceChildren();
      // Phones show one group at a time, chosen here. Laptops show them all.
      this.group = groups.includes(this.group) ? this.group : groups[0];
      const pick = el('select', { ariaLabel: 'Kind of part' }, ...groups.map((g) => el('option', { value: g, textContent: g })));
      pick.value = this.group;
      pick.onchange = () => { this.group = pick.value; this.palette(); $('palette').scrollTo(0, 0); };
      $('palette').append(pick);
      for (const g of groups) {
        const box = el('div', { className: 'group' }, el('h2', { textContent: g })); box.dataset.group = g;
        for (const def of list.filter((p) => p.group === g)) {
          const params = Object.fromEntries(def.params.map((s) => [s.key, s.default])), [a, b, c, d] = boxDef(def, params).map((v) => v * UNIT);
          const btn = el('button'); btn.dataset.type = def.type;
          btn.innerHTML = `${def.thumb || `<svg viewBox="${a - 3} ${b - 3} ${c - a + 6} ${d - b + 6}" aria-hidden="true">${symbol(def, params)}</svg>`}<span>${def.name}</span>`;
          btn.onclick = () => this.arm(def.type);
          box.append(btn);
        }
        $('palette').append(box);
      }
    }
    for (const b of $('palette').querySelectorAll('.group')) b.classList.toggle('off', this.group !== b.dataset.group);
    for (const b of $('palette').querySelectorAll('button')) b.setAttribute('aria-pressed', this.armed?.type === b.dataset.type);
  },

  // One labelled input. `apply` returns a reason if the value isn't allowed.
  field(spec, value, apply) {
    const id = `f-${spec.key}`, box = el('div', { className: 'field' }, el('label', { htmlFor: id, textContent: spec.label }));
    if (spec.choices) {
      const s = el('select', { id }, ...spec.choices.map(([v, t]) => el('option', { value: v, textContent: t })));
      s.value = value; s.onchange = () => apply(s.value); box.append(s); return box;
    }
    const shown = spec.text ? value : value == null ? '' : format(value, spec.unit, 8);
    const input = el('input', { id, value: shown, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
    if (spec.text) input.maxLength = 10;
    const why = el('p', { className: 'why', hidden: true, id: `${id}-why` });
    input.setAttribute('aria-describedby', why.id);
    const commit = () => {
      if (input.value === shown) { why.hidden = true; input.removeAttribute('aria-invalid'); return; }
      let v = input.value.trim(), bad = null;
      if (!spec.text) {
        v = parseValue(v, spec.unit);
        if (v == null) bad = `Type a number, like ${spec.unit === 'F' ? '10u' : spec.unit === 'H' ? '10m' : '4.7k'}.`;
        else if (spec.positive && !(v > 0)) bad = `Must be more than zero.${spec.zeroHint ? ' ' + spec.zeroHint : ''}`;
        else if (spec.whole && !Number.isInteger(v)) bad = 'Must be a whole number.';
        else if (spec.min != null && v < spec.min) bad = `Can't be below ${spec.min}.`;
        else if (spec.max != null && v > spec.max) bad = `Can't be above ${spec.max}.`;
      }
      bad ||= apply(v);
      why.hidden = !bad; if (bad) { why.textContent = bad; input.setAttribute('aria-invalid', 'true'); }
    };
    input.onchange = commit;
    input.onkeydown = (e) => { if (e.key === 'Enter') { input.blur(); } e.stopPropagation(); };
    input.onfocus = () => input.select();
    box.append(input, why);
    if (spec.hint) box.append(el('p', { className: 'hint', textContent: spec.hint }));
    return box;
  },

  inspector() {
    const box = $('inspector'), s = this.selected;
    $('app').className = `${s ? 'picked' : 'idle'}${this.result ? ' solved' : ''}`;
    const buttons = (turnable) => {
      const row = el('div', { className: 'actions' });
      if (turnable) row.append(el('button', { textContent: 'Rotate', title: 'R', onclick: () => this.rotate() }), el('button', { textContent: 'Copy', title: 'Ctrl+D', onclick: () => this.duplicate() }));
      row.append(el('button', { textContent: 'Delete', title: 'Delete', onclick: () => this.remove() }));
      return row;
    };
    const facts = (pairs) => { const dl = el('dl'); for (const [k, v] of pairs) dl.append(el('dt', { textContent: k }), el('dd', { textContent: v })); return dl; };
    if (!s) {
      box.replaceChildren(el('ul', {}, ...['Pick a part, then tap the sheet to place it.', 'Drag from the end of a part to draw a wire. You can start or end on another wire too.', 'Drag a part to move it. Its wires follow.', 'Drop a part onto a wire to put it in series.', 'Keys: R rotates, Ctrl+D copies, Delete removes, Ctrl+Z undoes, Ctrl+Enter runs.', ...(this.logic ? ['Green wires are 1, dark wires are 0, dashed grey wires are unknown.'] : [])].map((t) => el('li', { textContent: t }))));
      return;
    }
    if (s.wire != null) {
      const n = this.nodeAt(...this.doc.wires[s.wire][0]), v = this.result?.kind === 'dc' ? this.result.nodes[n] : null;
      box.replaceChildren(bar('Wire', 'this card', () => this.select(null)), buttons(false), facts([...(this.logic ? (this.sim ? [['Value', show(this.sim.nets.find((x) => x.name === n)?.value)]] : []) : [['Node', n === '0' ? 'ground' : n]]), ...(v != null ? [['Voltage', format(v, 'V')]] : [])]));
      return;
    }
    const p = this.doc.parts.find((q) => q.id === s.part), def = LIBRARY[p.type], r = this.result?.kind === 'dc' && this.result.parts[p.id];
    const kids = [bar(def.name, 'this card', () => this.select(null)), buttons(true)];
    if (!def.isGround) kids.push(this.field({ key: 'id', label: 'Name', text: true }, p.id, (v) => {
      if (!/^[A-Za-z0-9_]{1,10}$/.test(v)) return 'Use 1 to 10 letters, numbers or _.';
      if (this.doc.parts.some((q) => q.id === v && q !== p)) return `${v} is already used.`;
      this.selected = { part: v }; this.commit(rename(this.doc, p.id, v)); return null;
    }));
    for (const spec of def.params) {
      if (spec.when && !spec.when(p.params)) continue;
      kids.push(this.field(spec, p.params[spec.key], (v) => {
        const params = { ...p.params, [spec.key]: v };
        // Some settings change the pins, so the wires have to be re-laid.
        const next = typeof def.pins === 'function' ? relocate(this.doc, LIBRARY, p.id, { params }) : { ...this.doc, parts: this.doc.parts.map((q) => (q.id === p.id ? { ...q, params } : q)) };
        if (!next) return 'No room for the extra wires here. Move the part first.';
        this.commit(next); return null;
      }));
    }
    const now = this.sim?.state()[p.id];
    if (now) kids.push(facts(Object.entries(now.pins).map(([k, v]) => [k, show(v)])));
    if (r) kids.push(facts([['Voltage', format(r.v, 'V')], ['Current', format(r.i, 'A')], [r.power < -1e-15 ? 'Supplies' : 'Uses', format(Math.abs(r.power), 'W')], ...traceList({ parts: [p] }, LIBRARY).filter((t) => t.probe && !t.meter).map((t) => [t.probe.name, format(readTrace(t, this.result.parts), t.unit)]), ...(def.facts?.(p.params, r) || []).map(([k, v]) => [k, typeof v === 'object' ? format(v.n, v.unit) : v])]));
    box.replaceChildren(...kids);
  },

  // What Vary changes. Starts with the first source and a sensible range.
  varyChoices() {
    return this.doc.parts.flatMap((p) => LIBRARY[p.type].params.filter((s) => !s.choices && (!s.when || s.when(p.params)) && !['v0', 'i0', 'freq', 'phase', 'duty', 'delay', 'width', 'amp', 'low', 'high'].includes(s.key)).map((s) => ({ p, s, key: `${p.id}|${s.key}` })));
  },
  varySetup() {
    const all = this.varyChoices(), v = this.doc.run.vary, c = (v && all.find((x) => x.p.id === v.part && x.s.key === v.param)) || all.find((x) => x.s.vary) || all.find((x) => LIBRARY[x.p.type].phasor) || all[0];
    if (!c) return {};
    const same = v && c.p.id === v.part && c.s.key === v.param ? v : {}, [from, to] = c.s.vary || (LIBRARY[c.p.type].phasor ? [0, c.p.params[c.s.key] || 1] : [c.p.params[c.s.key] / 10, c.p.params[c.s.key] * 2]);
    return { part: c.p.id, param: c.s.key, from: same.from ?? from, to: same.to ?? to, count: same.count ?? 101 };
  },
  autoStop() {
    const f = this.doc.parts.filter((p) => LIBRARY[p.type].period).map((p) => LIBRARY[p.type].period(p.params)).filter((T) => T > 0);
    return f.length ? Number((5 * Math.max(...f)).toPrecision(3)) : 0.01;
  },
  // ---- logic ----
  // Runs one action on the live circuit and shows what changed.
  logicDo(action) {
    try { action(); } catch (e) {
      if (e.name !== 'SolveError') throw e;
      this.clearResults(true); this.bad = e.parts; this.errorShown = true; this.message(e.message, 'bad'); this.update(); return;
    }
    this.panel.update(); this.refresh(); if (this.selected) this.inspector();
  },
  play(on) {
    clearInterval(this.timer); this.timer = null;
    if (on && this.sim?.hasClock) {
      // Real speed where the eye can follow it, slowed down where it can't.
      const gap = Math.max(50, 500 / Math.max(...this.sim.parts.filter((p) => p.def.clock).map((p) => p.params.freq)));
      this.timer = setInterval(() => this.logicDo(() => this.sim.step()), gap);
    }
    this.runbar();
  },
  logicBar(box) {
    if (!this.sim) return box.replaceChildren(el('p', { className: 'say', textContent: this.doc.run.mode === 'truth' ? 'Lists every combination of the input switches.' : 'Press Run, then tap the switches to flip them.' }));
    const row = el('div', { className: 'actions' });
    if (this.sim.hasClock) row.append(el('button', { textContent: this.timer ? 'Pause' : 'Play', onclick: () => this.play(!this.timer) }), el('button', { textContent: 'Step', disabled: !!this.timer, onclick: () => this.logicDo(() => this.sim.step()) }));
    row.append(el('button', { textContent: 'Reset', onclick: () => { this.play(false); this.logicDo(() => this.sim.reset()); } }));
    box.replaceChildren(row);
  },
  runLogic() {
    const { netlist } = toNetlist(this.doc, LIBRARY);
    let res;
    if (this.doc.run.mode === 'truth') res = truthTable(netlist, LIBRARY);
    else { this.sim = new LogicSim(netlist, LIBRARY); res = { kind: 'logic', sim: this.sim, netlist, notes: this.sim.notes }; }
    return res;
  },

  runbar() {
    const run = this.doc.run, box = $('settings');
    const modes = this.logic ? [['simulate', 'Simulate'], ['truth', 'Truth table']] : [['dc', 'DC'], ['time', 'Time'], ['phasor', 'Phasor'], ['sweep', 'Sweep'], ['vary', 'Vary']];
    if ($('modes').children[0].dataset.mode !== modes[0][0]) $('modes').replaceChildren(...modes.map(([m, t]) => { const b = el('button', { textContent: t }); b.dataset.mode = m; b.setAttribute('role', 'radio'); return b; }));
    for (const b of $('modes').children) { const on = b.dataset.mode === run.mode; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }
    if (this.logic) return this.logicBar(box);
    const set = (k) => (v) => { this.setRun({ [k]: v }); return null; };
    const kids = [];
    if (run.mode === 'time') {
      kids.push(this.field({ key: 'stop', label: 'Run for', unit: 's', positive: true }, run.stop ?? this.autoStop(), set('stop')),
        this.field({ key: 'start', label: 'Start', choices: [['empty', 'Starting values'], ['steady', 'Already settled']] }, run.start, set('start')));
    } else if (run.mode === 'sweep') {
      const src = this.doc.parts.filter((p) => LIBRARY[p.type].phasor).map((p) => p.id);
      kids.push(this.field({ key: 'source', label: 'Input', choices: src.length ? src.map((i) => [i, i]) : [['', 'no source']] }, this.sweepSource() || '', set('source')),
        this.field({ key: 'from', label: 'From', unit: 'Hz', positive: true }, run.from, set('from')),
        this.field({ key: 'to', label: 'To', unit: 'Hz', positive: true }, run.to, set('to')),
        this.field({ key: 'perDecade', label: 'Points per decade', unit: '', min: 2, max: 500 }, run.perDecade, set('perDecade')));
    }
    else if (run.mode === 'vary') {
      const all = this.varyChoices(), v = this.varySetup(), unit = all.find((c) => c.key === `${v.part}|${v.param}`)?.s.unit || '';
      const put = (k) => (x) => { this.setRun({ vary: { ...this.varySetup(), [k]: x } }); return null; };
      kids.push(this.field({ key: 'what', label: 'Change', choices: all.length ? all.map((c) => [c.key, `${c.p.id} ${c.s.label.toLowerCase()}`]) : [['', 'nothing yet']] }, `${v.part}|${v.param}`, (x) => { const [part, param] = x.split('|'); this.setRun({ vary: { part, param } }); }),
        this.field({ key: 'vfrom', label: 'From', unit }, v.from ?? null, put('from')), this.field({ key: 'vto', label: 'To', unit }, v.to ?? null, put('to')), this.field({ key: 'vcount', label: 'Points', unit: '', min: 2, max: 1000 }, v.count ?? null, put('count')));
    }
    box.replaceChildren(...kids);
  },
  sweepSource() {
    const s = this.doc.parts.filter((p) => LIBRARY[p.type].phasor);
    return this.doc.run.source || (s.find((p) => LIBRARY[p.type].period) || s[0])?.id;
  },
  setRun(change) { this.stop(); Object.assign(this.doc.run, change); this.clearResults(true); this.autosave(); this.update(); },

  // ---- solving ----
  stop() { if (this.running) { this.running.cancelled = true; this.running = null; $('go').textContent = 'Run'; } },
  clearResults(quiet) {
    if (this.sim) { clearInterval(this.timer); this.timer = null; this.sim = null; }
    if (this.bad.length || this.errorShown) { this.bad = []; this.errorShown = false; this.message(null); }
    this.replay = null; this.moment = null;
    if (this.result) { this.result = null; this.panel.hide(); if (!quiet) this.update(); requestAnimationFrame(() => this.setView(this.view)); }
  },
  async run() {
    if (this.running) { this.stop(); return this.toast('Stopped. No result was kept.'); }
    document.activeElement?.blur?.();
    if (document.querySelector('[aria-invalid=true]')) return this.toast('Fix the value marked in red first.');
    this.disarm(); this.clearResults(true); this.message(null);
    const job = (this.running = {}), run = this.doc.run, { netlist } = toNetlist(this.doc, LIBRARY);
    try {
      let res;
      if (this.logic) res = this.runLogic();
      else if (run.mode === 'dc') res = solveDC(netlist, LIBRARY);
      else if (run.mode === 'phasor') res = solvePhasor(netlist, LIBRARY);
      else if (run.mode === 'vary') res = vary(netlist, LIBRARY, this.varySetup());
      else if (run.mode === 'sweep') res = sweep(netlist, LIBRARY, { ...run, source: this.sweepSource() });
      else {
        const steps = timeRun(netlist, LIBRARY, { stop: run.stop ?? this.autoStop(), start: run.start });
        let mark = performance.now();
        for (;;) {
          const r = steps.next();
          if (r.done) { res = r.value; break; }
          if (performance.now() - mark > 40) {
            $('go').textContent = `Stop (${Math.round(r.value * 100)}%)`;
            await new Promise((ok) => setTimeout(ok)); mark = performance.now();
            if (job.cancelled) return;
          }
        }
      }
      this.result = res; this.selected = null;
      this.panel = this.logic ? this.logicPanel : this.circuitPanel;
      this.update(); this.panel.show(res); this.settle();
      if (res.kind === 'time' && !matchMedia('(prefers-reduced-motion: reduce)').matches) { this.showMoment(0); setTimeout(() => this.result === res && !this.replay && this.startReplay(), 750); }
      if ((res.kind === 'dc' || res.kind === 'logic') && res.notes.length) this.message(res.notes.join(' '), 'note');
    } catch (e) {
      if (job.cancelled) return;
      this.result = null; this.sim = null; this.bad = e.parts || []; this.errorShown = true;
      this.message(e.name === 'SolveError' ? e.message : `The app hit a fault of its own, so there is no result: ${e.message}`, 'bad');
      if (e.name !== 'SolveError') console.error(e);
      this.update(); this.settle();
    } finally { if (this.running === job) this.running = null; $('go').textContent = 'Run'; }
  },
  // After the layout changes, keep the whole circuit in sight.
  settle() { requestAnimationFrame(() => { if (innerWidth <= 760 || innerHeight <= 500) this.fit(); else { const r = svg.getBoundingClientRect(), b = bounds(this.doc, LIBRARY), v = this.view; if (b && (b[1] < v.y || b[3] > v.y + r.height / v.k || b[0] < v.x || b[2] > v.x + r.width / v.k)) this.fit(); else this.setView(v); } }); },

  message(text, kind) {
    const m = $('message'); this.hinting = kind === 'hint';
    m.hidden = !text; m.className = kind === 'bad' ? 'bad' : '';
    m.firstElementChild.textContent = text || ''; m.lastElementChild.textContent = this.hinting ? 'Cancel' : 'Close';
  },
  toast(text, action) {
    clearTimeout(this.toastTimer);
    $('toast').replaceChildren(text); if (action) $('toast').append(el('button', { textContent: action[0], onclick: action[1] }));
    $('toast').hidden = false;
    if (!action) this.toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000);
  },

  // ---- files ----
  save() {
    const go = () => { protect(); this.dialogClose(); this.toast(store.save(this.doc) ? `Saved “${this.doc.name}” on this device.` : "There's no room to save here. Use Save as file from the menu."); this.savedAs = this.doc.name; };
    if (store.hasSaved(this.doc.name) && this.savedAs !== this.doc.name) {
      this.dialog('Replace the saved circuit?', el('p', { textContent: `There is already a saved circuit called “${this.doc.name}”.` }), el('div', { className: 'row' }, el('button', { className: 'primary', textContent: 'Replace it', onclick: go }), el('button', { textContent: 'Keep both', onclick: () => { this.doc.name = this.freeName(this.doc.name); this.update(); go(); } })));
    } else go();
  },
  freeName(base) { let k = 2; while (store.hasSaved(`${base} ${k}`)) k++; return `${base} ${k}`; },
  dialog(title, ...body) {
    const d = $('dialog');
    d.replaceChildren(el('header', {}, el('h2', { textContent: title }), closeButton('this window', () => this.dialogClose())), el('div', { className: 'body' }, ...body));
    d.classList.toggle('big', title === 'Lab report'); if (!d.open) d.showModal();
  },
  dialogClose() { if ($('dialog').open) $('dialog').close(); },
  openDialog() {
    const item = (name, about, onclick, extra) => el('div', {}, el('button', { className: 'pick', onclick }, el('strong', { textContent: name }), el('span', { textContent: about })), ...(extra ? [extra] : []));
    const use = (doc, savedAs) => { this.dialogClose(); this.leaving(() => { this.savedAs = savedAs; this.load(doc); }); };
    const saved = store.savedList(), mine = el('div', { className: 'list' });
    for (const s of saved) mine.append(item(s.name, new Date(s.when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), () => { try { use(readDoc(s.doc, LIBRARY), s.name); } catch (e) { this.toast(e.message); } },
      el('button', { textContent: 'Delete', ariaLabel: `Delete ${s.name}`, onclick: (e) => { if (e.target.dataset.sure) { store.forget(s.name); this.openDialog(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Delete for good?'; } } })));
    this.dialog('Open a circuit', el('h3', { textContent: 'Saved on this device' }), saved.length ? mine : el('p', { textContent: 'Nothing saved yet. Your current drawing is always kept, even if you close the app.' }),
      el('div', { className: 'row' }, el('button', { textContent: 'Open a file', onclick: () => { this.dialogClose(); $('file').click(); } })),
      ...[['mine', 'Your labs'], ['circuit', 'Examples'], ['logic', 'Logic examples']].flatMap(([kind, title]) => [el('h3', { textContent: title }), el('div', { className: 'list' }, ...EXAMPLES.map((x) => [x, x.build()]).filter(([x, d]) => (x.mine ? 'mine' : d.kind) === kind).map(([x, d]) => item(d.name, x.about, () => use(d))))]));
  },
  // Ask before throwing away work that isn't saved anywhere.
  leaving(go) {
    const now = JSON.stringify({ p: this.doc.parts, w: this.doc.wires });
    const same = (d) => JSON.stringify({ p: d.parts, w: d.wires }) === now;
    if (!this.doc.parts.length || !this.history.past.length || store.savedList().some((s) => same(s.doc))) return go();
    this.dialog('Save this circuit first?', el('p', { textContent: `“${this.doc.name}” has changes that aren't saved.` }), el('div', { className: 'row' },
      el('button', { className: 'primary', textContent: 'Save, then continue', onclick: () => { protect(); if (store.hasSaved(this.doc.name) && this.savedAs !== this.doc.name) this.doc.name = this.freeName(this.doc.name); if (!store.save(this.doc)) return this.toast("There's no room to save here. Use Save as file from the menu."); this.dialogClose(); go(); } }),
      el('button', { textContent: "Don't save", onclick: () => { this.dialogClose(); go(); } })));
  },
  async openFile(file) {
    try {
      if (file.size > 5e6) throw new Error('This file is too big to be a circuit.');
      let raw; try { raw = JSON.parse(await file.text()); } catch { throw new Error("This file can't be opened: it isn't a Circuit Lab circuit."); }
      const doc = readDoc(raw, LIBRARY); this.leaving(() => { this.savedAs = null; this.load(doc); });
    } catch (e) { this.toast(e.message); }
  },
  async saveCircuitImage() {
    if (!this.doc.parts.length) return this.toast('There is no circuit to picture yet.');
    try {
      const dc = this.result?.kind === 'dc';
      const img = sheetImage(this.doc, LIBRARY, { readings: this.readings(), nodeAt: this.nodeAt, results: dc ? this.result.parts : null, ...this.logicLook(), nodes: dc ? Object.fromEntries(Object.entries(this.result.nodes).map(([n, v]) => [n, `${n}  ${format(v, 'V')}`])) : null }, await fontCSS());
      download(`${safeName(this.doc.name)}-circuit.png`, await svgImage(img.svg, img.w, img.h, 3));
    } catch (e) { this.toast(`The image couldn't be made: ${e.message}`); }
  },
  menu(open) {
    const m = $('menu'); m.hidden = !open; $('more').setAttribute('aria-expanded', open);
    if (!open) return;
    const item = (t, f) => el('button', { textContent: t, role: 'menuitem', onclick: () => { this.menu(false); f(); } });
    m.replaceChildren(bar('Menu', 'the menu', () => this.menu(false)), item('New circuit', () => this.leaving(() => { this.savedAs = null; this.load(emptyDoc()); })), item('New logic circuit', () => this.leaving(() => { this.savedAs = null; this.load(emptyDoc('logic')); })), item('Save as file', () => download(`${safeName(this.doc.name)}.json`, new Blob([JSON.stringify(this.doc)], { type: 'application/json' }))),
      ...(this.logic ? [] : [item('Lab report (.docx)', () => openReport(this))]), item('Save circuit image', () => this.saveCircuitImage()), item(this.blueprint ? 'Switch to the paper look' : 'Switch to the dark look', () => this.look(!this.blueprint)), item('What the app can and can’t do', () => this.about()), item('Run the accuracy tests', () => visit('tests/')));
    m.querySelector('[role=menuitem]').focus();
  },
  about() {
    const p = (t) => el('p', { textContent: t }), h = (t) => el('h3', { textContent: t });
    this.dialog('What the app can and can’t do',
      h('DC'), p('Everything settled. Capacitors are open and inductors are plain wires.'),
      h('Time'), p('Voltages and currents as they change. “Starting values” begins from each capacitor’s and inductor’s own starting value, normally zero. “Already settled” begins from the DC answer.'),
      h('Moving dots'), p('After a DC or Time run, dots follow the conventional current. Faster means more current, compared with the largest in the circuit. Where wires split, the share in each piece of wire assumes wire resistance goes with length. Wire colour shows voltage. Time runs replay slowed down, and motors turn slower than life.'),
      h('Phasor'), p('One frequency, steady state. Readings are RMS unless you switch to peak. Source amplitudes are always peak.'),
      h('Sweep'), p('Turns one source into a 1 V (or 1 A) sine and steps its frequency. The other sources are switched off.'),
      h('Vary'), p('Solves DC over and over while one setting changes. Use it for a diode or transistor curve.'),
      h('Semiconductors'), p('Diodes and transistors use the same equations as SPICE at 27 °C, without capacitance or switching delay. Phasor and Sweep treat them as linear around the DC point.'),
      h('Chips'), p('Logic chips switch at half their supply and drive through about 50 Ω. Inputs left open read as low here, while a real one can read either way. They work in DC, Time and Vary. Phasor and Sweep can’t be used with chips that switch.'),
      p('An op-amp has a gain that falls with frequency and hard output limits, but no slew rate or offset. A perfectly symmetrical oscillator has nothing to kick it off, so give one capacitor a starting voltage.'),
      h('Logic circuits'), p('A separate kind of sheet, from New logic circuit in the menu. Signals are 0, 1 or ? for unknown. All gates have the same tiny delay, so real chips can glitch where this one doesn’t.'),
      h('Motors and sensors'), p('The small motor links its current to its speed, with friction, inertia and a load that can stall it. The three-phase, synchronous, single-phase and DC machines use the standard two-axis equations without iron loss. Only the DC machine’s iron saturates. Use Time for them. Sensors use their published equations; Vary draws their curves. The LM35 refuses supplies or loads it isn’t rated for.'),
      h('Ideal parts'), p('Meters don’t load the circuit. Batteries have no internal resistance, and capacitors and inductors have no losses. Real lab readings will differ a little.'),
      h('Values'), p('Type 4.7k, 4k7, 10u or 2.2M. Small m is milli and capital M is mega.'),
      h('When it refuses'), p('If a circuit has no single answer, you get the reason and the parts are marked in red. The app never fills in a guess.'));
  },
};

app.flow = new Flow($('flow'), app);
let look = null; try { look = localStorage.getItem('circuit-lab.look'); } catch { /* use the default */ }
app.look(look !== 'paper');
app.panel = app.circuitPanel = new Panel(app);
app.logicPanel = new LogicPanel(app);
attachInput(svg, app);
$('undo').onclick = () => app.step('undo'); $('redo').onclick = () => app.step('redo'); $('fit').onclick = () => app.fit();
$('open').onclick = () => app.openDialog(); $('save').onclick = () => app.save(); $('go').onclick = () => app.run();
// What the phone's back swipe closes, before it leaves the drawing
arrive(); $('bench').onclick = (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); goUp('./'); };
backstep(() => [
  app.result && !$('results').hidden && { key: 'results', close: () => $('closeResults').click() },
  app.armed && { key: 'armed', close() { app.disarm(); app.update(); } },
  app.selected && { key: 'selected', close: () => app.select(null) },
  $('dialog').open && { key: 'dialog', close: () => app.dialogClose() },
  !$('menu').hidden && { key: 'menu', close: () => app.menu(false) },
].filter(Boolean));
$('more').onclick = (e) => { e.stopPropagation(); app.menu($('menu').hidden); };
document.addEventListener('pointerdown', (e) => { if (!$('menu').hidden && !$('menu').contains(e.target) && !$('more').contains(e.target)) app.menu(false); });
$('message').lastElementChild.onclick = () => { if (app.hinting) { app.disarm(); app.update(); } else { app.message(null); app.errorShown = false; if (app.bad.length) { app.bad = []; app.refresh(); } } };
$('name').onchange = () => { app.doc.name = $('name').value.trim() || 'Untitled'; app.autosave(); $('name').value = app.doc.name; };
$('name').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') $('name').blur(); };
$('file').onchange = () => { const f = $('file').files[0]; $('file').value = ''; if (f) app.openFile(f); };
$('modes').onclick = (e) => { const m = e.target.dataset.mode; if (m && m !== app.doc.run.mode) app.setRun({ mode: m }); };
$('modes').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const b = [...$('modes').children], n = b[(b.findIndex((x) => x.tabIndex === 0) + d + b.length) % b.length]; app.setRun({ mode: n.dataset.mode }); n.focus(); };
document.addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'), true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') document.documentElement.classList.add('keys');
  if (e.key === 'Escape' && !$('menu').hidden) return app.menu(false);
  if ($('dialog').open || /INPUT|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
  if (cmd && k === 'z') app.step(e.shiftKey ? 'redo' : 'undo');
  else if (cmd && k === 'y') app.step('redo');
  else if (cmd && k === 's') app.save();
  else if (cmd && k === 'd') app.duplicate();
  else if (cmd && e.key === 'Enter') app.run();
  else if (cmd) return;
  else if (k === 'r') app.rotate();
  else if (k === 'f') app.fit();
  else if (e.key === 'Delete' || e.key === 'Backspace') app.remove();
  else if (e.key === 'Escape') { app.disarm(); app.cancelDrag(); app.select(null); } else return;
  e.preventDefault();
});
let size = '';
new ResizeObserver(() => { const r = svg.getBoundingClientRect(), s = `${r.width}x${r.height}`; if (s === size) return; const first = !size; size = s; if (first) app.fit(); else app.setView(app.view); }).observe(svg);
addEventListener('orientationchange', () => setTimeout(() => app.fit(), 250));

let first = null;
try { const last = store.lastDoc(); if (last) first = readDoc(last, LIBRARY); } catch { app.toast("Your last drawing couldn't be read, so this is an example."); }
// A drawing made from the 3D bench. Whatever was open here is saved first.
let fromBench = null, benchReport = false;
try { const raw = localStorage.getItem('circuit-lab.from-bench'); if (raw) { localStorage.removeItem('circuit-lab.from-bench'); const got = JSON.parse(raw); fromBench = readDoc(got.doc, LIBRARY); fromBench.notes = got.notes; benchReport = got.report; if (first?.parts.length) { let name = first.name; if (store.hasSaved(name)) name = `${name} (before bench)`; store.save({ ...first, name }); } } } catch { app.toast("The drawing from the bench couldn't be read."); }
app.palette();
const notes = fromBench?.notes || []; if (fromBench) delete fromBench.notes;
app.load(fromBench || first || EXAMPLES[0].build());
if (fromBench?.report && benchReport) setTimeout(() => openReport(app), 300);
if (fromBench) app.toast(notes.length ? `Drawn from your bench. Left out: ${notes.slice(0, 5).join(', ')}.` : 'Drawn from your bench.');

if ('serviceWorker' in navigator) {
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) { had = true; return; } if ($('undo').disabled) return location.reload(); app.toast('An update is ready.', ['Use it now', () => location.reload()]); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
}

// The card for whatever is selected: settings, live readings, actions.
import { format, parseValue } from '../parts/units.js';
import { drawScope } from './parts/oscilloscope.js';
import * as M from './model.js';

export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
export const COLOURS = [['#D23B2E', 'Red'], ['#23262D', 'Black'], ['#F2B91D', 'Yellow'], ['#2E9E55', 'Green'], ['#2E6BD6', 'Blue'], ['#E8ECF2', 'White'], ['#E9782A', 'Orange'], ['#8A4FC0', 'Purple']];

export class Panel {
  constructor(node, app) { this.node = node; this.app = app; this.live = []; this.key = ''; }
  show(id) {
    const { doc, parts } = this.app, q = M.find(doc, id), w = doc.wires.find((x) => x.id === id), key = JSON.stringify([q && { ...q, x: 0, z: 0, tips: 0, legs: 0 }, w]);
    this.node.hidden = !q && !w; if (this.node.hidden) { this.key = ''; this.live = []; return; }
    if (key === this.key || (this.busy && this.for === id)) return; this.key = key; this.for = id; this.live = []; this.node.replaceChildren(); this.node.classList.toggle('wide', !!this.big && q?.type === 'scope');
    if (w) return this.wire(w);
    const def = parts[q.type], specs = def.params || []; this.node.append(el('h2', { textContent: `${def.name} ${q.id}` }), el('p', { className: 'sub', textContent: q.broken ? (def.death === 'fuse' ? 'Its fuse has blown.' : 'Burnt out.') : def.about }));
    if (q.type === 'scope') this.scope(q);
    for (const s of specs) this.field(q, s);
    if (def.readout) { const dl = el('dl'); this.node.append(dl); let was = ''; this.live.push(() => { const now = M.find(this.app.doc, id), rows = now ? def.readout(now, this.app.runner.results, this.app.runner.stateOf(id)) : [], text = JSON.stringify(rows.map(([n, v, u]) => [n, typeof v === 'number' ? format(Math.abs(v) < 1e-9 ? 0 : v, u, 3) : v ?? 'nothing connected'])); if (text === was) return; was = text; dl.hidden = false; dl.replaceChildren(...(rows.length ? JSON.parse(text).flatMap(([n, v]) => [el('dt', { textContent: n }), el('dd', { textContent: v })]) : [el('dt', { textContent: 'Not part of a complete circuit' })])); }); }
    const acts = el('div', { className: 'acts' }), act = (t, f, main) => acts.append(el('button', { textContent: t, className: main ? 'main' : '', onclick: f }));
    if (q.broken) act(def.death === 'fuse' ? 'Replace the fuse' : 'Replace it', () => this.app.repair(id), true);
    if (def.bendy && def.ends) act('Swap ends', () => this.app.flip(id)); act('Turn', () => this.app.turn(id)); if (q.type !== 'board') act('Copy', () => this.app.duplicate(id)); act('Delete', () => this.app.remove(id)); this.node.append(acts);
  }
  field(q, s) {
    const id = `f-${s.key}`, set = (v, soft) => this.app.setParam(q.id, { [s.key]: v }, soft); this.node.append(el('label', { textContent: s.label, htmlFor: id })); const line = el('div', { className: 'field' }); this.node.append(line);
    if (s.choices) { const sel = el('select', { id }); s.choices.forEach(([v, t], k) => sel.append(el('option', { value: k, textContent: t, selected: v === q.params[s.key] }))); sel.onchange = () => set(s.choices[sel.value][0]); line.append(sel); return; }
    const box = el('input', { id, value: s.unit === '%' ? `${Math.round(q.params[s.key])}%` : format(q.params[s.key], s.unit), inputMode: 'text', autocomplete: 'off', spellcheck: false }), err = el('p', { className: 'err', hidden: true });
    const take = () => { const v = parseValue(box.value.replace('%', ''), s.unit === '%' ? '' : s.unit); const why = v == null || !Number.isFinite(v) ? 'Type a number, such as 4.7k or 10u.' : s.positive && v <= 0 ? 'It has to be more than zero.' : s.min != null && v < s.min ? `The lowest is ${format(s.min, s.unit)}.` : s.max != null && v > s.max ? `The highest is ${format(s.max, s.unit)}.` : ''; err.hidden = !why; err.textContent = why; if (!why && v !== q.params[s.key]) set(v); };
    box.onchange = take; box.onkeydown = (e) => { if (e.key === 'Enter') { take(); box.blur(); } e.stopPropagation(); }; box.onfocus = () => box.select();
    if (s.slide) { const r = el('input', { type: 'range', min: s.min, max: s.max, step: s.step || 1, value: q.params[s.key], ariaLabel: s.label }); r.oninput = () => { this.busy = true; box.value = s.unit === '%' ? `${r.value}%` : format(Number(r.value), s.unit); set(Number(r.value), true); }; r.onchange = () => { this.busy = false; this.app.settle(); }; box.className = 'short'; line.append(r); }
    line.append(box); this.node.append(err);
    if (s.quick) this.node.append(el('div', { className: 'chips' }, ...s.quick.map((v) => el('button', { textContent: format(v, s.unit), onclick: () => set(v) }))));
  }
  scope(q) {
    const c = el('canvas', { width: 900, height: 600 }); this.node.append(c); let was = -1;
    this.live.push(() => { const st = this.app.runner.stateOf(q.id), now = M.find(this.app.doc, q.id); if (!now || st.logged === was) return; was = st.logged; const g = c.getContext('2d'); g.shadowBlur = 0; g.fillStyle = '#03100C'; g.fillRect(0, 0, 900, 600); drawScope(g, 900, 600, now, st, true); }); this.live.at(-1)();
    this.node.append(el('div', { className: 'acts' }, el('button', { textContent: this.big ? 'Smaller screen' : 'Bigger screen', onclick: () => { this.big = !this.big; this.key = ''; this.show(q.id); } }), el('button', { textContent: 'Save CSV', onclick: () => this.app.scopeCSV(q.id) })));
  }
  wire(w) {
    this.node.append(el('h2', { textContent: `Wire ${w.id}` }), el('label', { textContent: 'Colour' }), el('div', { className: 'field' }, ...COLOURS.map(([c, n]) => el('button', { ariaLabel: n, title: n, style: `width:28px;min-height:28px;padding:0;border-radius:50%;background:${c};border:2px solid ${c === w.colour ? '#FFB02E' : 'rgba(255,255,255,.25)'}`, onclick: () => this.app.paint(w.id, c) }))));
    const dl = el('dl'); this.node.append(dl); this.live.push(() => { const r = this.app.runner, v = r.volts(w.a), i = r.wires()[w.id] || 0; dl.replaceChildren(el('dt', { textContent: 'Voltage' }), el('dd', { textContent: v == null ? 'none' : format(v, 'V', 3) }), el('dt', { textContent: 'Current' }), el('dd', { textContent: format(Math.abs(i) < 1e-9 ? 0 : Math.abs(i), 'A', 3) })); });
    this.node.append(el('div', { className: 'acts' }, el('button', { textContent: 'Delete', onclick: () => this.app.remove(w.id) })));
  }
  tick(t) { if (this.node.hidden || t - (this.t || 0) < 0.12) return; this.t = t; for (const f of this.live) f(); }
}

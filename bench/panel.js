// The card for whatever is selected: settings, live readings, actions.
import { format, parseValue } from '../parts/units.js';
import { drawScope, CH } from './parts/oscilloscope.js';
import * as M from './model.js';
import { canLie } from './group.js';
import { bar } from '../output/closer.js';
import { actual, tolerance, METER } from './real.js';

export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
export const COLOURS = [['#D23B2E', 'Red'], ['#23262D', 'Black'], ['#F2B91D', 'Yellow'], ['#2E9E55', 'Green'], ['#2E6BD6', 'Blue'], ['#E8ECF2', 'White'], ['#E9782A', 'Orange'], ['#8A4FC0', 'Purple']];

export class Panel {
  constructor(node, app) { this.node = node; this.app = app; this.live = []; this.key = ''; }
  show(id) {
    const { doc, parts } = this.app, q = M.find(doc, id), w = doc.wires.find((x) => x.id === id), key = JSON.stringify([q && { ...q, x: 0, z: 0, tips: 0, legs: 0 }, w, doc.real]);
    this.node.hidden = !q && !w; if (this.node.hidden) { this.key = ''; this.live = []; return; }
    if (key === this.key || (this.busy && this.for === id)) return; const keep = this.for === id ? this.node.scrollTop : 0; this.key = key; this.for = id; this.live = []; this.node.replaceChildren(); if (keep) { const back = () => { if (this.for === id && this.node.scrollTop < keep) this.node.scrollTop = keep; }; queueMicrotask(back); requestAnimationFrame(back); } // the same part again (turned, a value changed): the card stays where it was scrolled to this.node.classList.toggle('wide', !!this.big && q?.type === 'scope');
    if (w) return this.wire(w);
    const def = parts[q.type], specs = def.params || []; this.node.append(bar(`${def.name} ${q.id}`, 'this card', () => this.app.pick(null)), el('p', { className: 'sub', textContent: q.broken ? (def.death === 'fuse' ? 'Its fuse has blown.' : 'Burnt out.') : def.about }));
    if (q.type === 'scope') this.scope(q);
    const box = el('div', { className: 'settings' }), node = this.node; this.node.append(box); for (const s of specs) { if (s.when && !s.when(q.params)) continue; const cell = el('div'); this.node = cell; this.field(q, s); box.append(cell); } this.node = node;
    if (doc.real && !q.broken) { const t = tolerance(q), a = actual(q, doc.real); if (t) { const s = specs.find((x) => x.key === t[0]), off = (a / q.params[t[0]] - 1) * 100; this.node.append(el('p', { className: 'sub real', textContent: `This one is really ${format(a, s.unit, 4)}, ${Math.abs(off).toFixed(2)}% ${off < 0 ? 'under' : 'over'}. Parts like it can be off by ${t[1] * 100}%.` })); } else if (METER[q.type]) this.node.append(el('p', { className: 'sub real', textContent: `It can read up to ${METER[q.type] * 100}% off, like a real one.` })); }
    if (def.readout && q.type !== 'scope') { const dl = el('dl'); this.node.append(dl); let was = ''; this.live.push(() => { const now = M.find(this.app.doc, id), rows = now ? def.readout(now, this.app.runner.results, this.app.runner.stateOf(id)) : [], text = JSON.stringify(rows.map(([n, v, u]) => [n, typeof v === 'number' ? format(Math.abs(v) < 1e-9 ? 0 : v, u, 3) : v ?? 'nothing connected'])); if (text === was) return; was = text; dl.hidden = false; dl.replaceChildren(...(rows.length ? JSON.parse(text).flatMap(([n, v]) => [el('dt', { textContent: n }), el('dd', { textContent: v, className: /\d/.test(v) ? '' : 'word' })]) : [el('dt', { textContent: 'Not part of a complete circuit' })])); }); }
    const acts = el('div', { className: 'acts' }), act = (t, f, main) => acts.append(el('button', { textContent: t, className: main ? 'main' : '', onclick: f }));
    if (q.broken) act(def.death === 'fuse' ? 'Replace the fuse' : 'Replace it', () => this.app.repair(id), true);
    if (def.bendy && def.ends) act('Swap ends', () => this.app.flip(id)); act('Turn', () => this.app.turn(id)); if (q.type !== 'board') act('Copy', () => this.app.duplicate(id)); act('Delete', () => this.app.remove(id)); this.node.append(acts);
  }
  many(ids) {
    const { doc, parts } = this.app, key = `many${ids}`; this.node.hidden = false; if (key === this.key) return; this.key = key; this.for = null; this.live = []; this.node.classList.remove('wide'); const wires = ids.filter((id) => !M.find(doc, id)).length, names = ids.map((id) => M.find(doc, id)).filter(Boolean).map((q) => `${q.id}, ${parts[q.type].name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`);
    this.node.replaceChildren(bar(`${ids.length} selected`, 'this card', () => this.app.pick(null)), el('p', { className: 'sub', textContent: `Drag any of them to move them all.${matchMedia('(pointer: coarse)').matches ? '' : ' Arrow keys work too.'}` }), el('ul', { className: 'list' }, ...names.map((t) => el('li', { textContent: t })), wires ? el('li', { textContent: `${wires} ${wires > 1 ? 'wires' : 'wire'}` }) : null), el('div', { className: 'acts' }, el('button', { textContent: 'Copy', onclick: () => this.app.copyAll(ids) }), el('button', { textContent: 'Delete', onclick: () => this.app.removeAll(ids) })));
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
    const W = this.big ? 1000 : 560, H = this.big ? 640 : 358, c = el('canvas', { width: W, height: H }), st = () => this.app.runner.stateOf(q.id), out = el('div', { className: 'measure' }), again = () => { was = ''; draw(); }; let was = '', grab = null, wasOut = '';
    const V = (v) => (v == null ? '–' : format(Math.abs(v) < 1e-6 ? 0 : v, 'V', 3)), table = (head, rows) => el('table', {}, el('thead', {}, el('tr', {}, ...head.map(([t, col]) => el('th', { textContent: t, style: col ? `color:${col}` : '' })))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((t, k) => el(k ? 'td' : 'th', { textContent: t }))))));
    const draw = () => {
      const now = M.find(this.app.doc, q.id), s = st(); if (!now) return; const key = JSON.stringify([s.held ? 'h' : s.logged, s.arm, now.params, s.cursors]); if (key === was) return; was = key; const g = c.getContext('2d'); g.shadowBlur = 0; g.fillStyle = '#03100C'; g.fillRect(0, 0, W, H); const r = drawScope(g, W, H, now, s, this.big ? 'big' : 'small'), ch = [['', ''], ['CH1', CH[0]], ['CH2', CH[1]]], bits = [];
      if (r.stats && r.stats.some(Boolean)) { const col = (f) => r.stats.map((m) => (m ? f(m) : '–')); bits.push(table(ch, [['Peak to peak', ...col((m) => V(m.pp))], ['Highest', ...col((m) => V(m.max))], ['Lowest', ...col((m) => V(m.min))], ['Average', ...col((m) => V(m.mean))], ['RMS', ...col((m) => V(m.rms))], ['Frequency', ...col((m) => (m.freq ? format(m.freq, 'Hz', 4) : '–'))], ['Period', ...col((m) => (m.period ? format(m.period, 's', 4) : '–'))], ['High for', ...col((m) => (m.duty != null ? `${m.duty.toFixed(1)}%` : '–'))]])); }
      if (r.cursors) { const { dt, v } = r.cursors; bits.unshift(table([['Cursors', ''], ['CH1', CH[0]], ['CH2', CH[1]]], [['At A', V(v[0][0]), V(v[1][0])], ['At B', V(v[0][1]), V(v[1][1])], ['B − A', ...v.map(([a, b]) => (a == null || b == null ? '–' : V(b - a)))]]), el('p', { textContent: `A to B is ${format(Math.abs(dt), 's', 4)}${dt ? `, or ${format(1 / Math.abs(dt), 'Hz', 4)}` : ''}.` })); }
      if (r.fft) r.fft.forEach((f, k) => { if (f) bits.push(table([[`CH${k + 1} contains`, CH[k]], ['Peak', '']], [...(Math.abs(f.dc) > 1e-4 ? [['Steady part', V(f.dc)]] : []), ...f.peaks.slice(0, 5).map((x) => [format(x.f, 'Hz', 4), V(x.v)])])); });
      const text = bits.map((b) => b.textContent).join(); if (text !== wasOut) { wasOut = text; out.replaceChildren(...bits); }
    };
    c.onpointerdown = (e) => { const s = st(); if (!s.cursors) return; const x = e.offsetX / c.clientWidth; grab = Math.abs(x - s.cursors[0]) < Math.abs(x - s.cursors[1]) ? 0 : 1; c.setPointerCapture(e.pointerId); c.onpointermove(e); }; c.onpointermove = (e) => { if (grab == null) return; st().cursors[grab] = Math.max(0, Math.min(1, e.offsetX / c.clientWidth)); again(); }; c.onpointerup = c.onpointercancel = () => { grab = null; };
    const hold = el('button', {}), cur = el('button', { textContent: 'Cursors' }), once = el('button', { textContent: 'Catch once', title: 'Wait for the next trigger, then freeze' }), sync = () => { const s = st(); hold.textContent = s.held ? 'Unfreeze' : 'Freeze'; hold.setAttribute('aria-pressed', !!s.held); cur.setAttribute('aria-pressed', !!s.cursors); once.setAttribute('aria-pressed', !!s.arm); };
    hold.onclick = () => { const s = st(); s.arm = 0; s.held = s.held ? null : (s.log || []).slice(); sync(); again(); this.app.stage.dirty = true; }; cur.onclick = () => { const s = st(); s.cursors = s.cursors ? null : [0.25, 0.75]; sync(); again(); }; once.onclick = () => { const s = st(); s.held = null; s.arm = s.arm ? 0 : this.app.runner.time || 1e-12; sync(); again(); };
    this.node.append(el('div', { className: 'scopebox' }, el('div', {}, c, el('div', { className: 'acts tools' }, hold, once, cur, el('button', { textContent: this.big ? 'Smaller' : 'Bigger', onclick: () => { this.big = !this.big; this.key = ''; this.show(q.id); } }), el('button', { textContent: 'Save CSV', onclick: () => this.app.scopeCSV(q.id) }))), out)); this.live.push(() => { sync(); draw(); }); sync(); draw();
  }
  wire(w) {
    this.node.append(bar(`Wire ${w.id}`, 'this card', () => this.app.pick(null)), el('label', { textContent: 'Colour' }), el('div', { className: 'field' }, ...COLOURS.map(([c, n]) => el('button', { ariaLabel: n, title: n, style: `width:28px;min-height:28px;padding:0;border-radius:50%;background:${c};border:2px solid ${c === w.colour ? '#FF5A1F' : 'rgba(236,233,224,.35)'}`, onclick: () => this.app.paint(w.id, c) }))));
    const dl = el('dl'); this.node.append(dl); this.live.push(() => { const r = this.app.runner, v = r.volts(w.a), i = r.wires()[w.id] || 0; dl.replaceChildren(el('dt', { textContent: 'Voltage' }), el('dd', { textContent: v == null ? 'none' : format(v, 'V', 3) }), el('dt', { textContent: 'Current' }), el('dd', { textContent: format(Math.abs(i) < 1e-9 ? 0 : Math.abs(i), 'A', 3) })); });
    const flat = canLie(this.app.doc, w); if (flat) this.node.append(el('label', { textContent: 'Shape' }), el('div', { className: 'chips pair' }, ...[['Loose', false], ['Flat', true]].map(([t, f]) => { const b = el('button', { textContent: t, onclick: () => this.app.shape(w.id, f) }); b.setAttribute('aria-pressed', !!w.flat === f); return b; })));
    this.node.append(el('p', { className: 'sub', textContent: 'Drag the white dot to move it out of the way.' }));
    this.node.append(el('div', { className: 'acts' }, flat ? el('button', { textContent: 'Lay all wires flat', onclick: () => this.app.tidy() }) : null, el('button', { textContent: 'Delete', onclick: () => this.app.remove(w.id) })));
  }
  tick(t) { if (this.node.hidden || t - (this.t || 0) < 0.12) return; this.t = t; for (const f of this.live) f(); }
}

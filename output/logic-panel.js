// Results for logic circuits: the timing diagram, its table, and truth tables.
import { signals, show } from '../logic/sim.js';
import { PAPER, screen } from './theme.js';
import { toCSV, download, safeName, canvasImage } from './files.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const FONT = '"Barlow Semi Condensed", "Arial Narrow", sans-serif';
const LANE = 34, LEFT = 84, MOST = 24;

// Each step is one change: a clock edge or a switch. Steps are spaced evenly.
export function drawTiming(ctx, w, h, { title, rows, lanes, first }, T = PAPER) {
  ctx.save();
  ctx.fillStyle = T.bg; ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  let top = 6;
  if (title) { ctx.fillStyle = T.ink; ctx.font = `600 17px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(title, 14, 20); top = 38; }
  const right = w - 12, dx = (right - LEFT) / Math.max(1, rows.length), bottom = top + lanes.length * LANE;
  const every = [1, 2, 5, 10, 20, 50].find((k) => k * dx >= 24) || 100;
  ctx.font = `400 13px ${FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 1;
  rows.forEach((_, k) => {
    const n = first + k;
    if (n % every) return;
    ctx.strokeStyle = T.grid; ctx.beginPath(); ctx.moveTo(LEFT + k * dx, top); ctx.lineTo(LEFT + k * dx, bottom); ctx.stroke();
    ctx.fillStyle = T.soft; ctx.fillText(String(n), LEFT + k * dx, bottom + 11);
  });
  ctx.fillStyle = T.ink; ctx.fillText('Step', (LEFT + right) / 2, bottom + 27);
  lanes.forEach((s, j) => {
    const hi = top + j * LANE + 8, lo = hi + 19;
    ctx.textAlign = 'right'; ctx.fillStyle = T.ink; ctx.font = `500 14px ${FONT}`; ctx.fillText(s.name, LEFT - 9, (hi + lo) / 2, LEFT - 14);
    let prev;
    for (let k = 0; k < rows.length; k++) {
      const v = rows[k].values.get(s.node) ?? null, x = LEFT + k * dx, X = x + dx;
      if (v == null) { ctx.fillStyle = T.unknown; ctx.fillRect(x, hi, dx + 0.5, lo - hi); }
      else {
        const y = v ? hi : lo;
        if (v) { ctx.fillStyle = T.wash; ctx.fillRect(x, hi, dx + 0.5, lo - hi); }
        ctx.strokeStyle = v ? T.high : T.ink; ctx.lineWidth = 2; ctx.shadowColor = T.high; ctx.shadowBlur = v ? T.glow : 0; ctx.beginPath();
        if (prev != null && prev !== v) { ctx.moveTo(x, prev ? hi : lo); ctx.lineTo(x, y); } else ctx.moveTo(x, y);
        ctx.lineTo(X, y); ctx.stroke(); ctx.shadowBlur = 0;
      }
      prev = v;
    }
  });
  ctx.restore();
}
export const timingHeight = (n, title) => (title ? 38 : 6) + n * LANE + 40;

export class LogicPanel {
  constructor(app) { this.app = app; this.view = 'graph'; new ResizeObserver(() => { if (this.canvas) this.paint(); }).observe($('view')); }
  show(res) {
    this.res = res; $('results').hidden = false;
    for (const b of $('views').children) b.onclick = () => { this.view = b.dataset.view; this.render(); };
    $('csv').onclick = () => download(`${safeName(this.app.doc.name)}-${res.kind === 'truth' ? 'truth-table' : 'timing'}.csv`, new Blob([toCSV([this.table()])], { type: 'text/csv' }));
    $('png').onclick = () => (res.kind === 'truth' ? this.app.saveCircuitImage() : this.savePNG());
    this.render();
  }
  hide() { this.res = null; this.canvas = null; $('results').hidden = true; $('view').replaceChildren(); }

  lanes() {
    const all = signals(this.res.netlist, this.app.library), doc = this.app.doc;
    if (!doc.traces?.some((k) => all.some((s) => s.key === k))) { doc.traces = (all.some((s) => s.main && s.role !== 'input') ? all.filter((s) => s.main) : all).slice(0, MOST).map((s) => s.key); this.app.autosave(); }
    this.rest = all.filter((s) => !doc.traces.includes(s.key));
    return doc.traces.map((k) => all.find((s) => s.key === k)).filter(Boolean);
  }
  table() {
    if (this.res.kind === 'truth') { const heads = [...this.res.inputs, ...this.res.outputs]; return { heads, csvHeads: heads, rows: this.res.rows.map((r) => r.map(show)) }; }
    const { sim } = this.res, heads = ['Step', 'Time', 'Change', ...this.on.map((s) => s.name)];
    return { heads, csvHeads: heads.map((h) => (h === 'Time' ? 'Time (s)' : h)), rows: sim.history.map((h, k) => [String(k + sim.dropped), { n: h.time, unit: 's' }, h.event, ...this.on.map((s) => show(h.values.get(s.node)))]) };
  }
  render() {
    const { res } = this, truth = res.kind === 'truth';
    $('views').hidden = truth; $('png').textContent = truth ? 'Save circuit image' : 'Save graph';
    for (const b of $('views').children) b.setAttribute('aria-selected', b.dataset.view === this.view);
    this.canvas = null; $('traces').replaceChildren(); $('view').replaceChildren();
    if (!truth) {
      this.on = this.lanes();
      const set = (t) => { this.app.doc.traces = t; this.app.autosave(); this.render(); };
      for (const s of this.on) { const b = el('button', { textContent: s.name, onclick: () => set(this.app.doc.traces.filter((k) => k !== s.key)) }); b.setAttribute('aria-label', `Remove ${s.name}`); b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'); $('traces').append(b); }
      if (this.rest.length && this.on.length < MOST) { const pick = el('select', { ariaLabel: 'Add a signal' }, el('option', { value: '', textContent: 'Add signal' }), ...this.rest.map((s) => el('option', { value: s.key, textContent: s.name }))); pick.onchange = () => set([...this.app.doc.traces, pick.value]); $('traces').append(pick); }
    }
    const notes = truth ? res.notes : res.sim.notes;
    if (truth || this.view === 'table') {
      const t = this.table(), rows = t.rows.slice(-400), split = truth ? res.inputs.length : 0;
      const text = (c) => (typeof c === 'object' ? `${Number(c.n.toPrecision(6))} s` : c);
      const box = el('table', { className: 'bits' }, el('thead', {}, el('tr', {}, ...t.heads.map((h) => el('th', { textContent: h, scope: 'col' })))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((c, k) => el('td', { textContent: text(c), className: split && k === split ? 'split' : '' }))))));
      $('view').append(el('div', { className: 'tables' }, box));
      if (t.rows.length > 400) $('view').append(el('div', { className: 'under' }, el('p', { textContent: `Showing the last 400 of ${t.rows.length} steps. The CSV has them all.` })));
    } else {
      this.canvas = el('canvas'); this.canvas.setAttribute('role', 'img'); this.canvas.setAttribute('aria-label', 'Timing diagram. The Table view has the same values.');
      const box = el('div', { className: 'timing' }, this.canvas); box.style.height = `${timingHeight(this.on.length)}px`;
      $('view').append(box);
      this.paint();
    }
    const under = el('div', { className: 'under' }, ...notes.map((n) => el('p', { textContent: n })));
    if (!truth && this.view === 'graph') under.prepend(el('p', { textContent: 'One step is one clock edge or switch change. Gate delays are too short to show.' }));
    if (truth && res.rows.some((r) => r.includes(null))) under.prepend(el('p', { textContent: '? means the value can’t be known, usually because an input is not connected.' }));
    if (under.children.length) $('view').append(under);
  }
  update() { if (!this.res || this.res.kind === 'truth') return; if (this.view === 'table') this.render(); else if (this.canvas) this.paint(); }
  window(width) { const { sim } = this.res, most = Math.max(8, Math.floor((width - LEFT) / 20)), from = Math.max(0, sim.history.length - most); return { rows: sim.history.slice(from), first: from + sim.dropped, lanes: this.on }; }
  paint() {
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight, s = Math.min(3, devicePixelRatio || 1);
    if (!w || !h) return;
    c.width = Math.round(w * s); c.height = Math.round(h * s);
    const g = c.getContext('2d'); g.scale(s, s);
    drawTiming(g, w, h, this.window(w), screen());
  }
  async savePNG() {
    if (!this.on.length) return this.app.toast('Add a signal first.');
    await document.fonts.ready;
    const w = 900, h = timingHeight(this.on.length, true);
    try { download(`${safeName(this.app.doc.name)}-timing.png`, await canvasImage(w, h, 2, (g) => drawTiming(g, w, h, { title: this.app.doc.name, ...this.window(w) }))); } catch (e) { this.app.toast(e.message); }
  }
}

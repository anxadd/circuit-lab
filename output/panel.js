// The results panel: which traces are on, the graph, the table and exports.
import { drawChart, drawPhasors } from './plot.js';
import { QUANTITY, COLORS, traceList, readTrace, readSeries, measure, interp } from './traces.js';
import { dcTables, timeTable, varyTable, phasorTable, powerTable, sweepTable, sweepColumns, unwrap } from './tables.js';
import { toCSV, download, safeName, canvasImage } from './files.js';
import { describeResponse } from '../engine/index.js';
import * as C from '../engine/complex.js';
import { format } from '../parts/units.js';
import { screen, PAPER } from './theme.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const show = (v, unit) => (unit === 'dB' ? (Number.isFinite(v) ? `${v.toFixed(2).replace('-', '−')} dB` : '−∞ dB') : format(v, unit));
const cellText = (c) => (c && typeof c === 'object' ? show(c.n, c.unit) : c);

export class Panel {
  constructor(app) {
    this.app = app; this.res = null; this.view = 'graph';
    $('closeResults').onclick = () => app.clearResults();
    new ResizeObserver(() => { if (this.res && this.chart) this.paint(); }).observe($('view'));
  }

  // Traces that are on, in fixed colour slots, skipping any with no reading.
  active() {
    const all = traceList(this.app.doc, this.app.library);
    const readable = (t) => (this.res.kind === 'time' ? readSeries(t, this.res) : readTrace(t, (this.res.points ? this.res.points[0] : this.res).parts)) != null;
    if (!this.app.doc.traces?.some((k) => all.some((t) => t.key === k && readable(t)))) {
      const meters = all.filter((t) => t.meter && readable(t));
      const plain = all.filter((t) => !t.meter && readable(t) && !this.app.partIsSource(t.id));
      this.app.doc.traces = (meters.length ? meters : plain.filter((t) => t.unit === (this.res.kind === 'vary' ? 'A' : 'V')).slice(0, this.res.kind === 'vary' ? 1 : 3).concat(this.res.kind === 'phasor' ? plain.filter((t) => t.unit === 'A').slice(0, 1) : [])).slice(0, 6).map((t) => t.key);
      this.app.autosave();
    }
    this.all = all.filter(readable);
    return this.app.doc.traces.map((k, i) => { const t = this.all.find((x) => x.key === k); return t && { ...t, color: COLORS[i], slot: i }; }).filter(Boolean);
  }

  show(res) {
    this.res = res; $('results').hidden = false; this.pinned = null;
    this.fresh = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : performance.now();
    for (const b of $('views').children) b.onclick = () => { this.view = b.dataset.view; this.render(); };
    $('csv').onclick = () => this.saveCSV();
    $('png').onclick = () => this.savePNG();
    this.render();
  }
  hide() { this.res = null; this.chart = null; $('results').hidden = true; $('view').replaceChildren(); }

  render() {
    const { res } = this;
    if (!res) return;
    const dc = res.kind === 'dc', view = dc ? 'table' : this.view;
    $('views').hidden = dc; $('png').textContent = dc ? 'Save circuit image' : 'Save graph';
    for (const b of $('views').children) b.setAttribute('aria-selected', b.dataset.view === view);
    this.chart = null;
    $('view').replaceChildren(); $('view').scrollTop = 0; $('traces').replaceChildren();
    if (dc) { this.tables = dcTables(res, traceList(this.app.doc, this.app.library)); this.showTables(this.tables, res.notes); return; }

    const on = (this.on = this.active());
    for (const t of on) {
      const b = el('button', { title: `Remove ${t.name}`, onclick: () => { this.app.doc.traces[t.slot] = null; this.app.autosave(); this.render(); } }, el('i'), t.name);
      b.firstChild.style.background = screen().trace(t.color);
      b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>');
      b.setAttribute('aria-label', `Remove ${t.name}`);
      $('traces').append(b);
    }
    const rest = this.all.filter((t) => !on.some((o) => o.key === t.key));
    if (rest.length && on.length < COLORS.length) {
      const s = el('select', { ariaLabel: 'Add a trace' }, el('option', { value: '', textContent: 'Add trace' }), ...rest.map((t) => el('option', { value: t.key, textContent: t.name })));
      s.onchange = () => { const tr = this.app.doc.traces, live = new Set(on.map((o) => o.slot)); let k = 0; while (live.has(k)) k++; tr[k] = s.value; for (let j = 0; j < tr.length; j++) tr[j] ??= null; this.app.autosave(); this.render(); };
      $('traces').append(s);
    }
    if (res.kind === 'sweep') {
      this.inUnit = this.app.sourceUnit(res.source);
      if (on.some((t) => t.unit === this.inUnit)) $('traces').append(el('button', { textContent: this.app.doc.run.db ? 'Show as ratio' : 'Show in dB', onclick: () => { this.app.doc.run.db = !this.app.doc.run.db; this.app.autosave(); this.render(); } }));
    }
    if (res.kind === 'time') $('traces').prepend(el('button', { id: 'replay', textContent: this.app.replay ? 'Pause' : 'Replay', onclick: () => (this.app.replay ? this.app.pauseReplay() : this.app.startReplay()) }));
    if (res.kind === 'phasor') $('traces').append(el('button', { textContent: this.app.doc.run.peak ? 'Show RMS' : 'Show peak', onclick: () => { this.app.doc.run.peak = !this.app.doc.run.peak; this.app.autosave(); this.app.refresh(); this.render(); } }));

    const peak = this.app.doc.run.peak;
    this.tables = res.kind === 'time' ? [timeTable(res, on)] : res.kind === 'vary' ? [varyTable(res, on)] : res.kind === 'phasor' ? [phasorTable(res, on, peak), powerTable(res)] : [sweepTable(res, on, this.inUnit)];
    if (view === 'table') return this.showTables(this.tables, res.notes);
    if (res.kind === 'phasor') this.phasorChart(); else this.lineChart();
  }

  showTables(tables, notes = []) {
    const box = el('div', { className: 'tables' });
    for (const t of tables) {
      const every = Math.max(1, Math.ceil(t.rows.length / 400)), rows = t.rows.filter((_, k) => k % every === 0 || k === t.rows.length - 1);
      const table = el('table', {}, el('thead', {}, el('tr', {}, ...t.heads.map((h) => el('th', { textContent: h, scope: 'col' })))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((c) => el('td', { textContent: cellText(c) }))))));
      if (t.title) table.prepend(el('caption', { textContent: t.title }));
      const d = el('div', {}, table);
      if (every > 1) d.prepend(el('p', { className: 'foot', textContent: `Showing one row in ${every}. The CSV has all ${t.rows.length.toLocaleString('en')}.` }));
      if (t.foot) d.append(el('p', { className: 'foot', textContent: t.foot }));
      box.append(d);
    }
    $('view').append(box);
    if (notes.length) $('view').append(el('div', { className: 'under' }, ...notes.map((n) => el('p', { textContent: n }))));
  }

  spec() {
    const { res, on } = this, title = this.app.doc.name;
    const split = (unit) => on.filter((t) => t.unit === unit);
    if (res.kind === 'time' || res.kind === 'vary') {
      const time = res.kind === 'time', flip = !time && res.x[0] > res.x.at(-1), x = time ? res.t : flip ? [...res.x].reverse() : res.x;
      const y = (t) => { if (time) return readSeries(t, res); const v = res.points.map((p) => readTrace(t, p.parts)); return flip ? v.reverse() : v; };
      const panes = [...new Set(on.map((t) => t.unit))].map((unit) => ({ label: QUANTITY[unit] || '', unit, plain: unit === 'rpm', series: split(unit).map((t) => ({ name: t.name, color: t.color, x, y: y(t), unit })) }));
      return { title, x: time ? { label: 'Time', unit: 's', min: 0, max: res.t.at(-1) } : { label: res.label, unit: res.unit, min: x[0], max: x.at(-1) }, panes };
    }
    const cols = sweepColumns(res.fine, on), db = this.app.doc.run.db, ratio = cols.filter((c) => c.trace.unit === this.inUnit), other = cols.filter((c) => c.trace.unit !== this.inUnit);
    const s = (c, y, unit) => ({ name: c.trace.name, color: c.trace.color, x: res.fine.f, y, unit });
    const panes = [];
    if (ratio.length) panes.push(db ? { label: 'Gain', unit: 'dB', plain: true, series: ratio.map((c) => s(c, c.db, 'dB')) } : { label: 'Gain', unit: '', plain: true, fromZero: true, series: ratio.map((c) => s(c, c.gain, '')) });
    for (const u of new Set(other.map((c) => c.trace.unit))) panes.push({ label: `${QUANTITY[u]} for 1 ${this.inUnit} in`, unit: u, plain: u === 'rpm', fromZero: true, series: other.filter((c) => c.trace.unit === u).map((c) => s(c, c.gain, u)) });
    const ph = cols.flatMap((c) => c.phase).filter(Number.isFinite);
    if (ph.length) {
      let lo = Math.floor((Math.min(...ph) + 0.01) / 45) * 45, hi = Math.ceil((Math.max(...ph) - 0.01) / 45) * 45;
      if (lo === hi) { lo -= 45; hi += 45; }
      const st = hi - lo > 270 ? 90 : 45, ticks = []; for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) ticks.push(v);
      panes.push({ label: 'Phase', unit: '°', plain: true, range: [lo - 5, hi + 5], ticks, series: cols.map((c) => s(c, c.phase, '°')) });
    }
    this.facts = cols.map((c) => ({ t: c.trace, ratio: c.trace.unit === this.inUnit, d: describeResponse(res, (p) => readTrace(c.trace, p.parts)) }));
    const cuts = this.facts.flatMap((f) => f.d.cutoffs || []);
    return { title, x: { label: 'Frequency', unit: 'Hz', log: true, min: res.f[0], max: res.f.at(-1) }, panes, marks: cuts.length <= 2 ? cuts.map((x) => ({ x, text: `−3 dB, ${format(x, 'Hz')}` })) : [] };
  }

  lineChart() {
    const { res, on } = this;
    if (!on.length) return $('view').append(el('div', { className: 'under' }, el('p', { textContent: 'Add a trace to see a graph.' })));
    this.spec_ = this.spec();
    const main = el('canvas'), over = el('canvas'), tip = el('div', { id: 'tip', hidden: true });
    this.chart = { main, over, tip };
    const box = el('div', { className: `chart${this.spec_.panes.length > 1 ? ' two' : ''}` }, main, over, tip), under = el('div', { className: 'under' });
    main.setAttribute('role', 'img'); main.setAttribute('aria-label', `Graph of ${on.map((t) => t.name).join(', ')}. The Table view has the same numbers.`);
    $('view').append(box, under);
    const move = (e) => { if (this.app.replay) this.app.pauseReplay(); const r = box.getBoundingClientRect(); this.cursor(e.clientX - r.left, e.clientY - r.top); };
    box.onpointerdown = move; box.onpointermove = move;
    box.onpointerleave = (e) => { if (e.pointerType === 'mouse') this.cursor(null); };

    if (res.kind === 'time') {
      const rows = on.map((t) => { const m = measure(res.t, readSeries(t, res)); return [t.name, ...[m.hi, m.lo, m.mean, m.rms].map((v) => ({ n: v, unit: t.unit }))]; });
      under.append(el('table', {}, el('thead', {}, el('tr', {}, ...['Over this run', 'Highest', 'Lowest', 'Average', 'RMS'].map((h) => el('th', { textContent: h })))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((c) => el('td', { textContent: cellText(c) })))))));
      under.append(el('p', { textContent: 'These cover the whole run, start-up included. For steady values, use Phasor.' }));
    } else if (res.kind === 'sweep') {
      for (const { t, ratio, d } of this.facts) {
        const p = el('p', {}, el('strong', { textContent: `${t.name}: ` }));
        if (d.reason) p.append(d.reason);
        else {
          const g = ratio ? `${format(d.peak, '')} (${show(20 * Math.log10(d.peak), 'dB')})` : `${format(d.peak, t.unit)} per 1 ${this.inUnit}`;
          p.append(`peak ${g}${d.interior ? ` at ${format(d.peakF, 'Hz', 5)}` : ''}. `, d.cutoffs.length ? `3 dB below the peak at ${d.cutoffs.map((x) => format(x, 'Hz', 5)).join(' and ')}.` : 'No −3 dB point in this range.');
          if (d.interior && d.cutoffs.length === 2) p.append(` Bandwidth ${format(d.cutoffs[1] - d.cutoffs[0], 'Hz', 5)}, Q = ${Number((d.peakF / (d.cutoffs[1] - d.cutoffs[0])).toPrecision(4))}.`);
        }
        under.append(p);
      }
    }
    for (const n of res.notes) under.append(el('p', { textContent: n }));
    this.paint();
  }

  phasorChart() {
    const { res, on } = this, peak = this.app.doc.run.peak;
    const main = el('canvas'); this.chart = { main };
    main.setAttribute('role', 'img'); main.setAttribute('aria-label', 'Phasor diagram. The Table view has the same numbers.');
    const box = el('div', { className: 'chart' }, main), under = el('div', { className: 'under' });
    box.style.minHeight = '250px';
    $('view').append(box, under);
    under.append(el('p', {}, el('strong', { textContent: `At ${format(res.f, 'Hz', 6)}, ${peak ? 'peak' : 'RMS'}: ` }), on.map((t) => { const v = readTrace(t, res.parts), m = C.abs(v); return `${t.name} = ${format(peak ? m : m / Math.SQRT2, t.unit)}${m > 1e-15 ? ` ∠ ${format(Math.abs(C.deg(v)) < 1e-9 ? 0 : C.deg(v), '°')}` : ''}`; }).join(', ')));
    under.append(el('p', { textContent: 'Angles are measured from a sine wave with zero phase.' }));
    for (const n of res.notes) under.append(el('p', { textContent: n }));
    this.paint();
  }

  draw(g, w, h, title, theme = PAPER, reveal = 1) {
    if (this.res.kind !== 'phasor') return drawChart(g, w, h, this.spec_, { title, theme, reveal });
    const items = this.on.map((t) => ({ name: t.name, unit: t.unit, color: t.color, value: readTrace(t, this.res.parts) })), both = new Set(items.map((i) => i.unit)).size > 1;
    drawPhasors(g, w, h, items, { title: title && `${this.app.doc.name}, ${format(this.res.f, 'Hz', 6)}`, note: both ? 'Currents are dashed and have their own scale' : '', theme });
    return null;
  }
  paint() {
    const { main, over } = this.chart, w = main.clientWidth, h = main.clientHeight, s = Math.min(3, devicePixelRatio || 1);
    if (!w || !h) return;
    for (const c of [main, over]) if (c) { c.width = Math.round(w * s); c.height = Math.round(h * s); }
    const g = main.getContext('2d'); g.scale(s, s);
    // A new result is drawn on from left to right, like a scope trace.
    const t = this.fresh ? Math.min(1, (performance.now() - this.fresh) / 650) : 1;
    this.layout = this.draw(g, w, h, false, screen(), 1 - (1 - t) ** 3);
    if (t < 1) { cancelAnimationFrame(this.frame); this.frame = requestAnimationFrame(() => this.chart && this.paint()); } else this.fresh = 0;
    if (this.chart.tip && this.pinned == null) this.cursor(null);
  }
  // Puts the marker at a moment of a Time run, without the reading box.
  mark(t) {
    if (!this.chart?.over || !this.layout) return;
    this.pinned = t; this.cursor(this.layout.px(t), 0, true);
  }
  cursor(x, y, quiet) {
    const { over, tip } = this.chart, L = this.layout, s = over.width / over.clientWidth, g = over.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, over.width, over.height); tip.hidden = true;
    if (x == null || !L || x < L.left - 8 || x > L.right + 8) return;
    let at = Math.max(L.spec.x.min, Math.min(L.spec.x.max, L.toX(x)));
    if (this.res.kind === 'sweep') at = this.res.fine.f.reduce((b, f) => (Math.abs(Math.log(f / at)) < Math.abs(Math.log(b / at)) ? f : b));
    g.scale(s, s); g.strokeStyle = screen().soft; g.lineWidth = 1;
    const px = L.px(at);
    tip.replaceChildren(el('span', { className: 'x', textContent: format(at, L.spec.x.unit, 5) }));
    for (const { t, b, py, pane } of L.panes) {
      g.beginPath(); g.moveTo(px, t); g.lineTo(px, b); g.stroke();
      for (const q of pane.series) {
        const v = interp(q.x, q.y, at), i = el('i'); i.style.background = screen().trace(q.color);
        tip.append(i, `${q.name}${L.panes.length > 1 && pane.label === 'Phase' ? ' phase' : ''}`, el('b', { textContent: show(v, q.unit) }));
        if (Number.isFinite(v)) { g.beginPath(); g.arc(px, py(v), 4.5, 0, 7); g.fillStyle = screen().trace(q.color); g.fill(); g.strokeStyle = screen().ring; g.lineWidth = 2; g.stroke(); g.strokeStyle = screen().soft; g.lineWidth = 1; }
      }
    }
    if (quiet) return;
    if (this.res.kind === 'time') this.app.showMoment(at);
    tip.hidden = false;
    const W = over.clientWidth, H = over.clientHeight;
    tip.style.left = `${px + tip.offsetWidth + 14 > W ? Math.max(2, px - tip.offsetWidth - 12) : px + 12}px`;
    tip.style.top = `${Math.max(2, Math.min(H - tip.offsetHeight - 4, y - tip.offsetHeight / 2))}px`;
  }

  saveCSV() { download(`${safeName(this.app.doc.name)}-${this.res.kind}.csv`, new Blob([toCSV(this.tables)], { type: 'text/csv' })); }
  async savePNG() {
    if (this.res.kind === 'dc') return this.app.saveCircuitImage();
    if (!this.on.length) return this.app.toast('Add a trace first.');
    if (!this.spec_ || this.view !== 'graph') { if (this.res.kind !== 'phasor') this.spec_ = this.spec(); }
    await document.fonts.ready;
    const phasor = this.res.kind === 'phasor', w = phasor ? 700 : 900, h = phasor ? 640 : 60 + 300 * Math.max(1, this.spec_.panes.length);
    try { download(`${safeName(this.app.doc.name)}-${this.res.kind}.png`, await canvasImage(w, h, 2, (g) => this.draw(g, w, h, true))); } catch (e) { this.app.toast(e.message); }
  }
}

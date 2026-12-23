// The Lab report window. The table fills itself in from the simulation as you
// type, and nothing can be exported until every reading is real.
import { batteries, ohmsText, meters, heading, parseSupply, resistorLine, readings, splitHeading } from './report.js';
import { makeReport } from './docx.js';
import { download, safeName, svgImage, fontCSS } from './files.js';
import { sheetImage } from '../editor/view.js';
import { toNetlist } from '../editor/document.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const lower = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

export function openReport(app) {
  const doc = app.doc, lib = app.library, all = meters(doc, lib), cells = batteries(doc);
  const r = doc.report || {}, ids = new Set(all.map((t) => t.key));
  const state = {
    no: r.no ?? '', name: r.name ?? '', caption: r.caption ?? null, supply: r.supply ?? '',
    source: cells.includes(r.source) ? r.source : cells[0] || null,
    cols: r.cols ? r.cols.filter((c) => ids.has(c.key)) : all.map((t) => ({ key: t.key, head: heading(t) })),
  };
  const caption = () => state.caption ?? (lower(state.name) || '');
  let table = null;
  const preview = el('div', { className: 'preview' }), go = el('button', { className: 'primary', textContent: 'Export .docx' });

  const refresh = () => {
    app.doc.report = { ...state, cols: state.cols.map((c) => ({ ...c })) }; app.autosave();
    table = null; preview.replaceChildren();
    const say = (t, bad) => preview.append(el('p', { className: bad ? 'why' : 'hint', textContent: t }));
    const s = parseSupply(state.supply);
    if (!cells.length) say('This report steps a battery through your voltages, so the circuit needs one.', true);
    else if (!all.length) say('Add ammeters or voltmeters to the circuit. Each one becomes a column.', true);
    else if (s.error) say(s.error, state.supply.trim() !== '');
    else if (state.cols.some((c) => !c.head.trim())) say('Every column needs a heading.', true);
    else {
      try {
        table = readings(toNetlist(doc, lib).netlist, lib, { source: state.source, values: s.values, cols: state.cols });
        const th = (h) => { const [a, b] = splitHeading(h), e = el('th', { textContent: a, scope: 'col' }); if (b) e.append(el('sub', { textContent: b })); return e; };
        preview.append(el('p', { className: 'hint', textContent: resistorLine(doc) }), el('div', { className: 'scroll' }, el('table', { className: 'bits' }, el('thead', {}, el('tr', {}, ...table.heads.map(th))), el('tbody', {}, ...table.rows.map((row) => el('tr', {}, ...row.map((c) => el('td', { textContent: c }))))))));
        table.notes.forEach((n) => say(n));
      } catch (e) { if (e.name !== 'SolveError') throw e; say(e.message, true); }
    }
    go.disabled = !table;
  };

  const text = (label, value, onInput, extra = {}) => { const id = `r-${label.replace(/\W+/g, '-')}`, i = el('input', { id, value, autocomplete: 'off', ...extra }); i.oninput = () => { onInput(i.value); refresh(); }; return [el('div', { className: 'field wide' }, el('label', { htmlFor: id, textContent: label }), i), i]; };
  const [no] = text('Experiment no', state.no, (v) => { state.no = v; }, { maxLength: 20 });
  const [cap, capInput] = text('Figure 1: Circuit for', caption(), (v) => { state.caption = v; }, { maxLength: 160 });
  const [name] = text('Experiment name', state.name, (v) => { state.name = v; if (state.caption === null) capInput.value = caption(); }, { maxLength: 160 });
  const [vs] = text('Vs values', state.supply, (v) => { state.supply = v; }, { placeholder: '6, 8, 10, 12, 14, 16, 18' });
  const src = el('select', { id: 'r-src' }, ...cells.map((c) => el('option', { value: c, textContent: c }))); src.value = state.source || '';
  src.onchange = () => { state.source = src.value; refresh(); };

  // Ticking a meter adds its column at the end, so you choose the order.
  const list = el('div', { className: 'cols' });
  const drawCols = () => list.replaceChildren(...[...state.cols.map((c) => all.find((t) => t.key === c.key)), ...all.filter((t) => !state.cols.some((c) => c.key === t.key))].map((t) => {
    const c = state.cols.find((x) => x.key === t.key), tick = el('input', { type: 'checkbox', checked: !!c, id: `r-m-${t.key}` });
    tick.onchange = () => { state.cols = tick.checked ? [...state.cols, { key: t.key, head: heading(t) }] : state.cols.filter((x) => x.key !== t.key); drawCols(); refresh(); };
    const head = el('input', { value: c ? c.head : heading(t), disabled: !c, maxLength: 30, ariaLabel: `Heading for ${t.name}` });
    head.oninput = () => { c.head = head.value; refresh(); };
    return el('div', {}, tick, el('label', { htmlFor: tick.id, textContent: t.name }), head);
  }));
  drawCols();

  go.onclick = async () => {
    if (!table) return;
    go.disabled = true; go.textContent = 'Making the file';
    try {
      const pic = sheetImage(doc, lib, { values: Object.fromEntries(doc.parts.filter((p) => p.type === 'resistor').map((p) => [p.id, ohmsText(p.params.r)])) }, await fontCSS()), png = new Uint8Array(await (await svgImage(pic.svg, pic.w, pic.h, 3)).arrayBuffer());
      const font = async (n) => { const f = await fetch(new URL(`../assets/report/Lexend-${n}.ttf`, import.meta.url)); if (!f.ok) throw new Error('the report font is missing'); return new Uint8Array(await f.arrayBuffer()); };
      const file = makeReport({ no: state.no.trim(), name: state.name.trim(), caption: caption().trim(), resistors: resistorLine(doc), heads: table.heads, rows: table.rows }, { data: png, w: pic.w, h: pic.h }, { regular: await font('regular'), bold: await font('bold') });
      download(`${safeName(state.name || doc.name)}.docx`, new Blob([file], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
      app.toast('Lab report exported.');
    } catch (e) { app.toast(`The report couldn't be made: ${e.message}`); }
    go.textContent = 'Export .docx'; go.disabled = !table;
  };

  app.dialog('Lab report', el('div', { className: 'report' }, no, name, cap, vs,
    ...(cells.length > 1 ? [el('div', { className: 'field wide' }, el('label', { htmlFor: 'r-src', textContent: 'Which battery is Vs' }), src)] : []),
    ...(all.length ? [el('h3', { textContent: 'Columns after Obs. and Vs, in the order you tick them' }), list] : []),
    el('h3', { textContent: 'Data table' }), preview, el('div', { className: 'row' }, go)));
  refresh();
}

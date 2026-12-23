// The Lab report window. The table fills itself in from the simulation as you
// type, and nothing can be exported until every reading is real.
import { formatColumn, batteries, ohmsText, meters, heading, parseSupply, resistorLine, readings, splitHeading, compare, typed, typedText, REAL_NOTE } from './report.js';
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
  Object.assign(state, { from: r.from || 'circuit', compare: !!r.compare, own: structuredClone(r.own || {}), ...(r.bench ? { bench: r.bench } : {}) });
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
        const { notes, units } = table; taken(s.values, say);
        if (table) { preview.append(el('p', { className: 'hint', textContent: resistorLine(doc) }), bits(table.heads, table.rows, (c, i, k) => (state.from === 'own' && k > 1 ? box(c, i, k - 2) : c))); if (state.from === 'own') say(`Type what your meters showed${units.includes('A') ? '. A plain number in a current column means mA' : ''}.`); notes.forEach((n) => say(n)); }
      } catch (e) { if (e.name !== 'SolveError') throw e; say(e.message, true); }
    }
    go.disabled = !table; if (table) preview.append(under); foot();
  };
  // Swaps the worked-out readings for the bench's or your own, and adds the
  // comparison. Throws nothing: it explains instead.
  const taken = (values, say) => {
    const theory = table.raw, units = table.units, keys = state.cols.map((c) => c.key); let measured = null;
    if (state.from === 'bench') {
      const b = state.bench, near = (x, y) => Math.abs(x - y) <= 1e-6 * Math.max(Math.abs(x), Math.abs(y), 1e-9), fits = b && b.supply.length === values.length && values.every((v, k) => near(v, b.supply[k])) && keys.every((k, j) => b.raw[k]?.length === values.length && theory[j].every((t, i) => near(t, b.theory[k]?.[i])));
      if (!fits) { table = null; say('The bench readings don’t match any more: the circuit, the Vs values or the columns have changed. Take the readings again on the bench, or pick another source above.', true); return; }
      measured = keys.map((k) => b.raw[k]); table.rows = values.map((v, i) => [String(i + 1), table.rows[i][1], ...measured.map((c, k) => formatColumn(c, units[k])[i])]); table.note = REAL_NOTE;
    } else if (state.from === 'own') {
      measured = keys.map((k, j) => values.map((_, i) => typed(state.own[k]?.[i], units[j]))); table.rows = values.map((v, i) => [String(i + 1), table.rows[i][1], ...keys.map((k, j) => (measured[j][i] == null ? '' : typedText(state.own[k][i], units[j])))]);
      const left = measured.flat().filter((v) => v == null).length; table.missing = left;
    }
    if (measured && state.compare) table.extra = compare(theory, measured, state.cols, units, values);
  };
  const bits = (heads, rows, cellOf = (c) => c) => { const th = (h) => { const [a, b] = splitHeading(h), e = el('th', { textContent: a, scope: 'col' }); if (b) e.append(el('sub', { textContent: b })); return e; }; return el('div', { className: 'scroll' }, el('table', { className: 'bits' }, el('thead', {}, el('tr', {}, ...heads.map(th))), el('tbody', {}, ...rows.map((row, i) => el('tr', {}, ...row.map((c, k) => el('td', {}, cellOf(c, i, k)))))))); };
  const under = el('div'), box = (value, i, j) => { const key = state.cols[j].key, inp = el('input', { className: 'cell', value: state.own[key]?.[i] || '', inputMode: 'text', autocomplete: 'off', ariaLabel: `${state.cols[j].head}, row ${i + 1}, in ${table.units[j] === 'A' ? 'mA' : 'V'}` }); inp.oninput = () => { (state.own[key] ||= [])[i] = inp.value; for (let k = 0; k < i; k++) state.own[key][k] ??= ''; const vals = parseSupply(state.supply).values; app.doc.report.own = structuredClone(state.own); app.autosave(); table = readings(toNetlist(doc, lib).netlist, lib, { source: state.source, values: vals, cols: state.cols }); taken(vals, () => {}); foot(); inp.classList.toggle('bad', !!inp.value.trim() && typed(inp.value, table.units[j]) == null); }; return inp; };
  const foot = () => { under.replaceChildren(); if (!table) return; if (table.missing) under.append(el('p', { className: 'why', textContent: `${table.missing} ${table.missing > 1 ? 'readings are' : 'reading is'} still empty or can’t be read as a number. Fill them all in to export.` })); if (table.note) under.append(el('p', { className: 'hint', textContent: `This line goes under the table: “${table.note}”` })); if (table.extra) under.append(el('h3', { textContent: 'Calculated values' }), bits(table.extra.theory.heads, table.extra.theory.rows), el('h3', { textContent: 'Percentage error' }), bits(table.extra.errors.heads, table.extra.errors.rows)); go.disabled = !!table.missing; };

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
      const file = makeReport({ no: state.no.trim(), name: state.name.trim(), caption: caption().trim(), resistors: resistorLine(doc), heads: table.heads, rows: table.rows, note: table.note, extra: table.extra }, { data: png, w: pic.w, h: pic.h }, { regular: await font('regular'), bold: await font('bold') });
      download(`${safeName(state.name || doc.name)}.docx`, new Blob([file], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
      app.toast('Lab report exported.');
    } catch (e) { app.toast(`The report couldn't be made: ${e.message}`); }
    go.textContent = 'Export .docx'; go.disabled = !table;
  };

  const from = el('select', { id: 'r-from' }, el('option', { value: 'circuit', textContent: 'Worked out from this circuit' }), ...(state.bench ? [el('option', { value: 'bench', textContent: 'From the 3D bench, real-world parts' })] : []), el('option', { value: 'own', textContent: 'My own, typed in from the lab' })); from.value = state.from; if (!from.value) from.value = state.from = 'circuit';
  const tick = el('input', { type: 'checkbox', id: 'r-err', checked: state.compare }), errors = el('div', { className: 'tick' }, tick, el('label', { htmlFor: 'r-err', textContent: 'Add calculated values and percentage error under the table' })); tick.onchange = () => { state.compare = tick.checked; refresh(); };
  from.onchange = () => { state.from = from.value; if (state.from !== 'circuit') { state.compare = tick.checked = true; } errors.hidden = state.from === 'circuit'; refresh(); }; errors.hidden = state.from === 'circuit';

  app.dialog('Lab report', el('div', { className: 'report' }, no, name, cap, vs,
    ...(cells.length > 1 ? [el('div', { className: 'field wide' }, el('label', { htmlFor: 'r-src', textContent: 'Which battery is Vs' }), src)] : []),
    ...(all.length ? [el('h3', { textContent: 'Columns after Obs. and Vs, in the order you tick them' }), list] : []),
    el('h3', { textContent: 'Data table' }), el('div', { className: 'field wide' }, el('label', { htmlFor: 'r-from', textContent: 'Readings' }), from), errors, preview, el('div', { className: 'row' }, go)));
  refresh();
}

// The numbers and words of a lab report. No page or file code here, so the
// tests can check every cell.
import { solveDC } from '../engine/index.js';
import { SolveError } from '../engine/errors.js';
import { traceList, readTrace } from './traces.js';
import { parseValue } from '../parts/units.js';

const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });
export const batteries = (doc) => doc.parts.filter((p) => p.type === 'voltage-dc').map((p) => p.id).sort(natural);

// Meters that can be columns: voltages first, then currents, in number order.
export function meters(doc, library) {
  return traceList(doc, library).filter((t) => t.meter)
    .sort((a, b) => (a.unit === b.unit ? natural(a.name, b.name) : a.unit === 'V' ? -1 : 1));
}
// VM1 becomes V1 and AM3 becomes I3. Anything else keeps its own name.
export function heading(t) {
  const m = /^(VM|AM)(\d+)$/.exec(t.name);
  return m ? `${m[1] === 'VM' ? 'V' : 'I'}${m[2]}` : t.name;
}
// "V1" is V with a small 1 below. "Total current" stays as it is.
export function splitHeading(text) {
  const m = /^([A-Za-z])([A-Za-z]?\d{1,3}|[a-z])$/.exec(text.trim());
  return m ? [m[1], m[2]] : [text.trim(), ''];
}

export function parseSupply(text) {
  const words = String(text).split(/[,;\n]+|\s+(?![Vvkm]\b)/).map((s) => s.trim()).filter(Boolean);
  if (!words.length) return { error: 'Type the supply voltages, like 6, 8, 10, 12.' };
  if (words.length > 60) return { error: 'That is more than 60 rows. Use fewer.' };
  const values = words.map((w) => parseValue(w, 'V')), bad = words.find((w, k) => values[k] == null);
  return bad != null ? { error: `“${bad}” isn't a voltage.` } : { values };
}

const plain = (v) => String(Number(v.toPrecision(6))).replace('-', '−');
export const supplyText = (v) => `${plain(v)} V`;
// Written out in full, as on a lab sheet: 2174 Ω, not 2.174 kΩ.
export const ohmsText = (r) => (r >= 1e6 ? `${plain(r / 1e6)} MΩ` : `${plain(r)} Ω`);
export const resistorLine = (doc) => doc.parts.filter((p) => p.type === 'resistor').sort((a, b) => natural(a.id, b.id)).map((p) => `${p.id} = ${ohmsText(p.params.r)}`).join(', ');

// One unit for a whole column. Volts get 2 decimals (2.84 V, 0.60 V) and
// currents 3 significant figures (1.31 mA, 10.8 mA). Very small columns move to
// a smaller unit rather than reading 0.00.
export function formatColumn(values, unit) {
  const size = values.map(Math.abs).filter((v) => v > 1e-12), max = Math.max(0, ...size), min = Math.min(Infinity, ...size);
  const sig = (v) => { const a = Math.abs(v); if (a <= 1e-12) return '0.00'; const d = Math.max(0, 2 - Math.floor(Math.log10(a) + 1e-12)), s = a.toFixed(Math.min(d, 6)); return (s.replace('.', '').replace(/^0+/, '').length > 3 && a < 999.5 ? a.toFixed(Math.max(0, Math.min(d, 6) - 1)) : s); };
  const [k, u, show] = unit === 'V'
    ? (max === 0 || min >= 0.005 ? [1, 'V', (v) => Math.abs(v).toFixed(2)] : max < 1 ? [1e3, 'mV', sig] : [1, 'V', (v) => (Math.abs(v) >= 0.005 || Math.abs(v) <= 1e-12 ? Math.abs(v).toFixed(2) : sig(v))])
    : max >= 1 ? [1, 'A', sig] : max >= 1e-4 || max === 0 ? [1e3, 'mA', sig] : [1e6, 'µA', sig];
  return values.map((v) => { const s = show(v * k); return `${v < 0 && Number(s) !== 0 ? '−' : ''}${s} ${u}`; });
}

// Solves the circuit once for every supply voltage. cols: [{key, head}]
export function readings(netlist, library, { source, values, cols }) {
  const list = meters(netlist, library), chosen = cols.map((c) => list.find((t) => t.key === c.key));
  if (!netlist.parts.some((p) => p.id === source && p.type === 'voltage-dc')) throw new SolveError('no-source', 'The supply has to be a battery. Add one, or pick which one is Vs.');
  if (!chosen.length || chosen.some((t) => !t)) throw new SolveError('no-meter', 'Pick at least one meter. Add ammeters and voltmeters to the circuit first if there are none.');
  const raw = chosen.map(() => []), notes = new Set();
  for (const v of values) {
    let r;
    try { r = solveDC({ parts: netlist.parts.map((p) => (p.id === source ? { ...p, params: { ...p.params, v } } : p)) }, library); } catch (e) {
      if (e.name === 'SolveError') throw new SolveError(e.code, `With ${source} at ${supplyText(v)}: ${e.message}`, e.parts);
      throw e;
    }
    chosen.forEach((t, k) => {
      const x = readTrace(t, r.parts);
      if (x == null) throw new SolveError('no-meter', `${t.name} isn't wired in, so it has no reading.`, [t.id]);
      raw[k].push(x);
    });
    r.notes.forEach((n) => notes.add(n));
  }
  const text = raw.map((c, k) => formatColumn(c, chosen[k].unit));
  return { heads: ['Obs.', 'Vs', ...cols.map((c) => c.head)], rows: values.map((v, i) => [String(i + 1), supplyText(v), ...text.map((c) => c[i])]), raw, notes: [...notes] };
}

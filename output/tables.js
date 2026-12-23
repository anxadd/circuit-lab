// Builds one table per kind of result. The same rows go to the screen (with
// units) and to CSV (plain numbers, full precision).
//   { heads: [text], csvHeads: [text], rows: [[cell]] }
//   cell: string, or {n: number, unit}
import * as C from '../engine/complex.js';
import { readTrace, readSeries } from './traces.js';

const n = (v, unit) => ({ n: v, unit });
const R2 = Math.SQRT2;
export const dB = (g) => (g > 0 ? 20 * Math.log10(g) : -Infinity);

export function dcTables(res, traces = []) {
  const parts = Object.entries(res.parts).map(([id, r]) => {
    return [id, n(r.v, 'V'), n(r.i, 'A'), n(r.power, 'W')];
  });
  const nodes = Object.entries(res.nodes).filter(([k]) => k !== '0' && k[0] !== '~').map(([k, v]) => [k, n(v, 'V')]);
  const more = traces.filter((t) => t.probe && !t.meter && res.parts[t.id]).map((t) => [t.name, n(readTrace(t, res.parts), t.unit)]);
  return [
    { title: 'Parts', heads: ['Part', 'Voltage', 'Current', 'Power'], csvHeads: ['Part', 'Voltage (V)', 'Current (A)', 'Power (W)'], rows: parts,
      foot: 'Voltage is the first or + end minus the other (collector minus emitter for a transistor). Current is positive going into that end. Negative power means the part supplies it.' },
    { title: 'Nodes', heads: ['Node', 'Voltage'], csvHeads: ['Node', 'Voltage (V)'], rows: nodes },
    ...(more.length ? [{ title: 'Transistors and other parts with more pins', heads: ['Reading', 'Value'], csvHeads: ['Reading', 'Unit', 'Value'], unitBefore: true, rows: more }] : []),
  ];
}

export function varyTable(res, traces) {
  return { heads: [res.label, ...traces.map((t) => t.name)], csvHeads: [`${res.label}${res.unit ? ` (${res.unit})` : ''}`, ...traces.map((t) => `${t.name} (${t.unit})`)],
    rows: res.x.map((x, k) => [n(x, res.unit), ...traces.map((t) => n(readTrace(t, res.points[k].parts), t.unit))]) };
}

export function timeTable(res, traces) {
  const cols = traces.map((t) => readSeries(t, res));
  return { heads: ['Time', ...traces.map((t) => t.name)], csvHeads: ['Time (s)', ...traces.map((t) => `${t.name} (${t.unit})`)],
    rows: res.t.map((t, k) => [n(t, 's'), ...cols.map((c, j) => n(c[k], traces[j].unit))]) };
}

export function phasorTable(res, traces, peak) {
  const word = peak ? 'peak' : 'RMS';
  return { heads: ['Quantity', `Size (${word})`, 'Angle', 'Real', 'Imaginary'], csvHeads: ['Quantity', `Magnitude (${word})`, 'Unit', 'Angle (deg)', 'Real', 'Imaginary'],
    rows: traces.map((t) => {
      const v = C.mul(readTrace(t, res.parts), peak ? 1 : 1 / R2), zero = C.abs(v) < 1e-15;
      return [t.name, n(C.abs(v), t.unit), zero ? '–' : n(C.deg(v), '°'), n(v.re, t.unit), n(v.im, t.unit)];
    }) };
}
export function powerTable(res) {
  return { title: 'Power', heads: ['Part', 'Real P', 'Reactive Q', 'Power factor'], csvHeads: ['Part', 'P (W)', 'Q (var)', 'Power factor'],
    rows: Object.entries(res.parts).filter(([, r]) => C.abs(r.S) > 1e-18).map(([id, r]) => {
      const s = C.abs(r.S), pf = Math.abs(r.S.re) / s;
      return [id, n(Math.abs(r.S.re) < 1e-12 * s ? 0 : r.S.re, 'W'), n(Math.abs(r.S.im) < 1e-12 * s ? 0 : r.S.im, 'var'), n(pf < 1e-12 ? 0 : pf, '')];
    }), foot: 'Negative power means the part supplies it. Q is positive for inductors and negative for capacitors.' };
}

// Angles that carry on past ±180° instead of jumping.
export function unwrap(list) {
  let add = 0, prev = null;
  return list.map((d) => { if (d == null || !Number.isFinite(d)) return d; if (prev != null) { while (d + add - prev > 180) add -= 360; while (d + add - prev < -180) add += 360; } return (prev = d + add); });
}
export function sweepColumns(res, traces) {
  return traces.map((t) => {
    const v = res.points.map((p) => readTrace(t, p.parts)), gain = v.map(C.abs);
    return { trace: t, gain, db: gain.map(dB), phase: unwrap(v.map((x, k) => (gain[k] > 1e-15 ? C.deg(x) : NaN))) };
  });
}
export function sweepTable(res, traces, inUnit) {
  const cols = sweepColumns(res, traces), ratio = (t) => t.unit === inUnit;
  const heads = ['Frequency'], csvHeads = ['Frequency (Hz)'];
  for (const t of traces) {
    const what = ratio(t) ? 'gain' : `per 1 ${inUnit}`;
    heads.push(`${t.name} ${what}`); csvHeads.push(`${t.name} ${ratio(t) ? 'gain' : `(${t.unit} per ${inUnit})`}`);
    if (ratio(t)) { heads.push(`${t.name} dB`); csvHeads.push(`${t.name} gain (dB)`); }
    heads.push(`${t.name} phase`); csvHeads.push(`${t.name} phase (deg)`);
  }
  return { heads, csvHeads, rows: res.f.map((f, k) => [n(f, 'Hz'), ...cols.flatMap((c) => [n(c.gain[k], ratio(c.trace) ? '' : c.trace.unit), ...(ratio(c.trace) ? [n(c.db[k], 'dB')] : []), n(c.phase[k], '°')])]) };
}

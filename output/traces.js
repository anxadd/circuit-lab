// A trace is one thing you can plot: a meter reading, or the voltage across or
// current through a part. Keys look like "VM1:p0", "R1:v", "R1:i".
import * as C from '../engine/complex.js';

export const COLORS = ['#1D4FA8', '#C4401C', '#0E8A5F', '#8A3FA0', '#B07A00', '#0C86A8'];

export function traceList(doc, library) {
  const meters = [], others = [];
  for (const p of doc.parts) {
    const def = library[p.type];
    if (def.isGround) continue;
    if (def.probes) def.probes.forEach((q, k) => meters.push({ key: `${p.id}:p${k}`, id: p.id, name: q.name ? `${p.id} ${q.name}` : p.id, unit: q.unit, probe: q, meter: true }));
    else if (def.traces) def.traces.forEach((q, k) => others.push({ key: `${p.id}:p${k}`, id: p.id, name: `${p.id} ${q.name}`, unit: q.unit, probe: q }));
    else others.push({ key: `${p.id}:v`, id: p.id, name: `V(${p.id})`, unit: 'V' }, { key: `${p.id}:i`, id: p.id, name: `I(${p.id})`, unit: 'A' });
  }
  return [...meters, ...others];
}

// What each unit is called on a graph
export const QUANTITY = { V: 'Voltage', A: 'Current', rpm: 'Speed', 'N·m': 'Torque' };

// Reads one value from a part's result: a number, or a phasor.
// Returns null when the part, or that scope channel, isn't wired.
export function readTrace(tr, parts) {
  const r = parts[tr.id];
  if (!r) return null;
  if (!tr.probe) return tr.unit === 'V' ? r.v : r.i;
  if (tr.probe.extra != null) return r.extra?.[tr.probe.extra] ?? null;
  if (tr.probe.current != null) return r.pinI[tr.probe.current];
  if (!r.wired[tr.probe.p]) return null;
  const a = r.pinV[tr.probe.p], b = tr.probe.q == null ? 0 : r.pinV[tr.probe.q];
  return typeof a === 'number' ? a - b : C.sub(a, b);
}
export function readSeries(tr, res) { // Time mode: an array
  const r = res.parts[tr.id];
  if (!r) return null;
  if (!tr.probe) return tr.unit === 'V' ? r.v : r.i;
  if (tr.probe.extra != null) return r.extra?.[tr.probe.extra] ?? null;
  if (tr.probe.current != null) return r.pinI[tr.probe.current];
  if (!r.wired[tr.probe.p]) return null;
  const a = r.pinV[tr.probe.p], b = tr.probe.q == null ? null : r.pinV[tr.probe.q];
  return res.t.map((_, k) => (a ? a[k] : 0) - (b ? b[k] : 0));
}

// Max, min, average and RMS over the whole run, weighted by step length.
export function measure(t, y) {
  let hi = -Infinity, lo = Infinity, area = 0, sq = 0;
  for (let k = 0; k < y.length; k++) {
    hi = Math.max(hi, y[k]); lo = Math.min(lo, y[k]);
    if (k) { const h = t[k] - t[k - 1], a = y[k - 1], b = y[k]; area += (h * (a + b)) / 2; sq += (h * (a * a + a * b + b * b)) / 3; }
  }
  const T = t[t.length - 1] - t[0];
  return { hi, lo, mean: area / T, rms: Math.sqrt(sq / T) };
}
export function interp(t, y, x) {
  let a = 0, b = t.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (t[m] <= x) a = m; else b = m; }
  return t[b] === t[a] ? y[b] : y[a] + ((y[b] - y[a]) * (x - t[a])) / (t[b] - t[a]);
}

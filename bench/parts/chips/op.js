// Readings and limits both op-amp chips share. Engine pins: + in, − in, out, V+, V−
export const opampExtras = (names) => ({
  readings: (q, r) => (r[q.id] ? names.map((n, k) => [n, r[q.id].pinV[k], 'V']) : []),
  limits: (max) => (q, r) => { const x = r[q.id]; if (!x) return null; const v = x.pinV[3] - x.pinV[4], i = Math.abs(x.pinI[2]); return v < -0.6 ? { level: 1 - v, slow: 1.5, why: 'its power is backwards. V+ has to be the more positive one' } : v > max ? { level: 1 + (v - max) / 2, slow: 1, why: `it had ${v.toFixed(1)} V across its power pins, and it can take ${max} V` } : { level: i / 0.06, slow: 3, why: `${Math.round(i * 1000)} mA came out of it` }; },
});

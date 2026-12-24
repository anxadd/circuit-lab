// Coupled coils. Each winding obeys v = R i + dλ/dt, where its flux linkage is
// λj = sum over windings of Ljk ik, and Ljk = k sqrt(Lj Lk). The flux linkages
// are the states, so the coupling can be very close to 1 without trouble.
// The core never saturates and has no iron loss.
import * as C from '../engine/complex.js';

// windings: [[pin, pin], ...]; sizes(params): [{l, r}] for each winding
//   link(params, j, k)  how strongly two windings are coupled; the same for all if left out
export function windings(pairs, sizes, pinCount, link = (p) => p.k) {
  const n = pairs.length;
  const mutual = (p) => { const w = sizes(p); return w.map((a, j) => w.map((b, k) => (j === k ? a.l : link(p, j, k) * Math.sqrt(a.l * b.l)))); };
  const pins = (amps, add, neg) => { const out = Array(pinCount).fill(null); const put = (k, v) => { out[k] = out[k] == null ? v : add(out[k], v); }; pairs.forEach(([a, b], j) => { put(a, amps[j]); put(b, neg(amps[j])); }); return out; };
  const flux = (s, p, j) => mutual(p)[j].reduce((t, l, k) => t + l * s.i(k), 0);
  return {
    branches: n, states: n,
    links: (p, mode) => pairs.map(([a, b], j) => ({ a, b, w: j, kind: mode === 'jump' ? 'current' : mode === 'dc' && !(sizes(p)[j].r > 0) ? 'voltage' : 'conducts' })),
    initial: () => 0,
    stateValue: flux,
    stateRate: (s, p, j) => s.v(...pairs[j]) - sizes(p)[j].r * s.i(j),
    // Winding current for a given set of flux linkages
    held(p, lam, link) {
      const M = mutual(p).map((r, j) => [...r, lam[j]]);
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b) { const f = M[b][a] / M[a][a]; for (let c = a; c <= n; c++) M[b][c] -= f * M[a][c]; }
      return M[link.w][n] / M[link.w][link.w];
    },
    stamp(s, p) {
      const w = sizes(p), M = mutual(p);
      pairs.forEach(([a, b], j) => {
        const d = s.ddt(j);
        s.branch(j, a, b);
        s.equation(j, [[a, b, 1]], M[j].map((l, k) => [k, -d.alpha * l - (k === j ? w[j].r : 0)]), d.beta);
      });
    },
    currents: (s) => pins(pairs.map((_, j) => s.i(j)), (a, b) => a + b, (a) => -a),
    stampAC(s, p) {
      const w = sizes(p), M = mutual(p);
      pairs.forEach(([a, b], j) => { s.branch(j, a, b); s.equation(j, [[a, b, 1]], M[j].map((l, k) => [k, C.add(C.mul(s.jw, -l), k === j ? -w[j].r : 0)]), 0); });
    },
    currentsAC: (s) => pins(pairs.map((_, j) => s.i(j)), C.add, C.neg),
  };
}

export const windingParams = [
  { key: 'ratio', label: 'Turns ratio, primary : secondary', unit: ': 1', default: 10, positive: true },
  { key: 'l', label: 'Primary inductance', unit: 'H', default: 10, positive: true },
  { key: 'k', label: 'Coupling', unit: '', default: 0.999, min: 0, max: 0.9999, hint: '1 would be a perfect transformer.' },
  { key: 'r1', label: 'Primary winding resistance', unit: 'Ω', default: 1, min: 0 },
  { key: 'r2', label: 'Secondary winding resistance', unit: 'Ω', default: 0.1, min: 0 },
];

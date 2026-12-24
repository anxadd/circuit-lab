// Common TO-92 transistors. Pin order is read with the flat, printed face
// towards you, left to right, and it really does differ between types.
import { mesh, tube, tin, plastic, decal, FONT, T } from '../kit.js';
import { to220 } from './to220.js';
import { format } from '../../parts/units.js';

// type: [model, legs left to right, gain, amps, watts, package]
const TYPES = { '2N3904': ['bjt-npn', 'EBC', 200], '2N2222': ['bjt-npn', 'EBC', 150], BC547: ['bjt-npn', 'CBE', 300], '2N3906': ['bjt-pnp', 'EBC', 200], BC557: ['bjt-pnp', 'CBE', 300], BD139: ['bjt-npn', 'ECB', 100, 1.5, 1.25, 'big'], BD140: ['bjt-pnp', 'ECB', 100, 1.5, 1.25, 'big'], TIP31C: ['bjt-npn', 'BCE', 50, 3, 2, 'big'], TIP32C: ['bjt-pnp', 'BCE', 50, 3, 2, 'big'] }, WORD = { E: 'emitter', B: 'base', C: 'collector' };
const order = (p) => TYPES[p.model]?.[1] || 'EBC';
export default {
  type: 'transistor', name: 'Transistor', prefix: 'Q', group: 'Semiconductors', about: 'NPN and PNP, small and power types', plugs: true,
  params: [{ key: 'model', label: 'Type', choices: Object.keys(TYPES).map((k) => [k, `${k}, ${TYPES[k][0] === 'bjt-npn' ? 'NPN' : 'PNP'}`]), default: '2N3904' }],
  label: (p) => p.model,
  pins: (p) => [...order(p)].map((c, k) => ({ x: k - 1, z: 0, name: WORD[c] })),
  circuit(q, n, st) { if (st.broken) return []; const [type, o, bf] = TYPES[q.params.model]; return [{ id: q.id, type, params: { bf, va: 100, is: 1e-14, br: 2 }, nodes: ['B', 'C', 'E'].map((c) => n(o.indexOf(c))) }]; },
  build(q, feet, base) {
    if (TYPES[q.params.model]?.[5]) return to220(q.params.model, base, q.broken); const g = new T.Group();
    for (let k = -1; k <= 1; k++) g.add(tube([[k, base > 1 ? -1.2 : 0.2, 0], [k, 1, 0], [k * 0.5, 2, 0], [k * 0.5, 2.6, 0]], 0.1, tin()));
    const s = new T.Shape(); s.absarc(0, 0, 0.98, -0.22 * Math.PI, 1.22 * Math.PI, false); s.closePath();
    const geo = new T.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: false, curveSegments: 24 }); geo.rotateX(-Math.PI / 2);
    g.add(mesh(geo, plastic(q.broken ? '#3A2C26' : '#17181C', 0.55), 0, 2.5, 0));
    const t = decal(1.5, 1.2, 128, (c, w, h) => { c.fillStyle = '#C9CED6'; c.font = `600 30px ${FONT}`; c.textAlign = 'center'; c.fillText(q.params.model, w / 2, h / 2 + 8); }); t.rotation.x = 0; t.position.set(0, 3.45, 0.64); g.add(t); return g;
  },
  stress(q, r) { const x = r[q.id]; if (!x) return null; const [, , , amps = 0.2, watts = 0.6, big] = TYPES[q.params.model], p = Math.abs(x.power) / watts, i = Math.abs(x.i) / amps; return i > p ? { level: i, slow: 1, why: `${format(Math.abs(x.i), 'A', 3)} went through it, and it handles about ${format(amps, 'A')}` } : { level: p, slow: 1.5, why: `it had to burn ${format(Math.abs(x.power), 'W', 3)}, and it can manage about ${format(watts, 'W')}${big ? ' without a heatsink' : ''}` }; },
  readout: (q, r) => { const x = r[q.id]; return x ? [['Base current', x.pinI[0], 'A'], ['Collector current', x.pinI[1], 'A'], ['Vbe', x.pinV[0] - x.pinV[2], 'V'], ['Vce', x.pinV[1] - x.pinV[2], 'V']] : []; },
};

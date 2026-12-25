import { legs3 } from './shapes.js';
import { cyl, tube, tin, metal, mesh, decal, FONT, T } from '../kit.js';

// In the TO-18 can the three leads make a right-angled triangle: the bases face
// each other and the emitter is halfway round, with the tab between it and base 2.
// Pushed into a row that puts the emitter in the middle. Drawn with it at the back.

export default {
  type: 'ujt', name: 'UJT', prefix: 'Q', group: 'Power electronics', about: '2N2646: makes trigger pulses', plugs: true, params: [], label: () => '2N2646', pins: legs3(['base 1', 'emitter', 'base 2']),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'ujt', params: { eta: 0.65, rbb: 7000, iv: 0.004 }, nodes: [n(1), n(2), n(0)] }]),
  build(q, feet, base) { const g = new T.Group(); for (let k = -1; k <= 1; k++) g.add(tube([[k, base > 1 ? -1.2 : 0.2, 0], [k, 1, 0], [k * 0.5, 2.3, k ? 0 : -0.5]], 0.1, tin())); const tab = mesh(new T.BoxGeometry(0.5, 0.2, 0.42), metal('#C9B98A', 0.3), 1.05, 2.35, -1.05); tab.rotation.y = Math.PI / 4; g.add(tab); g.add(cyl(1.15, 1.15, 1.8, metal(q.broken ? '#4A3A30' : '#C9B98A', 0.3), 0, 3.2, 0), cyl(1.35, 1.35, 0.2, metal('#C9B98A', 0.3), 0, 2.35, 0)); const t = decal(2, 0.9, 140, (c, w, h) => { c.fillStyle = '#2A2620'; c.font = `600 ${h * 0.5}px ${FONT}`; c.textAlign = 'center'; c.fillText('2N2646', w / 2, h * 0.68); }); t.position.y = 4.12; g.add(t); return g; },
  stress: (q, r) => (r[q.id] ? { level: Math.abs(r[q.id].power) / 0.3, slow: 1.5, why: 'it had to burn more than 300 mW' } : null),
  readout: (q, r) => { const x = r[q.id]; return x ? [['Emitter to base 1', x.pinV[0] - x.pinV[2], 'V'], ['Base 2 to base 1', x.pinV[1] - x.pinV[2], 'V'], ['Emitter current', x.pinI[0], 'A']] : []; },
};

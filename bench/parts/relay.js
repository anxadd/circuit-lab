import { box, plastic, tin, decal, FONT, T } from '../kit.js';
import relay from '../../parts/chips/relay.js';

export default {
  type: 'relay', name: 'Relay, 5 V', prefix: 'K', group: 'Outputs', about: 'A small current switches a big one', plugs: true, params: [], label: () => '', engine: relay,
  pins: () => [{ x: -3, z: 1.5, name: 'coil' }, { x: -3, z: -1.5, name: 'coil' }, { x: 0, z: 1.5, name: 'common' }, { x: 3, z: 1.5, name: 'normally open' }, { x: 3, z: -1.5, name: 'normally closed' }],
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'bench-relay', params: {}, nodes: [n(0), n(1), n(2), n(3), n(4)] }]),
  build(q, feet, base) { const g = new T.Group(); for (const [x, z] of [[-3, 1.5], [-3, -1.5], [0, 1.5], [3, 1.5], [3, -1.5]]) g.add(box(0.3, 1.8, 0.14, 0, tin(), x, base > 1 ? -0.3 : 0.6, z)); g.add(box(7.6, 5.4, 6, 0.2, plastic('#2B62B5', 0.42), 0, 3.2, 0)); const t = decal(6.8, 5, 340, (c, w, h) => { c.fillStyle = '#EDEAE2'; c.textAlign = 'center'; c.font = `600 58px ${FONT}`; c.fillText('5 V relay', w / 2, 90); c.font = `400 34px ${FONT}`; c.fillText('coil      common      contacts', w / 2, 160); }); t.position.y = 5.92; g.add(t); return g; },
  stress: (q, r) => (r[q.id] ? { level: Math.max(Math.abs(r[q.id].pinV[0] - r[q.id].pinV[1]) / 8, Math.abs(r[q.id].pinI[2]) / 3), slow: 3, why: 'its coil had more than 8 V, or its contacts more than 3 A' } : null),
  click: (st, r, q) => Math.abs((r[q.id]?.pinV[0] || 0) - (r[q.id]?.pinV[1] || 0)) > 3.6,
  readout: (q, r) => { const x = r[q.id]; return x ? [['Coil', x.pinV[0] - x.pinV[1], 'V'], ['Coil current', x.pinI[0], 'A'], ['Contact current', x.pinI[2], 'A'], ['Common joins', Math.abs(x.pinV[2] - x.pinV[3]) < Math.abs(x.pinV[2] - x.pinV[4]) ? 'normally open' : 'normally closed']] : []; },
};

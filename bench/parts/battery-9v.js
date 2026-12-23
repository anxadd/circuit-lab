import { box, cyl, decal, plastic, metal, FONT, T } from '../kit.js';

export default {
  type: 'battery', foot: [10.6, 7], name: '9 V battery', prefix: 'B', group: 'Power', about: 'Clip wires to its two terminals',
  params: [{ key: 'v', label: 'Voltage', choices: [[9, '9 V, fresh'], [7.2, '7.2 V, tired'], [5, '5 V pack'], [3, '3 V, two AA cells']], default: 9 }], label: (p) => `${p.v} V`,
  pins: () => [{ x: -2.4, z: 0, name: '+' }, { x: 2.4, z: 0, name: '−' }], post: (k) => [k ? 2.4 : -2.4, 18.9, 0],
  circuit: (q, n) => [{ id: q.id, type: 'voltage-dc', params: { v: q.params.v }, nodes: [n(0), `${q.id}.in`], zero: null }, { id: `${q.id}.r`, type: 'resistor', params: { r: 1.5 }, nodes: [`${q.id}.in`, n(1)], zero: 1 }],
  build(q) {
    const g = new T.Group(); g.add(box(10.4, 17.4, 6.9, 0.5, plastic('#17191E', 0.35), 0, 8.7, 0), box(10.45, 5, 6.95, 0.5, metal('#C98B2C', 0.35), 0, 14.7, 0), cyl(1.05, 1.05, 1, metal('#D4D8DE', 0.25), -2.4, 17.9, 0), cyl(1.45, 1.2, 0.9, metal('#D4D8DE', 0.25), 2.4, 17.85, 0));
    const d = decal(9, 10, 360, (c, w, h) => { c.fillStyle = '#F4F1E8'; c.textAlign = 'center'; c.font = `600 150px ${FONT}`; c.fillText(`${q.params.v} V`, w / 2, 190); c.font = `600 90px ${FONT}`; c.fillStyle = '#F0B13A'; c.fillText('+', 70, 330); c.fillText('−', w - 70, 330); }); d.rotation.x = 0; d.position.set(0, 7.2, 3.5); g.add(d); return g;
  },
  readout: (q, r) => (r[q.id] ? [['At its terminals', r[`${q.id}.r`] ? r[q.id].v + r[`${q.id}.r`].v : 0, 'V'], ['Giving', -r[q.id].i, 'A']] : []),
};

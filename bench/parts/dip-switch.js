// Eight small switches in one package. Each joins a pin to the one across the gap.
import { box, plastic, tin, decal, FONT, T } from '../kit.js';

const K = [1, 2, 3, 4, 5, 6, 7, 8];
export default {
  type: 'dipswitch', name: 'DIP switch', prefix: 'SW', group: 'Inputs', about: 'Eight switches in a row', plugs: true, params: K.map((k) => ({ key: `s${k}`, label: `Switch ${k}`, choices: [['0', 'Off'], ['1', 'On']], default: '0' })), label: (p) => K.map((k) => p[`s${k}`]).join(''),
  pins: () => [...K.map((k) => ({ x: k - 4.5, z: 1.5, name: `${k}, near side` })), ...K.map((k) => ({ x: k - 4.5, z: -1.5, name: `${k}, far side` }))],
  circuit: (q, n) => K.filter((k) => q.params[`s${k}`] === '1').map((k) => ({ id: `${q.id}.${k}`, type: 'resistor', params: { r: 0.05 }, nodes: [n(k - 1), n(k + 7)] })),
  build(q, feet, base) { const g = new T.Group(); g.add(box(8.6, 1.6, 2.6, 0.08, plastic('#B3261C', 0.45), 0, 1.3, 0)); g.userData.s = K.map((k) => { for (const z of [-1.5, 1.5]) g.add(box(0.2, 1.6, 0.12, 0, tin(), k - 4.5, base > 1 ? -0.2 : 0.6, z)); g.add(box(0.5, 0.05, 1.5, 0, plastic('#3A0E0A', 0.8), k - 4.5, 2.1, 0)); const s = box(0.44, 0.4, 0.62, 0.04, plastic('#F2EFE6', 0.4), k - 4.5, 2.25, 0.4); s.userData.control = { tap: (p) => ({ [`s${k}`]: p[`s${k}`] === '1' ? '0' : '1' }) }; g.add(s); return s; }); const t = decal(8, 0.5, 520, (c, w, h) => { c.fillStyle = '#F2EFE6'; c.font = `600 ${h * 0.9}px ${FONT}`; c.textAlign = 'center'; K.forEach((k) => c.fillText(k, ((k - 0.5) / 8) * w, h * 0.85)); }); t.position.set(0, 2.12, 1.02); g.add(t); return g; },
  live(g, r, q) { g.userData.s.forEach((s, k) => { s.position.z += ((q.params[`s${k + 1}`] === '1' ? -0.4 : 0.4) - s.position.z) * 0.5; }); }, readout: (q) => K.map((k) => [`Switch ${k}`, q.params[`s${k}`] === '1' ? 'on' : 'off']),
};

// LVDT: a transformer with a sliding core. In the middle both secondaries give
// the same voltage; joined back to back, their difference is in step with how
// far the core has moved.
import { windings } from './windings.js';
import { format } from './units.js';

const link = (p, j, k) => { const s = Math.max(j, k), x = p.x / p.range; return j && k ? 0.05 : 0.3 * (1 + (s === 1 ? x : -x)); };
export default {
  type: 'lvdt', name: 'LVDT', prefix: 'LV', group: 'Motors and sensors', labelTop: true, label: (p) => format(p.x / 1000, 'm'), box: [-2, -2, 2, 2], main: { v: [2, 3], i: 2 },
  pins: [{ name: 'primary +', x: -2, y: -1 }, { name: 'primary −', x: -2, y: 1 }, { name: 'secondary 1 +', x: 2, y: -2 }, { name: 'secondary 1 −', x: 2, y: -1 }, { name: 'secondary 2 +', x: 2, y: 1 }, { name: 'secondary 2 −', x: 2, y: 2 }],
  params: [{ key: 'x', label: 'Core moved by', unit: 'mm', default: 0, min: -10, max: 10, vary: [-10, 10] }, { key: 'range', label: 'Range each way', unit: 'mm', default: 10, positive: true }],
  draw: () => '<path d="M-40 -20H-14a6 7 0 0 1 0 13.3a6 7 0 0 1 0 13.4a6 7 0 0 1 0 13.3H-40M40 -40H14a6 6 0 0 0 0 10a6 6 0 0 0 0 10H40M40 20H14a6 6 0 0 0 0 10a6 6 0 0 0 0 10H40"/><path d="M-2 -26V26M2 -26V26" stroke-width="2"/>',
  traces: [{ name: 'secondary 1', unit: 'V', p: 2, q: 3 }, { name: 'secondary 2', unit: 'V', p: 4, q: 5 }, { name: 'primary V', unit: 'V', p: 0, q: 1 }],
  ...windings([[0, 1], [2, 3], [4, 5]], () => [{ l: 0.02, r: 50 }, { l: 0.02, r: 80 }, { l: 0.02, r: 80 }], 6, link),
};

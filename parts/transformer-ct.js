// Centre-tapped secondary. The ratio is for the whole secondary, so each half
// gives half the voltage.
import { windings, windingParams } from './windings.js';

export default {
  type: 'transformer-ct', name: 'Centre-tap transformer', prefix: 'T', group: 'Passive',
  pins: [{ name: 'primary dot', x: -2, y: -2 }, { name: 'primary', x: -2, y: 2 }, { name: 'secondary dot', x: 2, y: -2 }, { name: 'centre tap', x: 2, y: 0 }, { name: 'secondary', x: 2, y: 2 }],
  box: [-2, -2, 2, 2], main: { v: [2, 4], i: 2 },
  params: windingParams,
  label: (p) => `${Number(p.ratio.toPrecision(4))}:1 CT`,
  draw: () => '<path d="M-40 -40H-14M-40 40H-14M40 -40H14M40 0H14M40 40H14"/><path d="M-14 -40V-24a6 6 0 0 1 0 12a6 6 0 0 1 0 12a6 6 0 0 1 0 12a6 6 0 0 1 0 12V40"/><path d="M14 -40V-24a6 6 0 0 0 0 12a6 6 0 0 0 0 12a6 6 0 0 0 0 12a6 6 0 0 0 0 12V40"/><path d="M-3 -26V26M3 -26V26" stroke-width="1.6"/><path d="M-20 -31V-31M20 -31V-31" stroke-width="5"/>',
  traces: [{ name: 'primary V', unit: 'V', p: 0, q: 1 }, { name: 'top half V', unit: 'V', p: 2, q: 3 }, { name: 'bottom half V', unit: 'V', p: 3, q: 4 }, { name: 'primary I', unit: 'A', current: 0 }],
  ...windings([[0, 1], [2, 3], [3, 4]], (p) => { const half = p.l / (2 * p.ratio) ** 2; return [{ l: p.l, r: p.r1 }, { l: half, r: p.r2 / 2 }, { l: half, r: p.r2 / 2 }]; }, 5),
};

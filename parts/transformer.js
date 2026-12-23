import { windings, windingParams } from './windings.js';

const coil = (x, dir) => `M${x} -40V-24${'a6 6 0 0 1 0 12'.repeat(4).replace(/0 0 1/g, `0 0 ${dir}`)}V40`;

export default {
  type: 'transformer', name: 'Transformer', prefix: 'T', group: 'Passive',
  pins: [{ name: 'primary dot', x: -2, y: -2 }, { name: 'primary', x: -2, y: 2 }, { name: 'secondary dot', x: 2, y: -2 }, { name: 'secondary', x: 2, y: 2 }],
  box: [-2, -2, 2, 2], main: { v: [2, 3], i: 2 },
  params: windingParams,
  label: (p) => `${Number(p.ratio.toPrecision(4))}:1`,
  draw: () => `<path d="M-40 -40H-14M-40 40H-14M40 -40H14M40 40H14"/><path d="${coil(-14, 1)}"/><path d="${coil(14, 0)}"/><path d="M-3 -26V26M3 -26V26" stroke-width="1.6"/><path d="M-20 -31V-31M20 -31V-31" stroke-width="5"/>`,
  traces: [{ name: 'primary V', unit: 'V', p: 0, q: 1 }, { name: 'secondary V', unit: 'V', p: 2, q: 3 }, { name: 'primary I', unit: 'A', current: 0 }, { name: 'secondary I', unit: 'A', current: 2 }],
  ...windings([[0, 1], [2, 3]], (p) => [{ l: p.l, r: p.r1 }, { l: p.l / p.ratio ** 2, r: p.r2 }], 4),
};

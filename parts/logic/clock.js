import { format } from '../units.js';

export default {
  type: 'logic-clock', name: 'Clock', prefix: 'CLK', group: 'Inputs and outputs', digital: true, role: 'clock', shown: ['out'],
  pins: [{ name: 'out', x: 2, y: 0, dir: 'out' }], box: [-1.4, -1, 2, 1],
  params: [{ key: 'freq', label: 'Frequency', unit: 'Hz', default: 1, positive: true }],
  label: (p) => format(p.freq, 'Hz'),
  draw: (p, live) => `<path d="M20 0H40"/><rect x="-26" y="-17" width="46" height="34" rx="2" style="fill:${live?.memory.on ? 'var(--part-on,#BFE3D1)' : 'var(--part,#FDFEFD)'}"/><path d="M-19 7H-11V-7H-3V7H5V-7H13"/>`,
  clock: (p) => 1 / p.freq,
  start: () => ({ on: 0 }),
  evaluate: (i, m) => ({ out: m.on }),
};

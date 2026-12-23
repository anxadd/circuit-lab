import { not } from './gates.js';

export default {
  type: 'not', name: 'NOT gate', prefix: 'NOT', group: 'Gates', digital: true,
  pins: [{ name: 'A', x: -2, y: 0, dir: 'in' }, { name: 'Y', x: 2, y: 0, dir: 'out' }], box: [-2, -1, 2, 1],
  params: [], label: () => '',
  draw: () => '<path d="M-40 0H-18M26 0H40"/><path d="M-18 -18L18 0L-18 18Z"/><circle cx="22" cy="0" r="4"/>',
  evaluate: (i) => ({ Y: not(i.A) }),
};

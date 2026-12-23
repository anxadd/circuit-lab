// 5 V relay: a coil that moves one contact. No current: common touches NC.
import { relay } from './switching.js';

export default {
  ...relay, name: 'Relay, 5 V', prefix: 'K', group: 'Chips', params: [], labelTop: true, label: () => '5 V', box: [-3, -2, 3, 2],
  pins: [{ name: 'coil', x: -3, y: -1 }, { name: 'coil', x: -3, y: 1 }, { name: 'common', x: 3, y: 1 }, { name: 'normally open', x: 3, y: -1 }, { name: 'normally closed', x: 3, y: 0 }],
  main: { v: [0, 1], i: 0 }, traces: [{ name: 'coil V', unit: 'V', p: 0, q: 1 }, { name: 'contact I', unit: 'A', current: 2 }],
  draw: (p, r) => { const on = r && Math.abs(r.pinV[2] - r.pinV[3]) < Math.abs(r.pinV[2] - r.pinV[4]); return `<path d="M-60 -20H-40V-12M-60 20H-40V12M-28 0H-4"/><rect x="-52" y="-12" width="24" height="24"/><path d="M60 20H8L${on ? '34 -18' : '34 3'}M60 -20H34M60 0H34"/><path d="M-4 0H${on ? 18 : 20}" stroke-dasharray="3 4" stroke-width="1.3"/>`; },
  marks: [{ x: 1.35, y: -1.45, t: 'NO' }, { x: 2.3, y: 0.45, t: 'NC' }],
  facts: (p, r) => [['Common touches', Math.abs(r.pinV[2] - r.pinV[3]) < Math.abs(r.pinV[2] - r.pinV[4]) ? 'NO' : 'NC']],
};

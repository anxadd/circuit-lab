// 74HC573: eight transparent latches. Outputs follow while LE is high.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'REG', title: '74HC573', vcc: 19, gnd: 9,
  names: ['OE (low)', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'GND', 'LE', 'Q8', 'Q7', 'Q6', 'Q5', 'Q4', 'Q3', 'Q2', 'Q1', 'VCC'],
  engine: logicChip({ type: 'chip-hc573', pins: 20, vcc: 19, gnd: 9, inputs: [0, 10, 1, 2, 3, 4, 5, 6, 7, 8], outputs: [18, 17, 16, 15, 14, 13, 12, 11],
    logic(i, was, L) { L.q ||= new Array(8).fill(false); if (i[1]) L.q = i.slice(2); return i[0] ? new Array(8).fill(null) : [...L.q]; } }),
});

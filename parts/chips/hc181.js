// 74HC181: 4-bit arithmetic logic unit, active-high data. M low does sums, M high does logic. CN is low for a carry in, and A=B only pulls low.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'ALU', title: '74HC181', vcc: 23, gnd: 11,
  names: ['B0', 'A0', 'S3', 'S2', 'S1', 'S0', 'CN', 'M', 'F0', 'F1', 'F2', 'GND', 'F3', 'A=B', 'P', 'CN+4', 'G', 'B3', 'A3', 'B2', 'A2', 'B1', 'A1', 'VCC'],
  engine: logicChip({ type: 'chip-hc181', pins: 24, vcc: 23, gnd: 11, inputs: [1, 22, 20, 18, 0, 21, 19, 17, 5, 4, 3, 2, 7, 6], outputs: [8, 9, 10, 12, 13, 15, 14, 16], open: [13],
    logic(i) {
      const a = i.slice(0, 4), b = i.slice(4, 8), [s0, s1, s2, s3, m, cn] = i.slice(8), p = a.map((x, k) => x || (b[k] && s0) || (!b[k] && s1)), g = a.map((x, k) => (x && b[k] && s3) || (x && !b[k] && s2)), f = []; let c = !cn;
      for (let k = 0; k < 4; k++) { f.push(m ? p[k] === g[k] : (p[k] !== g[k]) !== c); c = g[k] || (p[k] && c); }
      return [...f, f.every(Boolean), !c, !p.every(Boolean), !(g[3] || (p[3] && g[2]) || (p[3] && p[2] && g[1]) || (p[3] && p[2] && p[1] && g[0]))];
    } }),
});

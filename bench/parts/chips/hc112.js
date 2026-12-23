// 74HC112: two JK flip-flops. Clock on the falling edge.
import { dip } from './dip.js';
import { logicChip } from '../../chips.js';

export default dip({
  type: 'hc112', title: '74HC112', about: 'Two JK flip-flops', vcc: 15, gnd: 7,
  names: ['1CLK', '1K', '1J', '1PRE (low)', '1Q', '1Q̅', '2Q̅', 'GND', '2Q', '2PRE (low)', '2J', '2K', '2CLK', '2CLR (low)', '1CLR (low)', 'VCC'],
  engine: logicChip({ type: 'chip-hc112', pins: 16, vcc: 15, gnd: 7, inputs: [0, 1, 2, 3, 14, 12, 11, 10, 9, 13], outputs: [4, 5, 8, 6], // each half: clock, K, J, preset, clear
    logic(i, was, L) { L.q ||= [false, false]; return [0, 1].flatMap((h) => { const [clk, , , pre, clr] = i.slice(h * 5); if (!clr && !pre) return [true, true]; if (!clr) L.q[h] = false; else if (!pre) L.q[h] = true; else if (was && !clk && was[h * 5]) { const k = was[h * 5 + 1], j = was[h * 5 + 2]; L.q[h] = j ? (k ? !L.q[h] : true) : k ? false : L.q[h]; } return [L.q[h], !L.q[h]]; }); } }),
});

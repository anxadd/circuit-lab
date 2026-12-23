// 74HC74: two D flip-flops. Clear and preset work when low, clock on the rising edge.
import { dip } from './dip.js';
import { logicChip } from '../../chips.js';

export default dip({
  type: 'hc74', title: '74HC74', about: 'Two D flip-flops', vcc: 13, gnd: 6,
  names: ['1CLR (low)', '1D', '1CLK', '1PRE (low)', '1Q', '1Q̅', 'GND', '2Q̅', '2Q', '2PRE (low)', '2CLK', '2D', '2CLR (low)', 'VCC'],
  engine: logicChip({ type: 'chip-hc74', pins: 14, vcc: 13, gnd: 6, inputs: [0, 1, 2, 3, 12, 11, 10, 9], outputs: [4, 5, 8, 7], // each half: clear, D, clock, preset
    logic(i, was, L) { L.q ||= [false, false]; return [0, 1].flatMap((h) => { const [clr, d, clk, pre] = i.slice(h * 4); if (!clr && !pre) return [true, true]; if (!clr) L.q[h] = false; else if (!pre) L.q[h] = true; else if (was && clk && !was[h * 4 + 2]) L.q[h] = was[h * 4 + 1]; return [L.q[h], !L.q[h]]; }); } }),
});

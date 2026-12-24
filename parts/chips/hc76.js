// 74HC76: two JK flip-flops that act on the falling edge.
import { drawn } from './drawn.js';
import { logicChip } from './switching.js';

export default drawn({
  sign: 'JK', title: '74HC76', vcc: 4, gnd: 12,
  names: ['1CLK', '1PR (low)', '1CLR (low)', '1J', 'VCC', '2CLK', '2PR (low)', '2CLR (low)', '2J', '2Q̅', '2Q', '2K', 'GND', '1Q̅', '1Q', '1K'],
  engine: logicChip({ type: 'chip-hc76', pins: 16, vcc: 4, gnd: 12, inputs: [0, 1, 2, 3, 15, 5, 6, 7, 8, 11], outputs: [14, 13, 10, 9],
    logic(i, was, L) { L.q ||= [false, false]; return [0, 1].flatMap((f) => { const k = f * 5, [clk, pr, clr] = i.slice(k); if (!pr && !clr) return [true, true]; if (!clr) L.q[f] = false; else if (!pr) L.q[f] = true; else if (was?.[k] && !clk) { const j = was[k + 3], q = was[k + 4]; L.q[f] = j && q ? !L.q[f] : j ? true : q ? false : L.q[f]; } return [L.q[f], !L.q[f]]; }); } }),
});

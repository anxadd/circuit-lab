// 74HC153: two 4-to-1 multiplexers sharing select lines A and B
import { dip } from './dip.js';
import { logicChip } from '../../chips.js';

export default dip({
  type: 'hc153', title: '74HC153', about: 'Two 4 to 1 multiplexers', vcc: 15, gnd: 7,
  names: ['1G (low)', 'B', '1C3', '1C2', '1C1', '1C0', '1Y', 'GND', '2Y', '2C0', '2C1', '2C2', '2C3', 'A', '2G (low)', 'VCC'],
  engine: logicChip({ type: 'chip-hc153', pins: 16, vcc: 15, gnd: 7, inputs: [13, 1, 0, 5, 4, 3, 2, 14, 9, 10, 11, 12], outputs: [6, 8],
    logic: (i) => { const k = i[0] + 2 * i[1]; return [!i[2] && i[3 + k], !i[7] && i[8 + k]]; } }),
});

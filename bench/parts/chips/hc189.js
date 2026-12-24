// 74HC189: 16 words of 4 bits. It reads out inverted, like the real one. A real one wakes up with random contents and this one with zeros.
import { dip } from './dip.js';
import chip from '../../../parts/chips/hc189.js';

export default dip({ type: 'hc189', title: '74HC189', about: '16 × 4-bit memory (RAM)', vcc: 15, gnd: 7, names: chip.names, engine: chip });

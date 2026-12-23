import { flipflop, clk, input } from './flipflop.js';
import { xor } from './gates.js';
export default flipflop('t-ff', 'T flip-flop', 'TFF', [input('T'), clk], (i, q) => (i.T === 0 ? q : xor([i.T, q])));

import { flipflop, clk, input } from './flipflop.js';
export default flipflop('d-ff', 'D flip-flop', 'DFF', [input('D'), clk], (i) => i.D);

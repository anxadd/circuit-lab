// J K: 00 holds, 10 sets, 01 resets, 11 toggles.  Q+ = J Q' + K' Q
import { flipflop, clk, input } from './flipflop.js';
import { and, or, not } from './gates.js';
const next = (i, q) => (i.J === 0 && i.K === 0 ? q : i.J === 1 && i.K === 0 ? 1 : i.J === 0 && i.K === 1 ? 0 : or([and([i.J, not(q)]), and([not(i.K), q])]));
export default flipflop('jk-ff', 'JK flip-flop', 'JK', [input('J'), clk, input('K')], next);

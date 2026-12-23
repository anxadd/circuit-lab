// Lights a segment when its pin is 1 (common cathode). Unknown shows grey.
import { chip, input } from './chip.js';

const SEG = { a: 'M-8 -34H16', b: 'M20 -30V-4', c: 'M20 4V30', d: 'M-8 34H16', e: 'M-12 4V30', f: 'M-12 -30V-4', g: 'M-8 0H16' };
const base = chip({ gap: 1, half: 2, sides: () => ({ left: Object.keys(SEG).map((n) => input(n)) }) });

export default {
  type: 'seven-segment', name: '7-segment display', prefix: 'DIS', group: 'Inputs and outputs', digital: true,
  ...base,
  params: [],
  draw: (p, live) => base.draw(p) + Object.entries(SEG).map(([k, d]) => { const v = live ? live.pins[k] : 0; return `<path d="${d}" stroke-width="6" ${v === 1 ? 'class="seg-on" ' : ''}style="stroke:${v === 1 ? 'var(--seg-on,#D5341B)' : v === null ? 'var(--seg-unknown,#A9B4BD)' : 'var(--seg-off,#E6ECE9)'}"/>`; }).join(''),
  evaluate: () => ({}),
};

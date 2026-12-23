// Drawn with the source at the top, as circuits usually show it. The body lead
// joins the source, so the symbol is the N-channel one turned upside down.
import { mosfet } from './mosfet-common.js';
const p = mosfet('pmos', 'P-channel MOSFET', -1, 'M10 -4L16 0L10 4');
export default { ...p, draw: () => p.draw().replace('M-2 0H20V11.5', 'M-2 0H20V-11.5') };

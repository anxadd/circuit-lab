import dc from './current-dc.js';
import { signalCommon } from './signal-common.js';

const common = signalCommon('A');

export default {
  ...dc,
  ...common,
  type: 'current-signal', name: 'Signal current', prefix: 'IS',
  draw: () => '<path d="M0 -40V-17M0 17V40M22 10V-10M18 -5L22 -10L26 -5"/><circle r="17"/>',
  stamp(s, p) { s.current(1, 0, common.value(s, p)); },
  currents(s, p) { const i = common.value(s, p); return [-i, i]; },
};

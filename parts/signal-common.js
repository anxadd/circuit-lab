// What the voltage and current signal sources have in common.
import { waveParams, waveAt, nextCornerOf, averageOf, periodOf, waveIcon } from './waveforms.js';
import { format } from './units.js';
import { polar } from '../engine/complex.js';

const NAMES = { square: 'square', triangle: 'triangle', pulse: 'pulse' };

export const signalCommon = (unit) => ({
  group: 'Sources',
  params: waveParams(unit),
  label: (p) => (p.wave === 'pulse'
    ? `${format(p.low, unit)} to ${format(p.high, unit)}`
    : `${format(p.amp, unit)} ${format(p.freq, 'Hz')}`),
  icon: (p) => waveIcon[p.wave],
  period: periodOf,
  nextCorner: nextCornerOf,
  level: (s, p) => waveAt(p, s.t, s.after),
  // DC uses the average; a time run that starts settled holds the t = 0 value.
  value: (s, p) => s.source(s.mode === 'dc' && !s.holdAtStart ? averageOf(p) : waveAt(p, s.t, s.after)),
  dcNote: (p) => `counts as its average, ${format(averageOf(p), unit)}, in DC.`,
  phasor: (p) => (p.wave === 'sine'
    ? { freq: p.freq, value: polar(p.amp, p.phase), offset: p.offset }
    : { notSine: NAMES[p.wave] }),
});

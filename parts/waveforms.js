// Shapes shared by the signal sources. `after` picks the side of a sudden step:
// the value just after it (true) or just before it (false).
export const waveParams = (unit) => {
  const wave = (...names) => (p) => names.includes(p.wave ?? 'sine');
  return [
    { key: 'wave', label: 'Shape', choices: [['sine', 'Sine'], ['square', 'Square'], ['triangle', 'Triangle'], ['pulse', 'Pulse']], default: 'sine' },
    { key: 'amp', label: 'Amplitude (peak)', unit, default: unit === 'A' ? 0.01 : 5, min: 0, when: wave('sine', 'square', 'triangle') },
    { key: 'freq', label: 'Frequency', unit: 'Hz', default: 50, positive: true, when: wave('sine', 'square', 'triangle') },
    { key: 'phase', label: 'Phase', unit: '°', default: 0, when: wave('sine', 'square', 'triangle') },
    { key: 'offset', label: 'DC offset', unit, default: 0, when: wave('sine', 'square', 'triangle') },
    { key: 'duty', label: 'High time', unit: '%', default: 50, min: 1, max: 99, when: wave('square') },
    { key: 'low', label: 'Low level', unit, default: 0, when: wave('pulse') },
    { key: 'high', label: 'High level', unit, default: unit === 'A' ? 0.01 : 5, when: wave('pulse') },
    { key: 'delay', label: 'Starts at', unit: 's', default: 0, min: 0, when: wave('pulse') },
    { key: 'width', label: 'Stays high for', unit: 's', default: 1, positive: true, when: wave('pulse') },
  ];
};

const EDGE = 1e-9;

// Position in the cycle, 0 to 1, snapped to an edge when it is within rounding.
function cyclePos(p, t, after, edges) {
  const x = t * p.freq + p.phase / 360;
  let u = x - Math.floor(x);
  for (const e of [...edges, 1]) {
    if (Math.abs(u - e) < EDGE * Math.max(1, Math.abs(x))) { u = after ? e : e - 1e-12; break; }
  }
  if (!after && Math.abs(u) < EDGE * Math.max(1, Math.abs(x))) u = 1 - 1e-12;
  return u >= 1 ? u - 1 : u;
}

export function waveAt(p, t, after = true) {
  switch (p.wave) {
    case 'square': return p.offset + (cyclePos(p, t, after, [p.duty / 100]) < p.duty / 100 ? p.amp : -p.amp);
    case 'triangle': { // starts at zero going up, like a sine
      const x = t * p.freq + p.phase / 360 + 0.25, u = x - Math.floor(x);
      return p.offset + p.amp * (u < 0.5 ? 4 * u - 1 : 3 - 4 * u);
    }
    case 'pulse': {
      const past = (edge) => (Math.abs(t - edge) <= 1e-12 * Math.max(edge, 1e-12) ? after : t > edge);
      return past(p.delay) && !past(p.delay + p.width) ? p.high : p.low;
    }
    default: return p.offset + p.amp * Math.sin(2 * Math.PI * p.freq * t + (p.phase * Math.PI) / 180);
  }
}

// First step or corner strictly after time t.
export function nextCornerOf(p, t) {
  if (p.wave === 'pulse') return [p.delay, p.delay + p.width].find((e) => e > t * (1 + 1e-12)) ?? Infinity;
  const edges = p.wave === 'square' ? [0, p.duty / 100] : p.wave === 'triangle' ? [0.25, 0.75] : [];
  let best = Infinity;
  const x = t * p.freq + p.phase / 360;
  for (const e of edges) {
    let k = Math.floor(x - e);
    while (k + e <= x + 2 * EDGE * Math.max(1, Math.abs(x))) k++;
    best = Math.min(best, (k + e - p.phase / 360) / p.freq);
  }
  return best;
}

export const averageOf = (p) =>
  p.wave === 'pulse' ? p.low : p.wave === 'square' ? p.offset + p.amp * ((2 * p.duty) / 100 - 1) : p.offset;

export const periodOf = (p) => (p.wave === 'pulse' ? 0 : 1 / p.freq);

// Drawn inside the source symbol
export const waveIcon = {
  sine: 'M-9 0C-6 -11 -3 -11 0 0S6 11 9 0',
  square: 'M-9 6V-6H0V6H9V-6',
  triangle: 'M-9 0L-4.5 -7L4.5 7L9 0',
  pulse: 'M-9 6H-4V-6H4V6H9',
};

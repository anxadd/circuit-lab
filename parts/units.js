// Reading and writing values such as 4.7k, 10uF or 2k2.
const PREFIX = { f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, 'μ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12 };
const STEPS = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];

const NO_PREFIX = ['°C', 'rpm', 'µε', ': 1'];

// Returns a number, or null if the text can't be read.
export function parseValue(text, unit = '') {
  let s = String(text).trim().replace(/\s+/g, '').replace(/−/g, '-').replace(/,/g, '');
  if (!s) return null;
  s = s.replace(/(ohms?|Ω|Ω)$/i, '');
  if (unit === '°C') s = s.replace(/(°|deg)?C$/i, '');
  if (unit && s.length > unit.length && s.toLowerCase().endsWith(unit.toLowerCase())) s = s.slice(0, -unit.length);
  let m = /^([+-]?\d+)([pnuµμmkKMGR])(\d+)$/.exec(s); // 4k7, 2R2
  if (m) return Number(`${m[1]}.${m[3]}`) * (m[2] === 'R' ? 1 : PREFIX[m[2]]);
  m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(meg|[fpnuµμmkKMGT])?$/i.exec(s);
  if (!m) return null;
  const mult = !m[2] ? 1 : /^meg$/i.test(m[2]) ? 1e6 : PREFIX[m[2]] ?? PREFIX[m[2].toLowerCase()];
  const v = Number(m[1]) * mult;
  return Number.isFinite(v) ? Number(v.toPrecision(12)) : null;
}

// 0.0047 A -> "4.7 mA"
export function format(v, unit = '', digits = 4) {
  if (v == null || !Number.isFinite(v)) return '–';
  const minus = v < 0 ? '−' : '';
  let a = Math.abs(v);
  if (a < 1e-15) return `0 ${unit}`.trim();
  if (unit === '°' || unit === '%') return `${minus}${Number(a.toPrecision(digits))}${unit}`;
  if (NO_PREFIX.includes(unit)) return `${minus}${Number(a.toPrecision(digits))} ${unit}`;
  a = Number(a.toPrecision(digits));
  const [k, p] = STEPS.find(([x]) => a >= x * 0.9999999) || STEPS[STEPS.length - 1];
  return `${minus}${Number((a / k).toPrecision(digits))} ${p}${unit}`.trim();
}

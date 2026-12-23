// What the oscilloscope works out from its samples. No drawing here.
// Samples are [time, channel 1, channel 2]; a channel with nothing connected is null.
export const DIV_X = 10, DIV_Y = 8;
const lerp = (a, b, t, c) => a[c] + ((b[c] - a[c]) * (t - a[0])) / (b[0] - a[0] || 1);
export function valueAt(rows, t, c) { // between samples, in a straight line
  let lo = 0, hi = rows.length - 1; if (hi < 0 || t < rows[0][0] || t > rows[hi][0]) return null; while (hi - lo > 1) { const m = (lo + hi) >> 1; rows[m][0] <= t ? (lo = m) : (hi = m); }
  return rows[lo][c] == null || rows[hi][c] == null ? null : lerp(rows[lo], rows[hi], t, c);
}
// Where the screen starts: at the newest trigger that leaves a full screen after it
export function windowOf(log, p) {
  const T0 = p.tdiv * DIV_X, end = log.length ? log.at(-1)[0] : 0, c = p.source === '2' ? 2 : 1, up = p.edge !== 'fall';
  for (let k = log.length - 1; k > 0; k--) { const a = log[k - 1][c], b = log[k][c]; if (log[k][0] > end - T0 || a == null || b == null) continue; if (up ? a < p.level && b >= p.level : a > p.level && b <= p.level) return { from: log[k - 1][0] + ((p.level - a) / (b - a || 1)) * (log[k][0] - log[k - 1][0]), T0, locked: true }; }
  return { from: Math.max(log[0]?.[0] ?? 0, end - T0), T0, locked: false };
}
// Peak values, average, RMS, frequency and duty of one channel over some rows.
// Averages use whole cycles when there are any, or a sine's mean would depend
// on where the screen happens to cut it.
export function measure(rows, c) {
  const r = rows.filter((s) => s[c] != null); if (r.length < 3) return null; let hi = -Infinity, lo = Infinity; for (const s of r) { hi = Math.max(hi, s[c]); lo = Math.min(lo, s[c]); }
  const out = { max: hi, min: lo, pp: hi - lo, freq: null, period: null, duty: null }, mid = (hi + lo) / 2, gap = (hi - lo) * 0.15, ups = [], downs = []; let state = null;
  if (hi - lo > 1e-6 + 1e-4 * Math.max(Math.abs(hi), Math.abs(lo))) { let last = null; for (let k = 1; k < r.length; k++) { const a = r[k - 1], b = r[k]; if ((a[c] < mid) !== (b[c] < mid)) last = { t: a[0] + ((mid - a[c]) / (b[c] - a[c])) * (b[0] - a[0]), up: b[c] > a[c] }; if (b[c] > mid + gap && state !== 1) { if (state === 0 && last) ups.push(last.t); state = 1; } else if (b[c] < mid - gap && state !== 0) { if (state === 1 && last) downs.push(last.t); state = 0; } } }
  let from = r[0][0], to = r.at(-1)[0]; if (ups.length > 1) { from = ups[0]; to = ups.at(-1); out.period = (to - from) / (ups.length - 1); out.freq = 1 / out.period; const d = downs.filter((t) => t > from && t < to), high = ups.slice(0, -1).reduce((t, u) => t + ((d.find((x) => x > u) ?? u) - u), 0); out.duty = (100 * high) / (to - from); }
  let area = 0, square = 0; for (let k = 1; k < r.length; k++) { const t0 = Math.max(from, r[k - 1][0]), t1 = Math.min(to, r[k][0]); if (t1 <= t0) continue; const a = lerp(r[k - 1], r[k], t0, c), b = lerp(r[k - 1], r[k], t1, c); area += ((a + b) / 2) * (t1 - t0); square += ((a * a + a * b + b * b) / 3) * (t1 - t0); }
  const len = to - from; out.mean = area / len; out.rms = Math.sqrt(square / len); out.ac = Math.sqrt(Math.max(0, out.rms ** 2 - out.mean ** 2)); return out;
}

function fft(re, im) { // in place, length a power of two
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const w = (-2 * Math.PI) / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const c = Math.cos(w * k), s = Math.sin(w * k), a = i + k, b = a + len / 2, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
// Amplitude of every frequency in a channel, in volts peak, and its main peaks.
// A flat-top window keeps peak heights right even between bins.
export function spectrum(rows, c, N = 4096) {
  const r = rows.filter((s) => s[c] != null); if (r.length < 16) return null; const t0 = r[0][0], T = r.at(-1)[0] - t0; if (!(T > 0)) return null;
  const re = new Float64Array(N), im = new Float64Array(N), A = [0.21557895, 0.41663158, 0.277263158, 0.083578947, 0.006947368], win = (i) => { const x = (2 * Math.PI * i) / N; return A[0] - A[1] * Math.cos(x) + A[2] * Math.cos(2 * x) - A[3] * Math.cos(3 * x) + A[4] * Math.cos(4 * x); }; let k = 0, mean = 0, all = 0;
  for (let i = 0; i < N; i++) { const t = t0 + (T * i) / N, g = win(i); while (k < r.length - 2 && r[k + 1][0] < t) k++; re[i] = lerp(r[k], r[k + 1], t, c); mean += re[i] * g; all += g; } mean /= all; for (let i = 0; i < N; i++) re[i] = (re[i] - mean) * win(i);
  fft(re, im); const bins = Math.min(N / 2, Math.floor(r.length / 2)), amp = Array.from({ length: bins }, (_, i) => (2 * Math.hypot(re[i], im[i])) / N / A[0]), top = Math.max(...amp), peaks = [];
  for (let i = 3; i < bins - 3; i++) if (amp[i] > top * 0.01 && amp[i] > 1e-6 && [1, 2, 3].every((d) => amp[i] >= amp[i - d] && amp[i] > amp[i + d])) { // centre of the lobe gives the frequency
    let a = 0, b = 0; for (let d = -4; d <= 4; d++) { const v = (amp[i + d] || 0) ** 2; a += v * (i + d); b += v; } peaks.push({ f: a / b / T, v: amp[i] }); }
  peaks.sort((a, b) => b.v - a.v); return { step: 1 / T, amp, peaks: peaks.slice(0, 6), dc: mean };
}
export const nice = (x) => { const p = 10 ** Math.floor(Math.log10(x)); return [1, 2, 5, 10].map((k) => k * p).find((k) => k >= x * 0.999); };

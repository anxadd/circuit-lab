// Draws graphs on a canvas. The same code draws the screen and the exported
// image, so they always match.
//
// spec: { title, x: {label, unit, log, min, max}, marks: [{x, text}],
//         panes: [{ label, unit, series: [{name, color, x, y}] }] }
import { format } from '../parts/units.js';
import { PAPER } from './theme.js';

const FONT = '"Barlow Semi Condensed", "Arial Narrow", sans-serif';

export function niceTicks(lo, hi, count) {
  const raw = (hi - lo) / Math.max(1, count), mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.999);
  const out = [];
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + step * 1e-9; k++) out.push(Number((k * step).toPrecision(12)));
  return out;
}
function logTicks(lo, hi, room) {
  const major = [], minor = [];
  const a = Math.floor(Math.log10(lo) - 1e-9), b = Math.ceil(Math.log10(hi) + 1e-9);
  for (let d = a; d <= b; d++) for (let m = 1; m < 10; m++) { const v = m * 10 ** d; if (v >= lo * 0.9999 && v <= hi * 1.0001) (m === 1 || (b - a <= 2 && room > 420 && (m === 2 || m === 5)) ? major : minor).push(v); }
  return { major, minor };
}
// One prefix for a whole axis, so ticks read 0, 2, 4 ms and not a mix.
function scaleFor(max) {
  const s = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  return s.find(([k]) => max >= k * 0.9999) || s[s.length - 1];
}

function yRange(pane) {
  if (pane.range) return pane.range;
  let lo = Infinity, hi = -Infinity;
  for (const s of pane.series) for (const v of s.y) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (!(hi >= lo)) return [-1, 1];
  const size = Math.max(Math.abs(lo), Math.abs(hi));
  // A level line should look level, not like magnified rounding noise.
  if (hi - lo <= 1e-6 * size || size < 1e-15) return size < 1e-15 ? [-1, 1] : lo > 0 ? [0, hi * 1.25] : hi < 0 ? [lo * 1.25, 0] : [-size * 1.25, size * 1.25];
  const pad = (hi - lo) * 0.07;
  if (pane.fromZero && lo >= 0) return [0, hi + pad];
  return [lo - pad, hi + pad];
}

export function drawChart(ctx, w, h, spec, { title = false, theme: T = PAPER, reveal = 1 } = {}) {
  ctx.save();
  ctx.fillStyle = T.bg; ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  let top = 8;
  if (title && spec.title) { ctx.fillStyle = T.ink; ctx.font = `600 17px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(spec.title, 14, 20); top = 38; }
  const left = 62, right = w - 14, bottom = h - 40, gap = 24, n = spec.panes.length;
  const ph = (bottom - top - gap * n) / n, layout = { panes: [], left, right, spec };
  const X = spec.x, lx = X.log ? Math.log10 : (v) => v, x0 = lx(X.min), x1 = lx(X.max);
  const px = (v) => left + ((lx(v) - x0) / (x1 - x0)) * (right - left);
  layout.toX = (p) => { const v = x0 + ((p - left) / (right - left)) * (x1 - x0); return X.log ? 10 ** v : v; };
  layout.px = px;
  const xt = X.log ? logTicks(X.min, X.max, right - left) : { major: niceTicks(X.min, X.max, Math.max(3, (right - left) / 80)), minor: [] };
  const [xs, xp] = X.log || /^(°C|%|µε|: 1|)$/.test(X.unit) ? [1, ''] : scaleFor(Math.max(Math.abs(X.min), Math.abs(X.max)));

  spec.panes.forEach((pane, i) => {
    const t = top + i * (ph + gap) + gap, b = t + ph, [lo, hi] = yRange(pane);
    const py = (v) => b - ((v - lo) / (hi - lo)) * (b - t);
    const [ys, yp] = pane.plain ? [1, ''] : scaleFor(Math.max(Math.abs(lo), Math.abs(hi)));

    ctx.lineWidth = 1; ctx.strokeStyle = T.grid;
    const line = (a, c, d, e) => { ctx.beginPath(); ctx.moveTo(a, c); ctx.lineTo(d, e); ctx.stroke(); };
    ctx.globalAlpha = 0.6; for (const v of xt.minor) line(px(v), t, px(v), b);
    ctx.globalAlpha = 1; for (const v of xt.major) line(px(v), t, px(v), b);
    const yt = pane.ticks ? pane.ticks.filter((v) => v >= lo && v <= hi) : niceTicks(lo / ys, hi / ys, Math.max(2, ph / 34)).map((v) => v * ys);
    ctx.font = `400 13px ${FONT}`; ctx.textAlign = 'right';
    for (const v of yt) {
      ctx.strokeStyle = Math.abs(v) < 1e-12 * ys ? T.axis : T.grid; line(left, py(v), right, py(v));
      ctx.fillStyle = T.soft; ctx.fillText(String(Number((v / ys).toPrecision(6))).replace('-', '−'), left - 7, py(v));
    }
    ctx.strokeStyle = T.axis; ctx.strokeRect(left, t, right - left, b - t);

    // Pane name on the left, then a legend entry for every trace
    ctx.textAlign = 'left'; ctx.fillStyle = T.ink; ctx.font = `600 13px ${FONT}`;
    const unit = pane.unit ? ` (${yp}${pane.unit})` : '';
    ctx.fillText(pane.label + unit, left, t - 12);
    let lx2 = left + ctx.measureText(pane.label + unit).width + 16;
    ctx.font = `400 13px ${FONT}`;
    for (const s of pane.series) {
      const tw = ctx.measureText(s.name).width;
      if (lx2 + 20 + tw > right) break;
      ctx.strokeStyle = T.trace(s.color); ctx.lineWidth = 3; line(lx2, t - 12, lx2 + 13, t - 12);
      ctx.fillStyle = T.ink; ctx.fillText(s.name, lx2 + 18, t - 12); lx2 += tw + 32;
    }

    ctx.save(); ctx.beginPath(); ctx.rect(left, t - 1, (right - left) * reveal, b - t + 2); ctx.clip();
    for (const s of pane.series) {
      ctx.strokeStyle = T.trace(s.color); ctx.lineWidth = 2; ctx.shadowColor = T.trace(s.color); ctx.shadowBlur = T.glow; ctx.beginPath();
      // Many points share a pixel column: keep the first, lowest, highest, last.
      let col = null, a, c, d, e, pen = false;
      const flush = () => { if (col === null) return; for (const y of [a, c, d, e]) if (pen) ctx.lineTo(col, y); else { ctx.moveTo(col, y); pen = true; } };
      for (let k = 0; k < s.y.length; k++) {
        if (!Number.isFinite(s.y[k])) { flush(); col = null; pen = false; continue; }
        const x = Math.round(px(s.x[k]) * 4) / 4, y = Math.max(-1e5, Math.min(1e5, py(s.y[k])));
        if (x !== col) { flush(); col = x; a = c = d = e = y; } else { c = Math.min(c, y); d = Math.max(d, y); e = y; }
      }
      flush(); ctx.stroke();
    }
    ctx.restore();

    for (const [j, m] of (spec.marks || []).entries()) {
      if (m.x < X.min || m.x > X.max) continue;
      ctx.strokeStyle = T.soft; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); line(px(m.x), t, px(m.x), b); ctx.setLineDash([]);
      if (i === 0) {
        ctx.font = `500 13px ${FONT}`; const tw = ctx.measureText(m.text).width, flip = px(m.x) + tw + 10 > right || (j === 0 && spec.marks.length > 1 && px(m.x) - tw - 10 > left);
        const tx = flip ? px(m.x) - tw - 6 : px(m.x) + 6;
        ctx.fillStyle = T.veil; ctx.fillRect(tx - 2, b - 22, tw + 4, 17); ctx.fillStyle = T.ink; ctx.fillText(m.text, tx, b - 13);
      }
    }
    layout.panes.push({ t, b, py, pane });
  });

  ctx.font = `400 13px ${FONT}`; ctx.fillStyle = T.soft; ctx.textAlign = 'center';
  let last = -Infinity;
  for (const v of xt.major) {
    const s = X.log ? format(v, '', 3) : String(Number((v / xs).toPrecision(6))).replace('-', '−'), tw = ctx.measureText(s).width;
    if (px(v) - tw / 2 < last + 6) continue;
    ctx.fillText(s, Math.min(px(v), right - tw / 2 + 8), bottom + 12); last = px(v) + tw / 2;
  }
  ctx.fillStyle = T.ink; ctx.fillText(xp + X.unit ? `${X.label} (${xp}${X.unit})` : X.label, (left + right) / 2, h - 11);
  ctx.restore();
  return layout;
}

// Phasor diagram. Voltages and currents are scaled separately, since 5 V and
// 5 mA can't share a ruler; the note under the graph says so.
export function drawPhasors(ctx, w, h, items, { title, note, theme: T = PAPER } = {}) {
  ctx.save();
  ctx.fillStyle = T.bg; ctx.fillRect(0, 0, w, h);
  ctx.font = `400 13px ${FONT}`; ctx.textBaseline = 'middle';
  let top = 8;
  if (title) { ctx.fillStyle = T.ink; ctx.font = `600 17px ${FONT}`; ctx.fillText(title, 14, 20); top = 34; }
  const cx = w / 2, cy = top + (h - top - 24) / 2, R = Math.min(w / 2 - 70, (h - top - 24) / 2 - 22);
  if (R > 10) {
    ctx.strokeStyle = T.grid; ctx.lineWidth = 1;
    for (const r of [0.5, 1]) { ctx.beginPath(); ctx.arc(cx, cy, R * r, 0, 7); ctx.stroke(); }
    for (let a = 0; a < 180; a += 30) { const x = Math.cos((a * Math.PI) / 180) * R, y = Math.sin((a * Math.PI) / 180) * R; ctx.strokeStyle = a % 90 ? T.grid : T.axis; ctx.beginPath(); ctx.moveTo(cx - x, cy - y); ctx.lineTo(cx + x, cy + y); ctx.stroke(); }
    ctx.fillStyle = T.soft; ctx.font = `400 13px ${FONT}`;
    for (const [a, s] of [[0, '0°'], [90, '90°'], [180, '180°'], [270, '−90°']]) { ctx.textAlign = 'center'; ctx.fillText(s, cx + Math.cos((a * Math.PI) / 180) * (R + 17), cy - Math.sin((a * Math.PI) / 180) * (R + 12)); }
    const max = {};
    for (const p of items) max[p.unit] = Math.max(max[p.unit] || 0, Math.hypot(p.value.re, p.value.im));
    // Keep names clear of the angle labels on the ring
    const placed = [[cx + R + 8, cy, 20], [cx - R - 32, cy, 30], [cx - 10, cy - R - 12, 24], [cx - 12, cy + R + 12, 30]];
    for (const p of items) {
      const m = Math.hypot(p.value.re, p.value.im);
      if (!(m > 1e-9 * max[p.unit])) continue;
      const k = (p.unit === 'A' ? 0.72 : 1) * R / max[p.unit], x = cx + p.value.re * k, y = cy - p.value.im * k, a = Math.atan2(y - cy, x - cx);
      ctx.strokeStyle = ctx.fillStyle = T.trace(p.color); ctx.lineWidth = 2.5; ctx.shadowColor = T.trace(p.color); ctx.shadowBlur = T.glow; ctx.setLineDash(p.unit === 'A' ? [7, 4] : []);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x + 2 * Math.cos(a), y + 2 * Math.sin(a)); ctx.lineTo(x - 11 * Math.cos(a - 0.4), y - 11 * Math.sin(a - 0.4)); ctx.lineTo(x - 11 * Math.cos(a + 0.4), y - 11 * Math.sin(a + 0.4)); ctx.fill(); ctx.shadowBlur = 0;
      ctx.font = `600 14px ${FONT}`; const tw = ctx.measureText(p.name).width;
      let tx = x + Math.cos(a) * 12 + (Math.cos(a) < 0 ? -tw : 0), ty = y + Math.sin(a) * 14;
      tx = Math.max(4, Math.min(w - tw - 4, tx));
      while (placed.some((q) => Math.abs(q[1] - ty) < 15 && tx < q[0] + q[2] + 4 && q[0] < tx + tw + 4)) ty += 15;
      placed.push([tx, ty, tw]);
      ctx.textAlign = 'left'; ctx.fillStyle = T.veil; ctx.fillRect(tx - 2, ty - 8, tw + 4, 16); ctx.fillStyle = T.ink; ctx.fillText(p.name, tx, ty);
    }
  }
  if (note) { ctx.textAlign = 'center'; ctx.fillStyle = T.soft; ctx.font = `400 13px ${FONT}`; ctx.fillText(note, cx, h - 11); }
  ctx.restore();
}

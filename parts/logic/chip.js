// A box with labelled pins, used by flip-flops, counters and other chips.
//   sides(params) -> { left, right, top, bottom }, each a list of pin objects
//   gap: grid spacing between pins on the left and right
export function chip({ sides, gap = 1, half = 2, title }) {
  const lay = (p) => {
    const s = { left: [], right: [], top: [], bottom: [], ...sides(p) }, n = Math.max(s.left.length, s.right.length), h = Math.floor(((n - 1) * gap) / 2) + 1;
    const col = (list, x) => list.map((d, k) => ({ ...d, x, y: k * gap - Math.floor(((list.length - 1) * gap) / 2) }));
    const row = (list, y) => list.map((d, k) => ({ ...d, x: k - Math.floor((list.length - 1) / 2), y }));
    const low = Math.max(h, ...col(s.left, 0).concat(col(s.right, 0)).map((q) => q.y + (gap === 1 && s.bottom.length ? 2 : 1)));
    return { h, low, pins: [...col(s.left, -half - 1), ...col(s.right, half + 1), ...row(s.top, -h - 1), ...row(s.bottom, low + 1)] };
  };
  return {
    pins: (p) => lay(p).pins,
    box: (p) => { const { h, low, pins } = lay(p); return [-half - 1, -h - (pins.some((q) => q.y < -h) ? 1 : 0), half + 1, low + (pins.some((q) => q.y > low) ? 1 : 0)]; },
    draw(p) {
      const { h, low, pins } = lay(p), W = half * 20, T = -h * 20, B = low * 20;
      const legs = pins.map((q) => (q.x < -half ? `M${q.x * 20} ${q.y * 20}H${-W}` : q.x > half ? `M${W} ${q.y * 20}H${q.x * 20}` : q.y < -h ? `M${q.x * 20} ${q.y * 20}V${T}` : `M${q.x * 20} ${B}V${q.y * 20}`)).join('');
      const wedge = pins.filter((q) => q.edge).map((q) => `M${-W} ${q.y * 20 - 6}L${-W + 9} ${q.y * 20}L${-W} ${q.y * 20 + 6}`).join('');
      return `<path d="${legs}"/><rect x="${-W}" y="${T}" width="${2 * W}" height="${B - T}" rx="2"/>${wedge ? `<path d="${wedge}" stroke-width="1.5"/>` : ''}`;
    },
    labelTop: true,
    label: (p) => (title ? title(p) : ''),
    marks(p) {
      const { h, low, pins } = lay(p);
      return pins.map((q) => { const t = q.text ?? q.name, w = Math.min(0.85, 0.28 + t.length * 0.17); return q.x < -half ? { x: -half + w + (q.edge ? 0.35 : 0), y: q.y, t } : q.x > half ? { x: half - w, y: q.y, t } : { x: q.x, y: q.y < -h ? -h + 0.5 : low - 0.5, t }; });
    },
  };
}
export const input = (name, more) => ({ name, dir: 'in', ...more });
export const output = (name, more) => ({ name, dir: 'out', ...more });
export const edgeParam = { key: 'edge', label: 'Clocks on', choices: [['rise', 'Rising edge'], ['fall', 'Falling edge']], default: 'rise' };
// Whether this change of the clock is the active edge: true, false, or null
// when an unknown clock makes it impossible to say.
export function ticked(now, m, p) {
  const was = m.clk; m.clk = now;
  if (m.powerUp || was === undefined || now === was) return false;
  const to = p.edge === 'fall' ? 0 : 1;
  if (now === to) return was == null ? null : true;
  return now == null && was !== to ? null : false;
}

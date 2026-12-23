// The seven gates share a shape and pin layout; each has its own small file.
// An unknown input only matters if the answer depends on it: 0 AND ? is 0.
const spread = (n) => Array.from({ length: n }, (_, k) => 2 * k - (n - 1));
const names = (n) => ['A', 'B', 'C', 'D'].slice(0, n);

export const not = (v) => (v == null ? null : 1 - v);
export const and = (v) => (v.includes(0) ? 0 : v.includes(null) ? null : 1);
export const or = (v) => (v.includes(1) ? 1 : v.includes(null) ? null : 0);
export const xor = (v) => (v.includes(null) ? null : v.reduce((a, b) => a ^ b, 0));

const BODY = {
  and: 'M-22 -26H-2A26 26 0 0 1 -2 26H-22Z',
  or: 'M-24 -26H-10Q12 -24 24 0Q12 24 -10 26H-24Q-12 0 -24 -26Z',
};

export function gate(type, name, prefix, rule, shape, bubble = false) {
  const inputs = (p) => Math.min(4, Math.max(2, Math.round(p.inputs || 2)));
  return {
    type, name, prefix, group: 'Gates', digital: true,
    pins: (p) => [...spread(inputs(p)).map((y, k) => ({ name: names(4)[k], x: -2, y, dir: 'in' })), { name: 'Y', x: 2, y: 0, dir: 'out' }],
    box: (p) => { const h = Math.max(1.4, inputs(p) - 0.8); return [-2, -h, 2, h]; },
    params: [{ key: 'inputs', label: 'Inputs', choices: [[2, '2'], [3, '3'], [4, '4']], default: 2 }],
    label: () => '',
    draw(p) {
      const ys = spread(inputs(p)).map((y) => y * 20), top = Math.max(...ys), back = shape === 'and' ? -22 : -20;
      const stubs = ys.map((y) => `M-40 ${y}H${shape === 'and' || Math.abs(y) > 26 ? back - (shape === 'xor' ? 4 : shape === 'and' ? 0 : 4) : Math.abs(y) < 5 ? -18 : -21}`).join('');
      const wing = top > 26 ? (shape === 'and' ? `M-22 ${-top}V${top}` : `M-24 ${-top}V-26M-24 26V${top}`) : '';
      return `<path d="${stubs}${wing}M${bubble ? 32 : 24} 0H40"/><path d="${BODY[shape === 'and' ? 'and' : 'or']}"/>${shape === 'xor' ? '<path d="M-30 -26Q-18 0 -30 26"/>' : ''}${bubble ? '<circle cx="28" cy="0" r="4"/>' : ''}`;
    },
    evaluate(i, m, p) { const v = rule(names(inputs(p)).map((n) => i[n])); return { Y: bubble ? not(v) : v }; },
  };
}

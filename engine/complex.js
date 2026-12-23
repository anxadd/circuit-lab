// Small complex-number helpers. A complex number is {re, im}.
// Every function also accepts a plain number.
export const cx = (re, im = 0) => ({ re, im });
export const toC = (a) => (typeof a === 'number' ? { re: a, im: 0 } : a);
export const add = (a, b) => { a = toC(a); b = toC(b); return cx(a.re + b.re, a.im + b.im); };
export const sub = (a, b) => { a = toC(a); b = toC(b); return cx(a.re - b.re, a.im - b.im); };
export const mul = (a, b) => {
  a = toC(a); b = toC(b);
  return cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
};
export const div = (a, b) => {
  a = toC(a); b = toC(b);
  const d = b.re * b.re + b.im * b.im;
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
export const neg = (a) => { a = toC(a); return cx(-a.re, -a.im); };
export const conj = (a) => { a = toC(a); return cx(a.re, -a.im); };
export const abs = (a) => (typeof a === 'number' ? Math.abs(a) : Math.hypot(a.re, a.im));
export const deg = (a) => { a = toC(a); return (Math.atan2(a.im, a.re) * 180) / Math.PI; };
export const polar = (r, degrees) => {
  const t = (degrees * Math.PI) / 180;
  return cx(r * Math.cos(t), r * Math.sin(t));
};

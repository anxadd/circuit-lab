// The physics shared by diodes and transistors: i = Is (e^(v / nVt) - 1), at
// SPICE's standard temperature of 27 °C.
export const VT = (1.380649e-23 * 300.15) / 1.602176634e-19;

// Newton steps can overshoot wildly on an exponential. This is SPICE's limiter:
// it holds back a jump that is too big and tells the solver to go round again.
export function hold(s, vNew, vOld, nvt, is) {
  const crit = nvt * Math.log(nvt / (Math.SQRT2 * is));
  if (!(vNew > crit && Math.abs(vNew - vOld) > 2 * nvt)) return vNew;
  s.markLimited();
  if (vOld <= 0) return nvt * Math.log(vNew / nvt);
  const a = 1 + (vNew - vOld) / nvt;
  return a > 0 ? vOld + nvt * Math.log(a) : crit;
}

// Current and slope of one junction, including the tiny leak.
export function junction(v, is, nvt, gmin) {
  const e = Math.exp(Math.min(v / nvt, 700));
  return { i: is * (e - 1) + gmin * v, g: (is * e) / nvt + gmin };
}

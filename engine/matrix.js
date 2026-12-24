// Solves A x = b by LU elimination with scaled partial pivoting.
//
// Both solvers watch for cancellation: next to every entry they keep the size
// of the terms that were added to make it. A pivot that is tiny compared with
// those terms is only rounding noise, so the matrix is reported as singular
// instead of being divided by noise and returning a made-up number.
const NOISE = 1e-12;

// Splits the work in two so one factorisation can serve several right-hand
// sides. Returns {rows, order, scale} or {singular: column}. A is not changed.
// `room` is memory to reuse; the answer lives in it until the next call.
export const workspace = (n) => ({ scale: new Float64Array(n), order: new Array(n), L: Array.from({ length: n }, () => new Float64Array(n)), M: Array.from({ length: n }, () => new Float64Array(n)) });
export function factorReal(A, room = workspace(A.length)) {
  const n = A.length, { scale, order, L, M } = room; for (let i = 0; i < n; i++) order[i] = i;
  for (let i = 0; i < n; i++) {
    let s = 0; const row = A[i];
    for (let j = 0; j < n; j++) { const q = Math.abs(row[j]); if (q > s || q !== q) s = q; }
    if (s === 0) return { singular: i };
    scale[i] = s;
    const r = L[i], m = M[i], a = A[i];
    for (let j = 0; j < n; j++) { r[j] = a[j] / s; m[j] = Math.abs(r[j]); }
  }
  for (let k = 0; k < n; k++) {
    let p = -1, best = 0;
    for (let i = k; i < n; i++) {
      const v = Math.abs(L[i][k]);
      if (v > NOISE * M[i][k] && v > best) { best = v; p = i; }
    }
    if (p < 0) return { singular: k };
    if (p !== k) { let t = L[p]; L[p] = L[k]; L[k] = t; t = M[p]; M[p] = M[k]; M[k] = t; t = order[p]; order[p] = order[k]; order[k] = t; }
    const Lk = L[k], Mk = M[k];
    for (let i = k + 1; i < n; i++) {
      const Li = L[i];
      if (Li[k] === 0) continue;
      const f = Li[k] / Lk[k], af = Math.abs(f), Mi = M[i];
      for (let j = k + 1; j < n; j++) {
        if (Mk[j] === 0) continue;
        Li[j] -= f * Lk[j];
        Mi[j] += af * Mk[j];
      }
      Li[k] = f; // kept for the right-hand side
    }
  }
  return { rows: L, order, scale };
}

export function substitute({ rows, order, scale }, b) {
  const n = b.length, x = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = b[order[i]] / scale[order[i]];
    for (let j = 0; j < i; j++) s -= rows[i][j] * x[j];
    x[i] = s;
  }
  for (let i = n - 1; i >= 0; i--) {
    let s = x[i];
    for (let j = i + 1; j < n; j++) s -= rows[i][j] * x[j];
    x[i] = s / rows[i][i];
  }
  return x;
}

// Complex version, in one go; A and b are overwritten. Returns {x} or
// {singular: column}. Rows are Float64Array of [re, im, re, im, ...].
export function solveComplex(A, b) {
  const n = b.length / 2;
  const M = A.map((row) => {
    const m = new Float64Array(n);
    for (let j = 0; j < n; j++) m[j] = Math.hypot(row[2 * j], row[2 * j + 1]);
    return m;
  });
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) s = Math.max(s, M[i][j]);
    if (s === 0) return { singular: i };
    for (let j = 0; j < n; j++) { A[i][2 * j] /= s; A[i][2 * j + 1] /= s; M[i][j] /= s; }
    b[2 * i] /= s; b[2 * i + 1] /= s;
  }
  const swapB = (p, k) => {
    for (const o of [0, 1]) { const t = b[2 * p + o]; b[2 * p + o] = b[2 * k + o]; b[2 * k + o] = t; }
  };
  for (let k = 0; k < n; k++) {
    let p = -1, best = 0;
    for (let i = k; i < n; i++) {
      const v = Math.hypot(A[i][2 * k], A[i][2 * k + 1]);
      if (v > NOISE * M[i][k] && v > best) { best = v; p = i; }
    }
    if (p < 0) return { singular: k };
    if (p !== k) {
      [A[p], A[k]] = [A[k], A[p]];
      [M[p], M[k]] = [M[k], M[p]];
      swapB(p, k);
    }
    const Ak = A[k], Mk = M[k], pr = Ak[2 * k], pi = Ak[2 * k + 1], pd = pr * pr + pi * pi;
    for (let i = k + 1; i < n; i++) {
      const Ai = A[i], ar = Ai[2 * k], ai = Ai[2 * k + 1];
      if (ar === 0 && ai === 0) continue;
      const fr = (ar * pr + ai * pi) / pd, fi = (ai * pr - ar * pi) / pd;
      const af = Math.hypot(fr, fi), Mi = M[i];
      for (let j = k + 1; j < n; j++) {
        const ur = Ak[2 * j], ui = Ak[2 * j + 1];
        Ai[2 * j] -= fr * ur - fi * ui;
        Ai[2 * j + 1] -= fr * ui + fi * ur;
        Mi[j] += af * Mk[j];
      }
      b[2 * i] -= fr * b[2 * k] - fi * b[2 * k + 1];
      b[2 * i + 1] -= fr * b[2 * k + 1] + fi * b[2 * k];
      Ai[2 * k] = 0; Ai[2 * k + 1] = 0;
    }
  }
  const x = new Float64Array(2 * n);
  for (let i = n - 1; i >= 0; i--) {
    let sr = b[2 * i], si = b[2 * i + 1];
    for (let j = i + 1; j < n; j++) {
      const ar = A[i][2 * j], ai = A[i][2 * j + 1];
      sr -= ar * x[2 * j] - ai * x[2 * j + 1];
      si -= ar * x[2 * j + 1] + ai * x[2 * j];
    }
    const pr = A[i][2 * i], pi = A[i][2 * i + 1], pd = pr * pr + pi * pi;
    x[2 * i] = (sr * pr + si * pi) / pd;
    x[2 * i + 1] = (si * pr - sr * pi) / pd;
  }
  return { x };
}

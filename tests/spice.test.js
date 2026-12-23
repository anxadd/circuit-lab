// Compares this engine with answers saved from ngspice.
import { solveDC, solveTime, solvePhasor } from '../engine/index.js';
import { abs, deg } from '../engine/complex.js';
import { interp } from '../output/traces.js';
import { LIBRARY as LIB } from '../parts/index.js';
import { cases } from './spice-cases.js';
import { reference, version } from './spice-reference.js';
import { test, net } from './kit.js';

for (const c of cases) test(`Against ${version}, stage ${c.stage}`, c.name, () => {
  const want = reference[c.name];
  if (!want) throw new Error('no saved answer: run tools/spice.js');
  const n = net(...c.net), r = c.mode === 'dc' ? solveDC(n, LIB) : c.mode === 'ac' ? solvePhasor(n, LIB) : solveTime(n, LIB, { stop: c.stop });
  const bad = [];
  const check = (what, got, ref, size) => { if (!(Math.abs(got - ref) <= c.tol * size + 1e-12)) bad.push(`${what}: ${got}, SPICE ${ref}`); };
  for (const [name, [expr, get]] of Object.entries(c.read)) {
    if (c.mode === 'ac') { const v = r.nodes[get]; if (/^vp/.test(expr)) { const d = ((deg(v) - want[name] + 540) % 360) - 180; check(`${name} (°)`, d, 0, 100); } else check(name, abs(v), want[name], want[name]); }
    else if (c.mode === 'time') { const y = get(r), top = Math.max(...want[name].map(Math.abs)); c.at.forEach((t, k) => check(`${name} at ${t} s`, interp(r.t, y, t), want[name][k], top)); }
    else check(name, get(r), want[name], Math.abs(want[name]));
  }
  if (bad.length) throw new Error(bad.join('; '));
});

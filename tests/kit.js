// Tiny test helpers. Works in Node and in the browser.
import { LIBRARY } from '../parts/index.js';
export const tests = [];
export const test = (group, name, fn) => tests.push({ group, name, fn });

export function near(got, want, tol, what = 'value') {
  const scale = Math.max(Math.abs(want), 1e-12);
  if (!(Math.abs(got - want) <= tol * scale)) throw new Error(`${what}: got ${got}, expected ${want} (allowed ${tol * 100}%)`);
}
export function within(got, want, abs, what = 'value') {
  if (!(Math.abs(got - want) <= abs)) throw new Error(`${what}: got ${got}, expected ${want} ± ${abs}`);
}
export const ok = (c, what) => { if (!c) throw new Error(what); };
export function refuses(fn, code, parts) {
  let r;
  try { r = fn(); } catch (e) {
    if (e.name !== 'SolveError') throw e;
    if (e.code !== code) throw new Error(`refused with "${e.code}" (${e.message}), expected "${code}"`);
    for (const p of parts || []) if (!e.parts.includes(p)) throw new Error(`the reason doesn't point at ${p}: ${e.message}`);
    return e;
  }
  throw new Error(`gave an answer instead of refusing: ${JSON.stringify(r).slice(0, 200)}`);
}
// net('R1 a b 1000', ...) builds a netlist. First letter(s) pick the type.
const KINDS = { R: ['resistor', 'r'], C: ['capacitor', 'c'], L: ['inductor', 'l'], VM: ['voltmeter'], AM: ['ammeter'], VS: ['voltage-signal'], IS: ['current-signal'], V: ['voltage-dc', 'v'], I: ['current-dc', 'i'], SC: ['scope'], D: ['test-diode', 'is'],
  // Later stages. These go by the letters before the first digit.
  DI: ['diode'], DZ: ['zener', 'vz'], LED: ['led'], QN: ['bjt-npn', 'bf'], QP: ['bjt-pnp', 'bf'], TR: ['transformer', 'ratio'], TC: ['transformer-ct', 'ratio'], MN: ['nmos'], MP: ['pmos'], OA: ['opamp'], MO: ['dc-motor'], PT: ['potentiometer'], TH: ['thermistor'], RT: ['rtd'], LM: ['lm35'], SG: ['strain-gauge'] };
export function net(...lines) {
  const parts = [{ id: 'GND', type: 'ground', params: {}, nodes: ['0'] }];
  for (const line of lines) {
    const [text, extra] = Array.isArray(line) ? line : [line, {}];
    const w = text.split(/\s+/), id = w[0], [type, key] = KINDS[id.match(/^[A-Z]+/)[0]];
    const n = LIBRARY[type]?.pins.length ?? 2;
    const params = {};
    for (const s of (LIBRARY[type]?.params || [])) params[s.key] = s.default;
    if (w[1 + n] != null) params[key] = Number(w[1 + n]);
    parts.push({ id, type, params: { ...params, ...extra }, nodes: w.slice(1, 1 + n).map((x) => (x === '-' ? null : x)) });
  }
  return { parts };
}
export const noGround = (n) => ({ parts: n.parts.filter((p) => p.type !== 'ground') });

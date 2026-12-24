// Chips whose output is a straight-line function of what they sense: sensors
// and the instrumentation amplifier. The output can't pass its supply rails, and
// the current it gives comes from the supply pin.
//   target(params) -> { volts: [[pin, pin, gain]], amps: [[branch, gain]], plus }
//   output voltage above ground = the sum of those
export function analogOut({ type, count, V, G, O, params = [], least, quiet, target, room = [0, 0], ohms = 1, extra, more = {} }) {
  const want = (s, p) => { const t = target(p); return t.plus + (t.volts || []).reduce((a, [x, y, g]) => a + g * s.v(x, y), 0) + (t.amps || []).reduce((a, [k, g]) => a + g * s.i(k), 0); }, B = extra?.branches || 0;
  const mode = (s, p) => { const top = s.v(V, G); if (top < least) return 'off'; const w = want(s, p); return w > top - room[1] ? 'top' : w < room[0] ? 'bottom' : 'live'; };
  return {
    type, nonlinear: true, floats: true, params, branches: B + 1, pins: Array.from({ length: count }, (_, k) => ({ name: String(k + 1) })), inputs: [], outputs: [O],
    links: () => [...(extra?.links || []), ...Array.from({ length: count }, (_, k) => k).filter((k) => k !== G).map((k) => ({ a: k, b: G, kind: 'conducts' }))],
    stamp(s, p) {
      extra?.stamp(s, p); const m = mode(s, p); if (m !== s.memory.m) s.markLimited(); s.memory.m = m; const give = s.i(B) < 0; s.branch(B, O, give ? V : G); const t = target(p);
      if (m === 'off') s.equation(B, [], [[B, 1]], 0); else if (m === 'top') s.equation(B, [[O, V, 1]], [[B, -ohms]], -room[1]); else if (m === 'bottom') s.equation(B, [[O, G, 1]], [[B, -ohms]], room[0]);
      else s.equation(B, [[O, G, 1], ...(t.volts || []).map(([x, y, g]) => [x, y, -g])], [[B, -ohms], ...(t.amps || []).map(([k, g]) => [k, -g])], t.plus);
      s.conductance(V, G, quiet); for (let k = 0; k < count; k++) if (k !== G && k !== V) s.conductance(k, G, 1e-9);
    },
    currents(s, p) { const out = extra ? extra.currents(s, p) : new Array(count).fill(0), put = (a, b, i) => { out[a] += i; out[b] -= i; }, i = s.i(B); put(O, i < 0 ? V : G, i); put(V, G, quiet * s.v(V, G)); for (let k = 0; k < count; k++) if (k !== G && k !== V) put(k, G, 1e-9 * s.v(k, G)); return out; },
    ...more,
  };
}

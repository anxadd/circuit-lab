// The body and pins every dual-in-line chip shares. Pin 1 is front left when
// the notch points left, and the numbers run along the front, then back along
// the far side, as on a real chip.
import { box, cyl, tube, tin, decal, plastic, FONT, T } from '../../kit.js';

export function dip({ type, title, about, names, engine, circuit, stress, extra = {}, readings, limits, group = 'Chips', max = 7, vcc, gnd, params = [], row = 1.5 }) {
  const n = names.length, half = n / 2, at = (k) => (k < half ? { x: k - (half - 1) / 2, z: row } : { x: (n - 1 - k) - (half - 1) / 2, z: -row });
  return {
    type, name: title, prefix: 'U', group, about, plugs: true, chip: true, power: { vcc, gnd }, params, label: () => title, engine,
    pins: () => names.map((name, k) => ({ ...at(k), name: `pin ${k + 1}, ${name}` })),
    circuit: circuit || ((q, node, st) => (st.broken ? [] : [{ id: q.id, type: engine.type, params: {}, nodes: names.map((_, k) => node(k)), zero: gnd }])),
    build(q, feet, base) {
      const g = new T.Group(), dark = plastic(q.broken ? '#33251E' : '#1B1B1C', 0.62), b = box(half + 0.05, 1.35, row * 2 - 0.5, 0.12, dark, 0, 1.25, 0); g.add(b);
      for (let k = 0; k < n; k++) { const { x, z } = at(k), s = Math.sign(z); g.add(box(0.5, 0.12, 0.42, 0, tin(), x, 1.2, s * (row - 0.14)), box(0.42, 1.1, 0.1, 0, tin(), x, 0.68, z), box(0.2, 1.4, 0.1, 0, tin(), x, base > 1 ? -0.4 : 0.55, z)); }
      const notch = cyl(0.34, 0.34, 0.06, plastic('#0B0B0B', 0.9), -half / 2 + 0.06, 1.92, 0, 20), dot = cyl(0.14, 0.14, 0.05, plastic('#4A4A4A', 0.9), -half / 2 + 0.55, 1.93, 0.8, 14);
      const t = decal(half - 1, 1.7, Math.round((half - 1) * 90), (c, w, h) => { c.fillStyle = '#D9D6CE'; c.font = `600 ${h * 0.44}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const f = Math.min(1, (w * 0.94) / c.measureText(title).width); c.font = `600 ${h * 0.44 * f}px ${FONT}`; c.fillText(title, w / 2, h * 0.36); c.font = `400 ${h * 0.24}px ${FONT}`; c.fillStyle = '#8F8C86'; c.fillText(q.id, w / 2, h * 0.76); }); t.position.set(0.2, 1.94, 0); g.add(notch, dot, t); return g;
    },
    stress: stress || limits?.(max) || ((q, r) => { const x = r[q.id]; if (!x) return null; const v = x.pinV[vcc] - x.pinV[gnd]; if (v < -0.6) return { level: 1 + -v, slow: 1.5, why: `its power is backwards. Pin ${vcc + 1} is + and pin ${gnd + 1} is ground` }; const i = Math.max(...x.pinI.map((a, k) => (k === vcc || k === gnd ? 0 : Math.abs(a)))); return v > max ? { level: 1 + (v - max) * 1.5, slow: 1, why: `it had ${v.toFixed(1)} V across its power pins, and it can take ${max} V` } : { level: i / (extra.pinMax || 0.05), slow: 2, why: `${Math.round(i * 1000)} mA went through one pin. Add a resistor` }; }),
    readout: readings || ((q, r) => (r[q.id] ? names.map((name, k) => [`${k + 1}  ${name}`, r[q.id].pinV[k] - r[q.id].pinV[gnd], 'V']) : [])),
  };
}

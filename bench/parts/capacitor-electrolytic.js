import { standing, cyl, box, plastic, metal } from '../kit.js';
import { format } from '../../parts/units.js';

export default {
  type: 'electrolytic', name: 'Electrolytic capacitor', prefix: 'C', group: 'Basics', about: 'Stores more; the striped leg is −', bendy: true, span: 1, ends: ['+', '−'],
  params: [{ key: 'c', label: 'Capacitance', unit: 'F', default: 1e-4, positive: true, min: 1e-8, quick: [1e-6, 1e-5, 4.7e-5, 1e-4, 1e-3] }, { key: 'rated', label: 'Rated for', choices: [[16, '16 V'], [25, '25 V'], [50, '50 V']], default: 25 }],
  label: (p) => format(p.c, 'F'),
  circuit: (q, n, st) => (st.broken ? [] : [{ id: q.id, type: 'capacitor', params: { c: q.params.c, v0: 0 }, nodes: [n(0), `${q.id}.in`] }, { id: `${q.id}.r`, type: 'resistor', params: { r: 0.3 }, nodes: [`${q.id}.in`, n(1)] }]),
  build(q, feet) {
    const { group, body } = standing(feet, 0.55, 1), r = q.params.c >= 5e-4 ? 1.95 : q.params.c >= 5e-5 ? 1.25 : 1, h = r * 2.6;
    body.add(cyl(r, r, h, plastic('#1B2A4A', 0.35), 0, h / 2, 0), cyl(r * 0.98, r * 0.98, 0.12, metal('#AEB4BD', 0.4), 0, h + 0.02, 0));
    const stripe = cyl(r * 1.012, r * 1.012, h * 0.96, plastic('#C9D3E4', 0.5), 0, h / 2, 0); stripe.geometry = stripe.geometry.clone(); stripe.scale.set(0.35, 1, 0.55); stripe.position.x = r * 0.68; body.add(stripe);
    for (let k = 0; k < 3; k++) body.add(box(0.05, 0.12, r * 0.4, 0, plastic('#1B2A4A', 0.5), r * 1.035, h * (0.25 + k * 0.25), 0));
    if (q.broken) body.children[1].position.y += 0.7;
    return group;
  },
  stress(q, r) { const v = r[q.id]?.v; if (v == null) return null; return v < -0.8 ? { level: 1 + -v, slow: 1.2, why: 'it was connected backwards. The striped leg has to be the more negative one' } : { level: v / q.params.rated, slow: 1.5, why: `it had ${format(v, 'V', 3)} across it, and it's rated for ${q.params.rated} V` }; },
  death: 'pop',
  readout: (q, r) => (r[q.id] ? [['Voltage', r[q.id].v, 'V'], ['Current', r[q.id].i, 'A'], ['Charge', r[q.id].v * q.params.c, 'C']] : []),
};

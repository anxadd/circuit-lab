// The schematic side of a chip: a box with inputs on the left, outputs on the
// right, + on top and ground below. Pin numbers match the real package, because
// `names` lists the pins in order. Gate chips show each gate as its own cell.
//   gate: ['&', true]   the sign inside each cell, and whether its output inverts
//   analog              outputs are voltages, so it isn't called high or low
//   sign                what the palette shows on the chip
export function drawn({ title, names, vcc, gnd, engine, gate, sign = gate[0], group = 'Chips', prefix = 'U', analog = false, params = engine.params || [], label = () => title, facts }) {
  const W = 3, text = (n) => n.replace(/^(.*) \(low\)$/, '/$1'), at = new Array(names.length), { inputs, outputs } = engine, rest = names.map((_, k) => k).filter((k) => ![...inputs, ...outputs, vcc, gnd].includes(k)); let rows;
  if (gate) { const units = [...new Set(names.map((n) => /^(\d)[ABY]$/.exec(n)?.[1]).filter(Boolean))].sort(), step = names.includes('1B') ? 2 : 1; units.forEach((u, g) => { const y = g * (step + 1); at[names.indexOf(`${u}A`)] = [-W - 1, y]; if (step === 2) at[names.indexOf(`${u}B`)] = [-W - 1, y + 1]; at[names.indexOf(`${u}Y`)] = [W + 1, y]; }); rows = { n: units.length * (step + 1) - 1, cells: units.length, step }; }
  else { inputs.forEach((k, y) => { at[k] = [-W - 1, y]; }); [...outputs, ...rest].forEach((k, y) => { at[k] = [W + 1, y]; }); rows = { n: Math.max(inputs.length, outputs.length + rest.length) }; }
  const mid = Math.floor((rows.n - 1) / 2), room = gate ? 0 : 1, T = -mid - 1 - room, B = rows.n - mid + room; for (const p of at) if (p) p[1] -= mid; at[vcc] = [0, T - 1]; at[gnd] = [0, B + 1];
  const pins = names.map((name, k) => ({ name: `pin ${k + 1}, ${name}`, x: at[k][0], y: at[k][1] })), inv = gate?.[1] ? outputs : outputs.filter((k) => /̅/.test(names[k]));
  return {
    ...engine, name: title, prefix, group, params, names, vcc, gnd, title, pins, box: [-W - 1, T - 1, W + 1, B + 1], labelBy: true, label, main: { v: [outputs[0], gnd], i: outputs[0] },
    traces: outputs.map((k) => ({ name: names[k], unit: 'V', p: k, q: gnd })).concat([{ name: 'supply I', unit: 'A', current: vcc }]),
    facts: facts || ((p, r) => [['Power', `${Number((r.pinV[vcc] - r.pinV[gnd]).toPrecision(4))} V`], ...outputs.slice(0, 8).map((k) => [names[k], r.pinV[k] - r.pinV[gnd] > (r.pinV[vcc] - r.pinV[gnd]) / 2 ? 'high' : 'low'])].slice(0, analog ? 1 : 9)),
    thumb: `<svg viewBox="-46 -34 92 68" aria-hidden="true"><g class="sym"><path d="${[-24, -8, 8, 24].map((x) => `M${x} -20V-30M${x} 20V30`).join('')}"/><rect x="-36" y="-20" width="72" height="40" rx="4"/><path d="M-36 -6a6 6 0 0 1 0 12"/></g><text class="glyph" x="3" y="1">${sign}</text></svg>`,
    draw() {
      const legs = at.map(([x, y], k) => (y === T - 1 ? `M0 ${(T - 1) * 20}V${T * 20}` : y === B + 1 && x === 0 ? `M0 ${(B + 1) * 20}V${B * 20}` : `M${x * 20} ${y * 20}H${Math.sign(x) * (W * 20 + (inv.includes(k) ? 7 : 0))}`)).join('');
      const lines = rows.cells ? Array.from({ length: rows.cells - 1 }, (_, g) => `M${-W * 20} ${((g + 1) * (rows.step + 1) - mid - 1) * 20}H${W * 20}`).join('') : '', wedges = names.map((n, k) => (/CLK/.test(n) && at[k][0] < 0 ? `M${-W * 20} ${at[k][1] * 20 - 5}L${-W * 20 + 8} ${at[k][1] * 20}L${-W * 20} ${at[k][1] * 20 + 5}` : '')).join('');
      return `<path d="${legs}"/><rect x="${-W * 20}" y="${T * 20}" width="${W * 40}" height="${(B - T) * 20}" rx="3"/>${lines || wedges ? `<path d="${lines}${wedges}" stroke-width="1.2"/>` : ''}${inv.map((k) => `<circle cx="${W * 20 + 3.5}" cy="${at[k][1] * 20}" r="3.5" stroke-width="1.5"/>`).join('')}`;
    },
    marks: () => [...names.map((n, k) => { const [x, y] = at[k], t = text(n), w = Math.min(1.9, 0.35 + t.length * 0.195) + (/CLK/.test(n) ? 0.35 : 0); return x < 0 ? { x: -W + w, y, t } : x > 0 ? { x: W - w, y, t } : { x: 0, y: y < 0 ? T + 0.42 : B - 0.42, t }; }).filter((m) => !(gate && m.x === 0)), ...(gate ? Array.from({ length: rows.cells }, (_, g) => ({ x: 0, y: g * (rows.step + 1) - mid + (rows.step - 1) / 2, t: gate[0] })) : [])],
  };
}

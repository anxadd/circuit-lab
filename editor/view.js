// Draws the sheet as SVG. Knows how things look, not what happens on a tap.
import { UNIT as U, key, turn, pinsOf, boxOf } from './geometry.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const SHEET_CSS = `
.w,.sym{fill:none;stroke:#16264C;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.sym circle,.sym rect{fill:#FDFEFD}
.w.one{stroke:#0E8A5F;stroke-width:3}.w.unknown{stroke:#7C8797;stroke-dasharray:5 5}
.j{fill:#16264C}.loose{fill:#FDFEFD;stroke:#16264C;stroke-width:1.5}
text{font-family:"Barlow Semi Condensed","Arial Narrow",sans-serif;fill:#16264C;font-size:14px}
.id{font-weight:600}.val{fill:#3E4C6E}.mark{font-size:13px;text-anchor:middle;dominant-baseline:central}
.glyph{font-size:19px;font-weight:600;text-anchor:middle;dominant-baseline:central}
.read{fill:#A8330F;font-weight:600;font-size:15px}.node{fill:#A8330F;font-size:13px}
.halo{paint-order:stroke;stroke:#FDFEFD;stroke-width:4px;stroke-linejoin:round}`;

export function symbol(def, params, rot = 0, live = null) {
  const icon = def.icon ? `<path d="${def.icon(params)}"/>` : '';
  const at = (x, y) => { const [a, b] = turn(x * U, y * U, rot); return `x="${a}" y="${b}"`; };
  const marks = ((typeof def.marks === 'function' ? def.marks(params, live) : def.marks) || []).map((m) => `<text class="mark" ${at(m.x, m.y)}>${m.t}</text>`).join('');
  const glyph = def.glyph ? `<text class="glyph" x="0" y="1">${def.glyph}</text>` : '';
  return `<g class="sym" transform="rotate(${rot * 90})">${def.draw(params, live)}</g><g class="sym">${icon}</g>${marks}${glyph}`;
}

function labels(part, def, reading, value = def.label(part.params)) {
  const [a, b, c, d] = boxOf(part, def).map((v) => v * U), lines = [];
  if (def.isGround) return '';
  const name = `<tspan class="id">${esc(part.id)}</tspan>${value ? `<tspan class="val" dx="5">${esc(value)}</tspan>` : ''}`;
  const reads = reading || [];
  if (def.labelBy) { // beside the leg on top, for chips
    lines.push(`<text class="halo" x="${(a + c) / 2 + 9}" y="${b + 13}">${name}</text>`);
    reads.forEach((r, k) => lines.push(`<text class="halo read" x="${(a + c) / 2 + 9}" y="${d - 3 + k * 17}">${esc(r)}</text>`));
  } else if (def.labelTop || c - a >= d - b) {
    lines.push(`<text class="halo" text-anchor="middle" x="${(a + c) / 2}" y="${b - 5}">${name}</text>`);
    reads.forEach((r, k) => lines.push(`<text class="halo read" text-anchor="middle" x="${(a + c) / 2}" y="${d + 17 + k * 17}">${esc(r)}</text>`));
  } else {
    const x = c + 7, y = (b + d) / 2 - (reads.length * 8);
    lines.push(`<text class="halo" x="${x}" y="${y + (value ? -3 : 5)}"><tspan class="id">${esc(part.id)}</tspan></text>`);
    if (value) lines.push(`<text class="halo val" x="${x}" y="${y + 13}">${esc(value)}</text>`);
    reads.forEach((r, k) => lines.push(`<text class="halo read" x="${x}" y="${y + (value ? 30 : 22) + k * 17}">${esc(r)}</text>`));
  }
  return lines.join('');
}

// Light from an LED that is on
function lit(def, part, result) {
  const g = result && def.glow?.(part.params, result);
  return g && g.level > 0.03 ? `<circle class="lit" r="${16 + 10 * g.level}" fill="${g.colour}" opacity="${(0.2 + 0.5 * g.level).toFixed(2)}"/>` : '';
}

const line = (w) => `M${w.map((p) => `${p[0] * U} ${p[1] * U}`).join('L')}`;

// ui: { selected: {part|wire}, bad: [ids], readings: {id: [text]}, nodes: {name: text}, nodeAt, ghost, draft, target }
export function sheet(doc, library, ui = {}) {
  const out = [], bad = new Set(ui.bad || []);
  const count = new Map(), pins = new Set();
  for (const w of doc.wires) for (const e of [w[0], w[w.length - 1]]) count.set(key(...e), (count.get(key(...e)) || 0) + 1);
  for (const p of doc.parts) for (const q of pinsOf(p, library[p.type])) { pins.add(key(...q)); count.set(key(...q), (count.get(key(...q)) || 0) + 1); }

  for (const p of doc.parts) {
    if (!bad.has(p.id) && ui.selected?.part !== p.id) continue;
    const [a, b, c, d] = boxOf(p, library[p.type]).map((v) => v * U);
    out.push(`<rect class="${bad.has(p.id) ? 'badbox' : 'selbox'}" x="${a - 5}" y="${b - 5}" width="${c - a + 10}" height="${d - b + 10}" rx="5"/>`);
  }
  doc.wires.forEach((w, i) => { if (ui.selected?.wire === i) out.push(`<path class="selwire" d="${line(w)}"/>`); });
  for (const w of doc.wires) out.push(`<path class="w${ui.level ? ` ${ui.level(w)}` : ''}"${ui.wireColour ? ` style="stroke:${ui.wireColour(w)}"` : ''} d="${line(w)}"/>`);
  for (const p of doc.parts) out.push(`<g transform="translate(${p.x * U} ${p.y * U})">${lit(library[p.type], p, ui.results?.[p.id])}${symbol(library[p.type], p.params, p.rot, ui.live?.[p.id])}</g>`);
  for (const [k, c] of count) {
    const [x, y] = k.split(',').map((v) => v * U);
    if (c > 2) out.push(`<circle class="j" cx="${x}" cy="${y}" r="3.6"/>`);
    else if (c === 1) out.push(`<circle class="loose" cx="${x}" cy="${y}" r="3.2"/>`);
  }
  for (const p of doc.parts) out.push(labels(p, library[p.type], ui.readings?.[p.id], ui.values?.[p.id]));
  if (ui.nodes) {
    const spot = new Map();
    for (const w of doc.wires) {
      const n = ui.nodeAt(...w[0]);
      if (!n || n === '0') continue;
      for (let k = 1; k < w.length; k++) {
        const [p, q] = [w[k - 1], w[k]], flat = p[1] === q[1], len = (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1])) * (flat ? 2 : 1);
        if (len > (spot.get(n)?.len || 0)) spot.set(n, { len, flat, x: ((p[0] + q[0]) / 2) * U, y: ((p[1] + q[1]) / 2) * U });
      }
    }
    for (const [n, s] of spot) if (ui.nodes[n]) out.push(`<text class="halo node" x="${s.x + (s.flat ? 0 : 11)}" y="${s.y + (s.flat ? 21 : 4)}" ${s.flat ? 'text-anchor="middle"' : ''}>${esc(ui.nodes[n])}</text>`);
  }
  if (ui.draft) out.push(`<path class="${ui.draft.ok ? 'draft' : 'draft no'}" d="${line(ui.draft.pts)}"/>`);
  if (ui.target) out.push(`<circle class="target" cx="${ui.target[0] * U}" cy="${ui.target[1] * U}" r="9"/>`);
  if (ui.ghost) out.push(`<g class="ghost" transform="translate(${ui.ghost.x * U} ${ui.ghost.y * U})">${symbol(library[ui.ghost.type], ui.ghost.params, ui.ghost.rot)}</g>`);
  return out.join('');
}

export function bounds(doc, library) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  const grow = (x, y) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); };
  for (const p of doc.parts) {
    const q = boxOf(p, library[p.type]), tall = !library[p.type].labelTop && q[3] - q[1] > q[2] - q[0];
    grow(q[0] - 0.5, q[1] - (tall ? 0.3 : 1.2)); grow(q[2] + (tall ? 4 : 0.5), q[3] + 0.5);
  }
  for (const w of doc.wires) for (const p of w) grow(...p);
  return a > c ? null : [a * U, b * U, c * U, d * U];
}

// Standalone picture of the circuit
export function sheetImage(doc, library, ui, fontCSS) {
  const [a, b, c, d] = bounds(doc, library), m = 24, w = c - a + 2 * m, h = d - b + 2 * m;
  return { w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${a - m} ${b - m} ${w} ${h}"><style>${fontCSS}${SHEET_CSS}</style>${sheet(doc, library, ui)}</svg>` };
}

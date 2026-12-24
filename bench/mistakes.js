// Find my mistake: looks over a bench the way a lab assistant would. Returns
//   [{ ids, bad, text }]   bad: true breaks something, false is worth a look
import * as M from './model.js';
import { nets, spot, end, place } from './nets.js';
import { format } from '../parts/units.js';

const isAmp = (q) => (q.type === 'panel' && q.params.kind === 'ma') || (q.type === 'multimeter' && q.params.mode.startsWith('ma')), isVolt = (q) => (q.type === 'panel' && q.params.kind === 'v') || (q.type === 'multimeter' && q.params.mode[0] === 'v');
const SOURCE = new Set(['supply', 'battery', 'generator', 'mains', 'threephase', 'trainer', 'solar']), names = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

export function findMistakes(doc, parts, library, runner) {
  const out = [], say = (ids, bad, text) => { if (!out.some((m) => m.text === text)) out.push({ ids: [].concat(ids), bad, text }); }, N = nets(doc, parts, library, runner.state), R = runner.results, items = doc.items.filter((q) => q.type !== 'board'), told = new Set();
  const others = (n, id) => N.on(n).filter((x) => x.id !== id), sources = items.filter((q) => SOURCE.has(q.type) && q.params.on !== '0');

  for (const q of items) if (q.broken) { say(q.id, true, parts[q.type].death === 'fuse' ? `${q.id} has a blown fuse. Fix what caused it, then replace it.` : `${q.id} is burnt out. Fix what caused it, then replace it.`); told.add(q.id); }
  for (const s of items) if (s.type === 'supply' && s.params.on === '0') { say(s.id, true, `${s.id}’s output is off. Press its green button.`); }
  if (items.length && !items.some((q) => SOURCE.has(q.type))) say([], true, 'There’s no power on the bench. Add a supply or a battery.');
  if (runner.error) say(runner.error.parts || [], true, runner.error.message);

  // Shorts
  for (const s of sources) { if (N.of(s.id, 0) === N.of(s.id, 1)) { say(s.id, true, `${s.id} is shorted: its + and − are joined by wire. Trace the wires from both terminals.`); told.add(s.id); } else if (s.type === 'supply' && R[s.id] && -R[s.id].i > s.params.limit * 0.9999) { const by = items.find((q) => isAmp(q) && new Set([N.of(q.id, 0), N.of(q.id, 1), N.of(s.id, 0), N.of(s.id, 1)]).size === 2); if (!by) say(s.id, true, `${s.id} has hit its current limit of ${format(s.params.limit, 'A')}, so its voltage has dropped to ${format(R[s.id].v, 'V', 3)}. Something is drawing too much, or the limit is set too low.`); } }

  // Meters
  for (const q of items.filter(isAmp)) {
    const a = N.of(q.id, 0), b = N.of(q.id, 1); if (a === b) continue; const across = items.filter((o) => o !== q && !isAmp(o) && !isVolt(o) && o.type !== 'scope' && (o.legs || parts[o.type].post || o.tips?.length === 2) && ((N.of(o.id, 0) === a && N.of(o.id, 1) === b) || (N.of(o.id, 0) === b && N.of(o.id, 1) === a)));
    const src = across.find((o) => SOURCE.has(o.type)); if (src) { say([q.id, src.id], true, `${q.id} measures current, but it’s straight across ${src.id}. That’s a short circuit. Put it in series, in line with a part.`); told.add(q.id); } else if (across.length) { say([q.id, across[0].id], true, `${q.id} measures current, but it’s across ${across[0].id}, so the current skips ${across[0].id}. Break the circuit and put ${q.id} in the gap.`); told.add(q.id); }
  }
  for (const q of items.filter(isVolt)) for (const k of [0, 1]) { const o = others(N.of(q.id, k), q.id), only = o.length === 1 && M.find(doc, o[0].id); if (only && (only.legs || isAmp(only)) && R[q.id] && Math.abs(R[q.id].v) > 0.2 && others(N.of(only.id, 1 - o[0].k), only.id).length) { say([q.id, only.id], true, `${q.id} measures voltage, but it’s in series with ${only.id}. Almost no current gets through it. Put it across the part you’re measuring.`); told.add(q.id).add(only.id); } }

  // Legs that go nowhere, and parts that short themselves
  for (const q of items) {
    const def = parts[q.type]; if (told.has(q.id) && q.broken) continue;
    if (q.legs || q.tips?.length === 2) {
      const ends = [0, 1].map((k) => ({ k, p: place(doc, q, k, parts), n: N.of(q.id, k) })), idle = ends.filter((e) => !others(e.n, q.id).length);
      if (ends[0].n === ends[1].n) { const same = M.strip(doc, ends[0].p) && M.strip(doc, ends[0].p) === M.strip(doc, ends[1].p); say(q.id, true, same ? `${q.id} has both ${q.legs ? 'legs' : 'leads'} in ${spot(ends[0].p)}. Those holes are joined, so it’s bypassed. Move one to another row.` : `A wire joins both ends of ${q.id}, so it does nothing.`); told.add(q.id); continue; }
      if (told.has(q.id) || SOURCE.has(q.type)) continue; if (idle.length === 2) { if (ends.some((e) => M.isHole(e.p)) || q.legs) say(q.id, false, `${q.id} isn’t connected to anything.`); told.add(q.id); } else if (idle.length) { const e = idle[0], s = spot(e.p), near = s && neighbour(doc, N, e.p, q.id, parts); say(q.id, true, s ? `${end(q, e.k, parts, doc)} is alone in ${s}. Nothing else is plugged in there.${near ? ` ${near} is one row over.` : ''}` : `${end(q, e.k, parts, doc)} isn’t plugged in.`); told.add(q.id); }
    } else if (def.post && SOURCE.has(q.type) && q.type !== 'trainer') { const idle = [0, 1].filter((k) => !others(N.of(q.id, k), q.id).length); if (idle.length) say(q.id, true, idle.length === 2 ? `${q.id} isn’t wired to anything.` : `${end(q, idle[0], parts, doc)} isn’t wired to anything, so no current can come back.`); }
  }
  for (const w of doc.wires) for (const p of [w.a, w.b]) if (Array.isArray(p)) say(w.id, true, `One end of ${w.id} is lying on the table.`);
  for (const w of doc.wires) { const a = M.strip(doc, w.a); if (a && a === M.strip(doc, w.b)) say(w.id, false, `Both ends of ${w.id} are in ${spot(w.a)}, so it does nothing.`); }

  // Islands with no power
  const up = new Map(), top = (n) => { if (!up.has(n)) up.set(n, n); while (up.get(n) !== n) n = up.get(n); return n; }; for (const q of items) { const c = (q.tips || M.legs(doc, q, parts)).map((_, k) => N.of(q.id, k)); c.forEach((n) => up.set(top(n), top(c[0]))); }
  if (sources.length) { const live = new Set(sources.map((s) => top(N.of(s.id, 0)))), dead = items.filter((q) => !told.has(q.id) && !SOURCE.has(q.type) && !live.has(top(N.of(q.id, 0))) && !(q.type === 'multimeter' && ['ohm', 'dio'].includes(q.params.mode)) && (q.tips || M.legs(doc, q, parts)).some(M.isHole)); if (dead.length) say(dead.map((q) => q.id), true, `${names(dead.slice(0, 5).map((q) => q.id))} ${dead.length > 1 ? 'have' : 'has'} no path to any power. The two long rails on each side of the board aren’t joined to each other.`); }

  // Backwards parts and overloads
  for (const q of items) {
    if (told.has(q.id) || q.broken) continue; const r = R[q.id], def = parts[q.type];
    if (r && q.type === 'led' && r.v < -0.5) { say(q.id, true, `${q.id} is backwards. Its + leg is on the more negative side. Use Swap ends.`); continue; }
    if (r && q.type === 'electrolytic' && r.v < -0.8) { say(q.id, true, `${q.id} is backwards. The striped leg has to be on the more negative side.`); continue; }
    const s = def.stress?.(q, R, runner.state[q.id]); if (s && (s.level > 1.3 || (s.level > 1 && runner.state[q.id]?.heat > 0.15))) say(q.id, true, `${q.id} is overloaded: ${s.why}.`); else if (s && s.level > 0.85 && s.level <= 1) say(q.id, false, `${q.id} is close to its limit.`);
    if (!def.chip) continue;
    const v = /^lm(741|358|324)$/.test(q.type) ? null : def.engine, on = (k) => others(N.of(q.id, k), q.id).length > 0, pin = (k) => def.pins(q.params)[k].name, pw = def.power;
    const missing = [pw.vcc, pw.gnd].filter((k) => !on(k)); if (missing.length) { say(q.id, true, `${q.id} has no power: ${names(missing.map(pin))} ${missing.length > 1 ? 'aren’t' : 'isn’t'} connected.`); continue; }
    if (r && v && r.pinV[pw.vcc] - r.pinV[pw.gnd] < 2 && r.pinV[pw.vcc] - r.pinV[pw.gnd] > -0.6) { say(q.id, true, `${q.id} only has ${format(r.pinV[pw.vcc] - r.pinV[pw.gnd], 'V', 3)} across its power pins.`); continue; }
    const outs = new Set(def.engine.outputs || []), used = [...outs].filter(on), input = (x) => { const o = M.find(doc, x.id); return parts[o.type].engine?.inputs?.includes(x.k) || isVolt(o) || o.type === 'scope'; }, float = (def.engine.inputs || []).filter((k) => others(N.of(q.id, k), q.id).every(input) && !N.on(N.of(q.id, k)).some((x) => x.id === q.id && !input(x)) && !drives(def, k, used)); if (float.length && used.length) say(q.id, false, `${q.id}: ${names(float.map(pin))} ${float.length > 1 ? 'are inputs' : 'is an input'} with nothing connected. Here ${float.length > 1 ? 'they read' : 'it reads'} 0, but on a real chip ${float.length > 1 ? 'they' : 'it'} could read anything. Tie ${float.length > 1 ? 'them' : 'it'} to + or −.`);
  }
  return out.sort((a, b) => b.bad - a.bad);
}
// Gate chips hold several separate gates; only complain about gates in use
function drives(def, k, used) { const g = /^hc(00|02|04|08|10|11|14|20|27|32|86|125|7266)$/.test(def.type) && ((n) => n.match(/(\d)(?:[A-DY]$|OE)/)?.[1])(def.pins({})[k].name); return g ? !used.some((o) => def.pins({})[o].name.match(/(\d)(?:[A-DY]$|OE)/)?.[1] === g) : false; }
function neighbour(doc, N, p, id, parts) { const [b, h] = p.split('/'), m = /^(\d+)([a-j])$/.exec(h); if (!m) return null; for (const d of [-1, 1]) { const q = `${b}/${Number(m[1]) + d}${m[2]}`; if (!M.holeInfo(doc, q)) continue; const x = N.on(N.at(q)).find((y) => y.id !== id && M.isHole(y.at) && M.strip(doc, y.at) === M.strip(doc, q)); if (x) return end(M.find(doc, x.id), x.k, parts, doc).replace(/’s (left|right|back|front) leg/, ''); } return null; }

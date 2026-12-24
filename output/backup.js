// Everything saved in this browser, in one file: benches, drawings and what is
// open now. Restoring adds to what is here and never replaces anything.
const BENCH = 'circuit-lab.bench.saved', DRAW = 'circuit-lab.saved';
// A browser keeps about 5 million characters for a site, and one can take 3 bytes,
// so a full backup stays under this. Anything bigger is refused before it's read.
export const MOST_FILE = 20e6;
const get = (k, store) => { try { return JSON.parse(store.getItem(k)) || {}; } catch { return {}; } };
export const isBackup = (o) => o?.kind === 'circuit-lab-backup';
export function makeBackup(store = localStorage, now = Date.now()) {
  const list = (k, open) => { const a = Object.values(get(k, store)).filter((s) => s?.doc), o = get(open, store); return o.name && !a.some((s) => JSON.stringify(s.doc) === JSON.stringify(o)) ? [...a, { name: a.some((s) => s.name === o.name) ? `${o.name} (open)` : o.name, when: now, doc: o }] : a; };
  return { kind: 'circuit-lab-backup', version: 1, when: now, benches: list(BENCH, 'circuit-lab.bench.now'), drawings: list(DRAW, 'circuit-lab.now') };
}
// read: { bench, drawing } turn raw data into a checked document, or throw
export function restoreBackup(raw, read, store = localStorage) {
  const done = { added: 0, same: 0, bad: 0 };
  for (const [key, items, check] of [[BENCH, raw.benches, read.bench], [DRAW, raw.drawings, read.drawing]]) {
    const all = get(key, store); for (const s of Array.isArray(items) ? items.slice(0, 2000) : []) {
      let doc; try { doc = check(s?.doc); } catch { done.bad++; continue; } const base = String(s.name || doc.name || 'Untitled').slice(0, 60), text = JSON.stringify(doc); let name = base;
      const has = (n) => Object.hasOwn(all, n); if (Object.values(all).some((x) => JSON.stringify(x.doc) === text)) { done.same++; continue; } for (let k = 2; has(name) || name === '__proto__'; k++) name = `${base} (${k})`;
      all[name] = { name, when: Number(s.when) || Date.now(), doc: { ...doc, name } }; done.added++;
    }
    store.setItem(key, JSON.stringify(all));
  }
  return done;
}
// Asks the browser not to clear this site's data to save space. Some say no.
export const protect = async () => { try { return !!(await navigator.storage?.persisted?.()) || !!(await navigator.storage?.persist?.()); } catch { return false; } };

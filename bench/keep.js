// Saved benches live in this browser. Storage can be full, blocked or cleared,
// so every call is wrapped. Links carry the whole bench inside themselves.
const NOW = 'circuit-lab.bench.now', ALL = 'circuit-lab.bench.saved';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const autosave = (doc) => write(NOW, doc);
export const last = () => read(NOW, null);
export const list = () => Object.values(read(ALL, {})).sort((a, b) => b.when - a.when);
export const save = (doc) => write(ALL, { ...read(ALL, {}), [doc.name]: { name: doc.name, when: Date.now(), doc } });
export const has = (name) => Object.hasOwn(read(ALL, {}), name);
export const freeName = (base) => { let k = 2; while (has(`${base} ${k}`)) k++; return `${base} ${k}`; };
export const forget = (name) => { const a = read(ALL, {}); delete a[name]; return write(ALL, a); };

// Anyone can write a link, and a few KB can unpack to gigabytes. So the size is
// watched while it unpacks, and it stops the moment it goes over.
export const LIMIT = { link: 1.5e6, bench: 3e6 };
async function pipe(bytes, stream, most = Infinity) {
  const r = new Blob([bytes]).stream().pipeThrough(stream).getReader(), bits = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > most) { r.cancel().catch(() => {}); throw new Error('too big'); } bits.push(value); }
  const out = new Uint8Array(n); let at = 0; for (const b of bits) { out.set(b, at); at += b.length; } return out;
}
// Never makes a link that unpack() would refuse
export async function pack(doc) { const raw = new TextEncoder().encode(JSON.stringify(doc)); if (raw.length > LIMIT.bench) throw new Error('too big'); const s = await squeeze(raw); if (s.length > LIMIT.link) throw new Error('too big'); return s; }
export async function squeeze(raw) { const b = await pipe(raw, new CompressionStream('deflate-raw')); let s = ''; for (const c of b) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export async function unpack(text) { if (text.length > LIMIT.link) throw new Error('too big'); const b = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); return JSON.parse(new TextDecoder().decode(await pipe(b, new DecompressionStream('deflate-raw'), LIMIT.bench))); }

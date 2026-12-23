// Saved benches live in this browser. Storage can be full, blocked or cleared,
// so every call is wrapped. Links carry the whole bench inside themselves.
const NOW = 'circuit-lab.bench.now', ALL = 'circuit-lab.bench.saved';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const autosave = (doc) => write(NOW, doc);
export const last = () => read(NOW, null);
export const list = () => Object.values(read(ALL, {})).sort((a, b) => b.when - a.when);
export const save = (doc) => write(ALL, { ...read(ALL, {}), [doc.name]: { name: doc.name, when: Date.now(), doc } });
export const forget = (name) => { const a = read(ALL, {}); delete a[name]; return write(ALL, a); };

const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export async function pack(doc) { const b = await pipe(new TextEncoder().encode(JSON.stringify(doc)), new CompressionStream('deflate-raw')); let s = ''; for (const c of b) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export async function unpack(text) { const b = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); const out = await pipe(b, new DecompressionStream('deflate-raw')); if (out.length > 3e6) throw new Error('too big'); return JSON.parse(new TextDecoder().decode(out)); }

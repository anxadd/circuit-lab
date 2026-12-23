// Saved circuits live in this browser. Everything is wrapped because storage
// can be full, blocked or cleared by the phone.
const NOW = 'circuit-lab.now', ALL = 'circuit-lab.saved';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const autosave = (doc) => write(NOW, doc);
export const lastDoc = () => read(NOW, null);
export const savedList = () => Object.values(read(ALL, {})).sort((a, b) => b.when - a.when);
export const save = (doc) => write(ALL, { ...read(ALL, {}), [doc.name]: { name: doc.name, when: Date.now(), doc } });
export const hasSaved = (name) => Object.hasOwn(read(ALL, {}), name);
export const forget = (name) => { const a = read(ALL, {}); delete a[name]; return write(ALL, a); };

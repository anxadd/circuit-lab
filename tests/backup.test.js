// Backups: nothing lost, nothing overwritten, and damaged entries skipped.
import { test, ok } from './kit.js';
import { makeBackup, restoreBackup, isBackup } from '../output/backup.js';
import { PARTS } from '../bench/parts/index.js';
import { EXAMPLES } from '../bench/examples.js';
import { EXAMPLES as DRAWINGS } from '../editor/examples.js';
import { LIBRARY } from '../parts/index.js';
import { readDoc } from '../editor/document.js';
import * as M from '../bench/model.js';
const G = 'Backup', store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; }, read = { bench: (d) => M.readBench(d, PARTS), drawing: (d) => readDoc(d, LIBRARY) }, all = (s, k) => JSON.parse(s.getItem(k) || '{}');
const filled = () => { const s = store(), b = {}, d = {}; for (const e of EXAMPLES) { const doc = read.bench(e.build()); b[doc.name] = { name: doc.name, when: 5, doc }; } for (const e of DRAWINGS) { const doc = e.build(); d[doc.name] = { name: doc.name, when: 6, doc }; } s.setItem('circuit-lab.bench.saved', JSON.stringify(b)); s.setItem('circuit-lab.saved', JSON.stringify(d)); return s; };
test(G, 'Every bench and drawing comes back exactly, on an empty browser', () => { const s = filled(), file = JSON.parse(JSON.stringify(makeBackup(s))), t = store(); ok(isBackup(file)); const r = restoreBackup(file, read, t); ok(r.added === EXAMPLES.length + DRAWINGS.length && !r.bad, JSON.stringify(r)); for (const k of ['circuit-lab.bench.saved', 'circuit-lab.saved']) ok(JSON.stringify(all(s, k)) === JSON.stringify(all(t, k)), k); const again = restoreBackup(file, read, t); ok(again.added === 0 && !again.bad, JSON.stringify(again)); });
test(G, 'Work that isn’t saved yet is included; same names are kept apart; damage is skipped', () => {
  const s = store(), a = read.bench({ ...EXAMPLES[0].build(), name: 'Mine' }); s.setItem('circuit-lab.bench.now', JSON.stringify(a)); const file = makeBackup(s); ok(file.benches.length === 1 && file.benches[0].name === 'Mine');
  const t = store(), other = read.bench({ ...EXAMPLES[1].build(), name: 'Mine' }); t.setItem('circuit-lab.bench.saved', JSON.stringify({ Mine: { name: 'Mine', when: 1, doc: other } })); file.benches.push({ name: 'x', doc: { kind: 'bench' } }, null, { name: '__proto__', doc: { ...a, name: 'p', real: 3 } }); const r = restoreBackup(file, { ...read, bench: (d) => { if (!d) throw new Error('none'); return read.bench(d); } }, t), b = all(t, 'circuit-lab.bench.saved'); ok(JSON.stringify(b.Mine.doc) === JSON.stringify(other), 'overwrote'); ok(b['Mine (2)'] && r.added === 2 && r.bad === 2, JSON.stringify(r));
});
test(G, 'Opening a file in the wrong place says where it belongs', () => { const why = (f) => { try { f(); } catch (e) { return e.message; } return ''; }; ok(/blueprint editor/.test(why(() => read.bench(DRAWINGS[0].build())))); ok(/3D bench/.test(why(() => read.drawing(EXAMPLES[0].build())))); ok(/backup/.test(why(() => read.drawing({ kind: 'circuit-lab-backup' })))); });

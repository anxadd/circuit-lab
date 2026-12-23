// Lists the app's files in sw.js with a version made from their contents.
// `node tools/stamp.js --check` only reports whether that is up to date.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), files = [];
const walk = (d) => { for (const f of readdirSync(new URL(d || '.', root)).sort()) { const p = d + f; if (/^(\.|node_modules|tools|sw\.js|package\.json|README|LICENSE)/.test(p) || /LICENSE|run\.js$/.test(f)) continue; if (statSync(new URL(p, root)).isDirectory()) walk(p + '/'); else files.push(p); } };
walk('');
const h = createHash('sha256');
for (const f of files) h.update(f).update(readFileSync(new URL(f, root)));
const block = `// stamp:start\nconst VERSION = '${h.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(['./', 'tests/', ...files], null, 1)};\n// stamp:end`;
const at = new URL('sw.js', root), old = readFileSync(at, 'utf8'), now = old.replace(/\/\/ stamp:start[\s\S]*\/\/ stamp:end/, () => block);
if (process.argv.includes('--check')) { if (old !== now) { console.log('sw.js is out of date. Run: node tools/stamp.js'); process.exit(1); } console.log('sw.js is up to date.'); } else { writeFileSync(at, now); console.log(`Stamped ${files.length} files.`); }

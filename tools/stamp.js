// Lists the app's files in sw.js with a version made from their contents.
// `node tools/stamp.js --check` only reports whether that is up to date.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), files = [];
const walk = (d) => { for (const f of readdirSync(new URL(d || '.', root)).sort()) { const p = d + f; if (/^(\.|node_modules|tools|sw\.js|package\.json|README|LICENSE)/.test(p) || /LICENSE|run\.js$/.test(f)) continue; if (statSync(new URL(p, root)).isDirectory()) walk(p + '/'); else files.push(p); } };
walk('');
// Tell the browser about every file the bench needs at once, so a slow connection
// doesn't fetch them one layer at a time.
const need = new Set(), follow = (f) => { if (need.has(f)) return; need.add(f); for (const [, p] of readFileSync(new URL(f, root), 'utf8').matchAll(/^(?:import|export)[^'\n]*?from '(\.[^']+)'/gm)) follow(new URL(p, new URL(f, 'http://x/')).pathname.slice(1)); };
follow('bench/app.js');
const page = new URL('index.html', root), html = readFileSync(page, 'utf8'), links = html.replace(/<!-- preload:start -->[\s\S]*<!-- preload:end -->/, () => `<!-- preload:start -->\n${[...need].sort().map((f) => `<link rel="modulepreload" href="${f}">`).join('\n')}\n<!-- preload:end -->`);
if (html !== links) { if (process.argv.includes('--check')) { console.log('index.html is out of date. Run: node tools/stamp.js'); process.exit(1); } writeFileSync(page, links); }
const h = createHash('sha256');
for (const f of files) h.update(f).update(readFileSync(new URL(f, root)));
const block = `// stamp:start\nconst VERSION = '${h.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(['./', 'tests/', ...files], null, 1)};\n// stamp:end`;
const at = new URL('sw.js', root), old = readFileSync(at, 'utf8'), now = old.replace(/\/\/ stamp:start[\s\S]*\/\/ stamp:end/, () => block);
if (process.argv.includes('--check')) { if (old !== now) { console.log('sw.js is out of date. Run: node tools/stamp.js'); process.exit(1); } console.log('sw.js is up to date.'); } else { writeFileSync(at, now); console.log(`Stamped ${files.length} files.`); }

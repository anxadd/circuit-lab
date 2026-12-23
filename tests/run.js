import { readdirSync } from 'node:fs';
import { tests } from './kit.js';
for (const f of readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.test.js'))) await import(`./${f}`);
let bad = 0, group = '';
for (const t of tests) {
  if (t.group !== group) { group = t.group; console.log(`\n${group}`); }
  try { await t.fn(); console.log(`  pass  ${t.name}`); } catch (e) { bad++; console.log(`  FAIL  ${t.name}\n        ${e.message}`); if (!/got|refused|expected/.test(e.message)) console.log(e.stack); }
}
console.log(`\n${tests.length - bad} of ${tests.length} passed`);
process.exit(bad ? 1 : 0);

// Solves every circuit in tests/spice-cases.js with ngspice and saves the
// answers. Needs ngspice installed. The app itself never needs this.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cases } from '../tests/spice-cases.js';

const dir = mkdtempSync(join(tmpdir(), 'spice-')), out = {};
const version = execFileSync('ngspice', ['-v'], { encoding: 'utf8' }).match(/ngspice-\S+/)[0];
for (const c of cases) {
  const names = Object.keys(c.read), tight = c.loose ? '.options reltol=1e-4 abstol=1e-9 vntol=1e-6 method=gear' : c.mode === 'time' ? '.options reltol=1e-5 abstol=1e-11 vntol=1e-7 method=gear' : '.options reltol=1e-7 abstol=1e-15 vntol=1e-10';
  let ctl;
  if (c.mode === 'dc') ctl = `op\n${names.map((n) => `let r_${n} = ${c.read[n][0]}\nprint r_${n}`).join('\n')}`;
  else if (c.mode === 'ac') ctl = `ac lin 1 ${c.f} ${c.f}\n${names.map((n) => `let r_${n} = ${c.read[n][0]}\nprint r_${n}`).join('\n')}`;
  else ctl = `tran ${c.stop / 1000} ${c.stop} 0 ${c.stop / 40000} uic\n${names.flatMap((n) => c.at.map((t, k) => `meas tran r_${n}_${k} find ${c.read[n][0]} at=${t}`)).join('\n')}`;
  const f = join(dir, 'case.cir');
  writeFileSync(f, `* ${c.name.replace(/[^ -~]/g, '?')}\n${c.deck}\n${tight}\n.control\nset numdgt=12\n${ctl}\n.endc\n.end\n`);
  let text; try { text = execFileSync('ngspice', ['-b', f], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { text = `${e.stdout}\n${e.stderr}`; }
  const got = {};
  for (const n of names) {
    const one = (k) => { const m = text.match(new RegExp(`^\\s*r_${k}\\s*=\\s*([-+0-9.eE]+)`, 'mi')); if (!m) throw new Error(`${c.name}: no ${k} from ngspice\n${text}`); return Number(m[1]); };
    got[n] = c.mode === 'time' ? c.at.map((_, k) => one(`${n}_${k}`)) : one(n);
    if (c.mode === 'ac' && /^vp/.test(c.read[n][0])) got[n] = (got[n] * 180) / Math.PI;
  }
  out[c.name] = got;
}
writeFileSync(new URL('../tests/spice-reference.js', import.meta.url), `// Written by tools/spice.js. These are ${version}'s answers, not this app's.\nexport const version = '${version}';\nexport const reference = ${JSON.stringify(out, null, 1)};\n`);
console.log(`Saved ${cases.length} circuits solved by ${version}.`);

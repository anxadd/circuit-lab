// The card on the left that replaces the parts list during a guided lab, and
// that lists what Find my mistake turned up.
import { closeButton } from '../output/closer.js';
import { el } from './panel.js';
import { LABS, labOf, startLab, progress, hintHoles, showStep } from './labs.js';
import { findMistakes } from './mistakes.js';
import * as M from './model.js';
import { newSeed, written } from './real.js';

const show = (v, unit) => (unit === 'A' ? v * 1000 : v).toPrecision(3), wait = (ms) => new Promise((r) => setTimeout(r, ms));
export class Side {
  constructor(node, app) { this.node = node; this.app = app; this.rows = null; this.key = ''; }
  get lab() { return labOf(this.app.doc); }
  open(on) { this.node.hidden = !on; document.body.classList.toggle('side', !!on); if (!on) { this.checking = false; this.key = ''; this.app.stage.tags([]); } }
  wants() { const l = this.lab, now = this.now; return l && now && now.step < l.steps.length && !this.checking ? l.steps[now.step][0].split(' ') : []; }
  // Called after every change to the bench
  update() {
    const lab = this.lab, id = `${this.app.doc.lab || ''}`; if (id !== this.was) { this.was = id; this.rows = null; this.real = this.app.doc.real; this.top = 0; this.key = ''; if (!this.checking) this.open(!!lab); }
    if (this.real !== this.app.doc.real) { this.real = this.app.doc.real; this.rows = null; this.key = ''; }
    if (this.checking) return this.check(); if (!lab || this.busy) return; if (this.node.hidden) this.open(true);
    const now = (this.now = progress(this.app.doc, lab, this.app.parts, this.app.library)); if (now.step < lab.steps.length) this.rows = null; const key = JSON.stringify([id, now.step, now.problems, now.tried, !!this.rows, this.app.doc.wires.length, this.app.doc.real]);
    this.app.stage.tags(now.step < lab.steps.length ? lab.steps[now.step][0].split(' ') : []); if (key === this.key) return; this.key = key;
    if (now.step > (this.top || 0) && !this.fresh) this.app.stage.rings([]); if (now.step !== this.last) { this.last = now.step; setTimeout(() => this.app.refit?.(), 0); } this.top = Math.max(this.top || 0, now.step); this.fresh = false; this.draw(lab, now);
  }
  head(title, sub, close) { return el('header', { className: 'bar' }, el('div', {}, el('h2', { textContent: title }), sub ? el('p', { className: 'sub', textContent: sub }) : null), close); }
  draw(lab, now) {
    const { app } = this, done = now.step === lab.steps.length, out = [this.head(lab.name, done ? 'Built. Everything is where it should be.' : `Step ${now.step + 1} of ${lab.steps.length}`, el('button', { textContent: 'Leave', title: 'Stop following the lab. Your bench stays.', onclick: () => this.leave() }))];
    const list = el('ol'); lab.steps.forEach(([ids, title, text], k) => { const li = el('li', { value: k + 1, className: k < now.step ? 'done' : k === now.step ? 'now' : '' }, el('b', { textContent: title })); if (k === now.step) { li.append(el('p', { textContent: text })); if (now.tried && now.problems.length) li.append(el('ul', { className: 'wrong' }, ...now.problems.slice(0, 3).map((t) => el('li', { textContent: t })))); li.append(el('div', { className: 'acts' }, k ? el('button', { textContent: 'Hint', title: 'Light up the rows this step uses', onclick: () => { const h = hintHoles(app.doc, lab, app.parts, app.library, this.now); if (h.length) app.stage.rings(h.map((p) => M.where(app.doc, p, app.parts))); else app.toast('This step only needs empty rows.'); } }) : el('button', { textContent: 'Hint', onclick: () => app.stage.rings(hintHoles(app.doc, lab, app.parts, app.library, this.now).map((p) => M.where(app.doc, p, app.parts))) }), el('button', { textContent: 'Show me', title: 'Do this step for me', onclick: () => app.commit(showStep(app.doc, lab, app.parts, app.library)) }))); void ids; } list.append(li); }); if (!this.rows) out.push(list);
    if (done && !lab.values) out.push(el('p', { className: 'win', textContent: lab.end }), this.others(lab));
    if (done && lab.values) { if (!this.rows) out.push(el('p', { textContent: `Next, step the supply from ${lab.values[0]} to ${lab.values.at(-1)} V and write down the meters.` }), el('div', { className: 'acts' }, el('button', { className: 'main', textContent: 'Take the readings', onclick: () => this.measure(lab) }), el('button', { textContent: app.doc.real ? 'Use perfect parts' : 'Use real-world parts', onclick: () => app.setReal(app.doc.real ? 0 : newSeed()) })), el('p', { className: 'sub', textContent: app.doc.real ? 'Parts and meters are slightly off, so the readings won’t match theory exactly.' : 'Real-world parts and meters are slightly off, as in the lab.' })); else out.push(this.table(lab, this.rows), ...(this.rows.length === lab.values.length ? [el('p', { className: 'win', textContent: app.doc.real ? 'Close, but not exact. Each meter can be off by up to 1%, and that’s what a real lab gives you too.' : lab.end }), el('div', { className: 'acts' }, el('button', { className: 'main', textContent: 'Make the lab report', onclick: () => app.schematic(lab.report(), app.doc.real ? { supply: lab.values, rows: this.rows } : null) }), el('button', { textContent: 'Read again', onclick: () => this.measure(lab) })), el('ul', { className: 'law' }, ...this.rows.map((r) => el('li', { textContent: lab.law(r) })))] : [])); }
    this.node.replaceChildren(...out); this.node.querySelector('.now')?.scrollIntoView({ block: 'nearest' });
  }
  others(lab) { const n = LABS[LABS.indexOf(lab) + 1]; return n ? el('div', { className: 'acts' }, el('button', { className: 'main', textContent: `Next lab: ${n.name}`, onclick: () => this.app.load(startLab(n)) })) : null; }
  table(lab, rows) { return el('div', { className: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { textContent: 'Vs, V' }), ...lab.cols.map(([h, , w]) => el('th', { textContent: `${h}, ${w === 'i' ? 'mA' : 'V'}` })))), el('tbody', {}, ...rows.map((r, k) => el('tr', {}, el('td', { textContent: lab.values[k] }), ...r.map((v, j) => el('td', { textContent: show(v, lab.cols[j][2] === 'i' ? 'A' : 'V') }))))))); }
  async measure(lab) { // turns the supply up step by step, and reads the real bench
    const { app } = this, start = app.doc; this.busy = true; this.rows = []; app.runner.paused = false; let ok = true;
    for (const v of lab.values) {
      app.preview(M.setParam(start, 'PS1', { v, on: '1', limit: 1 })); await wait(app.still ? 0 : 480); const R = app.runner.results; if (app.runner.error || app.doc.lab !== start.lab || lab.cols.some(([, id]) => !R[id]) || app.doc.items.some((q) => q.broken)) { ok = false; break; }
      this.rows.push(lab.cols.map(([, id, what]) => (app.doc.real ? written(R[id][what], what) : R[id][what]))); this.draw(lab, { step: lab.steps.length, problems: [] });
    }
    this.busy = false; if (app.doc.lab === start.lab) app.preview(start); if (!ok) { this.rows = null; app.toast('The readings stopped because something on the bench changed or burnt out.'); } this.key = ''; this.update();
  }

  leave() { const n = structuredClone(this.app.doc); delete n.lab; this.app.commit(n); }
  toggleCheck() { this.checking = !this.checking; if (this.checking) { this.node.hidden = false; document.body.classList.add('side'); this.key = ''; this.check(); } else { this.key = ''; this.open(!!this.lab); this.was = this.app.doc.lab || ''; this.update(); } return this.checking; }
  check() {
    const { app } = this, list = findMistakes(app.doc, app.parts, app.library, app.runner), key = JSON.stringify(list); if (key === this.key) return; this.key = key; const bad = list.filter((m) => m.bad).length;
    this.node.replaceChildren(this.head(bad ? `${bad} ${bad > 1 ? 'problems' : 'problem'} found` : list.length ? 'Worth a look' : 'Nothing looks wrong', bad ? 'Tap one to see where it is.' : null, closeButton('Find my mistake', () => app.closeCheck())),
      list.length ? el('div', { className: 'finds' }, ...list.map((m) => el('button', { className: m.bad ? 'bad' : '', onclick: () => { const id = m.ids[0]; if (!id) return; app.pick(id); app.stage.focus(id); } }, el('span', { textContent: m.text })))) : el('p', { textContent: 'No loose legs, shorts, backwards parts or misused meters. If it still doesn’t do what you want, the design may be the issue, not the wiring.' }));
  }
}
export const labMenu = (item, load) => LABS.map((l) => item(l.name, l.about, () => load(startLab(l))));

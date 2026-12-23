// Tap it while the simulation runs to flip it.
export default {
  type: 'logic-switch', name: 'Input switch', prefix: 'S', group: 'Inputs and outputs', digital: true, toggles: true, role: 'input', shown: ['out'],
  pins: [{ name: 'out', x: 2, y: 0, dir: 'out' }], box: [-1.6, -0.9, 2, 0.9],
  params: [{ key: 'on', label: 'Starts at', choices: [['0', '0'], ['1', '1']], default: '0' }],
  label: () => '',
  draw(p, live) { const on = live ? live.memory.on : Number(p.on); return `<path d="M24 0H40"/><rect x="-30" y="-15" width="54" height="30" rx="15" style="fill:${on ? 'var(--part-on,#BFE3D1)' : 'var(--part,#FDFEFD)'}"/><circle cx="${on ? 9 : -15}" cy="0" r="10"/>`; },
  marks: (p, live) => { const on = live ? live.memory.on : Number(p.on); return [{ x: on ? 0.45 : -0.75, y: 0.03, t: String(on) }]; },
  start: (p) => ({ on: Number(p.on) }),
  evaluate: (i, m) => ({ out: m.on }),
};

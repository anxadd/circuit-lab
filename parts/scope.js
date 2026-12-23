// Two channels measured against the reference pin. A channel that isn't wired
// is ignored, and an unwired reference means ground.
export default {
  type: 'scope', name: 'Scope', prefix: 'SC', group: 'Meters', meter: 'v',
  pins: [{ name: 'channel 1', x: -2, y: -1, optional: true }, { name: 'channel 2', x: -2, y: 1, optional: true }, { name: 'reference', x: 0, y: 3, optional: true }],
  box: [-2, -2, 2, 3],
  params: [], label: () => '',
  draw: () => '<path d="M-40 -20H-28M-40 20H-28M0 34V60"/><rect x="-28" y="-34" width="62" height="68" rx="5"/><path d="M-10 -24H26V24H-10ZM-10 0H-4C0 -16 4 -16 8 0S16 16 20 0H26" stroke-width="1.4"/>',
  marks: [{ x: -0.95, y: -1, t: '1' }, { x: -0.95, y: 1, t: '2' }],
  probes: [{ name: 'ch 1', unit: 'V', p: 0, q: 2 }, { name: 'ch 2', unit: 'V', p: 1, q: 2 }],

  links: () => [{ a: 0, b: 2, kind: 'open' }, { a: 1, b: 2, kind: 'open' }],
  stamp() {}, stampAC() {},
  currents: () => [0, 0, 0], currentsAC: () => [0, 0, 0],
};

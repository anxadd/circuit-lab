export default {
  type: 'logic-lamp', name: 'Lamp', prefix: 'Y', group: 'Inputs and outputs', digital: true, role: 'output', shown: ['in'],
  pins: [{ name: 'in', x: -2, y: 0, dir: 'in' }], box: [-2, -0.9, 1, 0.9],
  params: [], label: () => '',
  draw: (p, live) => `<path d="M-40 0H-15"/><circle r="15" ${live?.pins.in === 1 ? 'class="lamp-on" ' : ''}style="fill:${live?.pins.in === 1 ? 'var(--lamp,#F2C230)' : live && live.pins.in == null ? 'var(--part-unknown,#D5DBDF)' : 'var(--part,#FDFEFD)'}"/>`,
  marks: (p, live) => (live ? [{ x: 0, y: 0.03, t: live.pins.in == null ? '?' : String(live.pins.in) }] : []),
  evaluate: () => ({}),
};

export default {
  type: 'logic-constant', name: 'Fixed 0 or 1', prefix: 'K', group: 'Inputs and outputs', digital: true,
  pins: [{ name: 'out', x: 1, y: 0, dir: 'out' }], box: [-0.7, -0.7, 1, 0.7],
  params: [{ key: 'value', label: 'Value', choices: [['1', '1'], ['0', '0']], default: '1' }],
  label: () => '', draw: () => '<path d="M12 0H20"/><rect x="-12" y="-12" width="24" height="24" rx="2"/>',
  marks: (p) => [{ x: 0, y: 0.03, t: String(p.value) }],
  evaluate: (i, m, p) => ({ out: Number(p.value) }),
};

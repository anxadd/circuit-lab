export default {
  type: 'ground', name: 'Ground', prefix: 'GND', group: 'Sources', isGround: true,
  pins: [{ name: 'ground', x: 0, y: 0 }], box: [-0.8, 0, 0.8, 1.2],
  params: [], label: () => '',
  draw: () => '<path d="M0 0V10M-13 10H13M-8 15.5H8M-3 21H3"/>',
};

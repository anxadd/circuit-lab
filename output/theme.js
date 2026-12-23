// Colours for graphs. PAPER is used for every exported image, whatever the
// screen looks like. SCOPE is the screen in the blueprint look.
export const PAPER = { bg: '#FFFFFF', ink: '#16264C', soft: '#52607F', grid: '#E3EDE7', axis: '#A9BDB2', veil: 'rgba(255,255,255,.88)', ring: '#FFFFFF', high: '#0E8A5F', wash: 'rgba(14,138,95,.13)', unknown: '#D5DBDF', glow: 0, trace: (c) => c };

const CHANNEL = { '#1D4FA8': '#BE8A00', '#C4401C': '#149FC0', '#0E8A5F': '#E3559A', '#8A3FA0': '#5C8DF0', '#B07A00': '#D9702E', '#0C86A8': '#1FA37A' };
export const SCOPE = { bg: '#06122E', ink: '#DCE9FF', soft: '#8FAEDD', grid: '#132A57', axis: '#33548F', veil: 'rgba(6,18,46,.85)', ring: '#06122E', high: '#3FD79B', wash: 'rgba(63,215,155,.16)', unknown: '#27406F', glow: 9, trace: (c) => CHANNEL[c] || c };

let now = PAPER;
export const screen = () => now;
export const setScreen = (blueprint) => { now = blueprint ? SCOPE : PAPER; };

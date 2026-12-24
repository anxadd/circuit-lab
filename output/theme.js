// Colours for graphs. PAPER is used for every exported image, whatever the
// screen looks like. SCOPE is the screen in the blueprint look.
export const PAPER = { bg: '#FFFFFF', ink: '#16264C', soft: '#52607F', grid: '#E3EDE7', axis: '#A9BDB2', veil: 'rgba(255,255,255,.88)', ring: '#FFFFFF', high: '#0E8A5F', wash: 'rgba(14,138,95,.13)', unknown: '#D5DBDF', glow: 0, trace: (c) => c };

const CHANNEL = { '#1D4FA8': '#BE8A00', '#C4401C': '#149FC0', '#0E8A5F': '#E3559A', '#8A3FA0': '#5C8DF0', '#B07A00': '#D9702E', '#0C86A8': '#1FA37A' };
export const SCOPE = { bg: '#151514', ink: '#ECE9E0', soft: '#ABA79E', grid: '#23231F', axis: '#4A4843', veil: 'rgba(21,21,20,.85)', ring: '#151514', high: '#6BE39B', wash: 'rgba(107,227,155,.14)', unknown: '#3B3A36', glow: 7, trace: (c) => CHANNEL[c] || c };

let now = PAPER;
export const screen = () => now;
export const setScreen = (blueprint) => { now = blueprint ? SCOPE : PAPER; };

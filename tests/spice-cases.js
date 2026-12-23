// Circuits solved both here and by ngspice. `node tools/spice.js` runs ngspice
// and saves its answers in spice-reference.js; the tests then compare.
//   net    our netlist        deck   the same circuit for SPICE
//   mode   'dc', 'ac' (one frequency), or 'time' (values at the times in `at`)
//   read   { name: [SPICE expression, how to read it from our result] }
const sine = (amp, freq, offset = 0) => ({ wave: 'sine', amp, freq, phase: 0, offset });
const D4148 = '.model D4148 D(IS=4.352n N=1.906 RS=0.6458 BV=110 IBV=0.1m)', D4007 = '.model D4007 D(IS=14.3733n N=1.80829 RS=0.0414712 BV=1000 IBV=5u)';
const node = (n) => (r) => r.nodes[n], amps = (id, pin = 0) => (r) => r.parts[id].pinI[pin];
const QN = '.model QN NPN(IS=1e-14 BF=100 BR=1)', QE = '.model QE NPN(IS=1e-14 BF=200 BR=2 VAF=80)', QP = '.model QP PNP(IS=1e-14 BF=100 BR=1)';

export const cases = [];
const add = (stage, name, c) => cases.push({ stage, name, tol: 1e-4, ...c });

// ---- Stage 2 ----
for (const v of [0.4, 0.7, 1, 5, 20]) add(2, `1N4148 with 1 kΩ from ${v} V`, { mode: 'dc', net: [`V1 a 0 ${v}`, 'R1 a b 1000', 'DI1 b 0'], deck: `V1 a 0 ${v}\nR1 a b 1k\nD1 b 0 D4148\n${D4148}`, read: { vd: ['v(b)', node('b')], i: ['-i(v1)', amps('R1')] } });
add(2, '1N4007 at about 1 A', { mode: 'dc', net: ['V1 a 0 12', 'R1 a b 11', ['DI1 b 0', { model: '1N4007' }]], deck: `V1 a 0 12\nR1 a b 11\nD1 b 0 D4007\n${D4007}`, read: { vd: ['v(b)', node('b')] } });
add(2, '1N4148 leaking in reverse at −50 V', { mode: 'dc', tol: 1e-3, net: ['V1 a 0 -50', 'R1 a b 1e6', 'DI1 b 0'], deck: `V1 a 0 -50\nR1 a b 1meg\nD1 b 0 D4148\n${D4148}`, read: { drop: ['v(a,b)', (r) => r.parts.R1.v] } });
add(2, '1N4148 breaking down at −150 V', { mode: 'dc', net: ['V1 a 0 -150', 'R1 a b 10000', 'DI1 b 0'], deck: `V1 a 0 -150\nR1 a b 10k\nD1 b 0 D4148\n${D4148}`, read: { vd: ['v(b)', node('b')] } });
add(2, 'Bridge rectifier at one instant, 10 V in', { mode: 'dc', net: ['V1 a b 10', 'DI1 a p', 'DI2 b p', 'DI3 0 a', 'DI4 0 b', 'R1 p 0 1000'], deck: `V1 a b 10\nD1 a p D4148\nD2 b p D4148\nD3 0 a D4148\nD4 0 b D4148\nR1 p 0 1k\n${D4148}`, read: { out: ['v(p)', node('p')], a: ['v(a)', node('a')] } });
for (const [v, rl] of [[12, 1000], [9, 2200], [6, 330]]) add(2, `5.1 V Zener regulator, ${v} V in, ${rl} Ω load`, { mode: 'dc', net: [`V1 a 0 ${v}`, 'R1 a b 330', 'DZ1 0 b 5.1', `R2 b 0 ${rl}`], deck: `V1 a 0 ${v}\nR1 a b 330\nD1 0 b DZ\nR2 b 0 ${rl}\n.model DZ D(IS=1e-14 BV=5.1 IBV=5m NBV=2)`, read: { out: ['v(b)', node('b')] } });
add(2, 'NPN with voltage-divider bias', { mode: 'dc', net: ['V1 c 0 12', 'R1 c b 47000', 'R2 b 0 10000', 'R3 c k 2200', 'R4 e 0 470', 'QN1 b k e 100'], deck: `V1 c 0 12\nR1 c b 47k\nR2 b 0 10k\nR3 c k 2.2k\nR4 e 0 470\nQ1 k b e QN\n${QN}`, read: { vb: ['v(b)', node('b')], vc: ['v(k)', node('k')], ve: ['v(e)', node('e')], ib: ['@q1[ib]', amps('QN1', 0)], ic: ['@q1[ic]', amps('QN1', 1)] } });
add(2, 'NPN switched hard on (saturated)', { mode: 'dc', net: ['V1 c 0 5', 'R1 c b 4700', 'R2 c k 470', 'QN1 b k 0 100'], deck: `V1 c 0 5\nR1 c b 4.7k\nR2 c k 470\nQ1 k b 0 QN\n${QN}`, read: { vb: ['v(b)', node('b')], vce: ['v(k)', node('k')] } });
add(2, 'NPN with the Early effect', { mode: 'dc', net: ['V1 c 0 15', 'I1 b 0 2e-5', 'R2 c k 1000', ['QN1 b k 0 200', { br: 2, va: 80 }]], deck: `V1 c 0 15\nI1 0 b 20u\nR2 c k 1k\nQ1 k b 0 QE\n${QE}`, read: { vb: ['v(b)', node('b')], vce: ['v(k)', node('k')] } });
add(2, 'PNP high-side switch', { mode: 'dc', net: ['V1 c 0 9', 'R1 b 0 10000', 'R2 k 0 1000', 'QP1 b k c 100'], deck: `V1 c 0 9\nR1 b 0 10k\nR2 k 0 1k\nQ1 k b c QP\n${QP}`, read: { vb: ['v(b)', node('b')], out: ['v(k)', node('k')] } });
add(2, 'Darlington pair', { mode: 'dc', net: ['V1 c 0 12', 'R1 c b 1e6', 'R2 e 0 100', 'QN1 b c m 100', 'QN2 m c e 100'], deck: `V1 c 0 12\nR1 c b 1meg\nR2 e 0 100\nQ1 c b m QN\nQ2 c m e QN\n${QN}`, read: { out: ['v(e)', node('e')], mid: ['v(m)', node('m')] } });
add(2, 'Current mirror', { mode: 'dc', net: ['V1 c 0 10', 'R1 c r 9300', 'R2 c o 2000', 'QN1 r r 0 100', 'QN2 r o 0 100'], deck: `V1 c 0 10\nR1 c r 9.3k\nR2 c o 2k\nQ1 r r 0 QN\nQ2 o r 0 QN\n${QN}`, read: { ref: ['v(r)', node('r')], out: ['v(o)', node('o')] } });
add(2, 'Common-emitter amplifier gain at 1 kHz', { mode: 'ac', f: 1000, net: ['V1 c 0 12', 'R1 c b 47000', 'R2 b 0 10000', 'R3 c k 2200', 'R4 e 0 470', 'QN1 b k e 100', ['VS1 s 0', sine(1, 1000)], 'C1 s b 1e-5', 'C2 e 0 1e-4'], deck: `V1 c 0 12\nR1 c b 47k\nR2 b 0 10k\nR3 c k 2.2k\nR4 e 0 470\nQ1 k b e QN\nVS s 0 AC 1\nC1 s b 10u\nC2 e 0 100u\n${QN}`, read: { gain: ['vm(k)', 'k'], phase: ['vp(k)', 'k'] } });
add(2, 'Transformer 10:1 with a 100 Ω load, 50 Hz', { mode: 'ac', f: 50, net: [['VS1 a 0', sine(311, 50)], 'TR1 a 0 s 0 10', 'R1 s 0 100'], deck: 'VS a 0 AC 311\nRP a p 1\nL1 p 0 10\nL2 q 0 0.1\nRS q s 0.1\nK1 L1 L2 0.999\nR1 s 0 100', read: { out: ['vm(s)', 's'], phase: ['vp(s)', 's'] } });
const T = [0.003, 0.006, 0.0125, 0.0181, 0.0333, 0.0391];
add(2, 'Half-wave rectifier with a 47 µF smoothing capacitor', { mode: 'time', stop: 0.04, at: T, tol: 1e-3, net: [['VS1 a 0', sine(12, 50)], ['DI1 a b', { model: '1N4007' }], 'C1 b 0 4.7e-5', 'R1 b 0 1000'], deck: `VS a 0 SIN(0 12 50)\nD1 a b D4007\nC1 b 0 47u IC=0\nR1 b 0 1k\n${D4007}`, read: { out: ['v(b)', node('b')] } });
add(2, 'Centre-tap full-wave rectifier', { mode: 'time', stop: 0.04, at: T, tol: 2e-3, net: [['VS1 a 0', sine(100, 50)], 'TC1 a 0 x 0 y 5', ['DI1 x o', { model: '1N4007' }], ['DI2 y o', { model: '1N4007' }], 'R1 o 0 1000'], deck: `VS a 0 SIN(0 100 50)\nRP a p 1\nL1 p 0 10\nRX x1 x 0.05\nL2 x1 0 0.1\nRY y1 y 0.05\nL3 0 y1 0.1\nK1 L1 L2 0.999\nK2 L1 L3 0.999\nK3 L2 L3 0.999\nD1 x o D4007\nD2 y o D4007\nR1 o 0 1k\n${D4007}`, read: { out: ['v(o)', node('o')] } });
add(2, 'Transistor switching an RL load with a flyback diode', { mode: 'time', stop: 0.004, at: [0.0004, 0.00095, 0.0012, 0.0019, 0.0024], tol: 2e-3, net: [['VS1 g 0', { wave: 'pulse', low: 0, high: 5, delay: 0, width: 0.001 }], 'R1 g b 470', 'QN1 b k 0 100', 'V1 c 0 12', 'R2 c m 120', 'L1 m k 0.05', ['DI1 k c', { model: '1N4007' }]], deck: `VS g 0 PULSE(0 5 0 100n 100n 1m 1)\nR1 g b 470\nQ1 k b 0 QN\nV1 c 0 12\nR2 c m 120\nL1 m k 50m IC=0\nD1 k c D4007\nC9 k 0 10p\n${QN}\n${D4007}`, read: { iL: ['i(l1)', amps('L1')] } });

// Written by tools/spice.js. These are ngspice-42's answers, not this app's.
export const version = 'ngspice-42';
export const reference = {
 "1N4148 with 1 kΩ from 0.4 V": {
  "vd": 0.3884947440099,
  "i": 0.00001150525599008
 },
 "1N4148 with 1 kΩ from 0.7 V": {
  "vd": 0.523261162495,
  "i": 0.000176738837505
 },
 "1N4148 with 1 kΩ from 1 V": {
  "vd": 0.5675388682086,
  "i": 0.0004324611317914
 },
 "1N4148 with 1 kΩ from 5 V": {
  "vd": 0.6834686251945,
  "i": 0.004316531374805
 },
 "1N4148 with 1 kΩ from 20 V": {
  "vd": 0.7667630557656,
  "i": 0.01923323694423
 },
 "1N4007 at about 1 A": {
  "vd": 0.8869661379512
 },
 "1N4148 leaking in reverse at −50 V": {
  "drop": -0.00440199590724
 },
 "1N4148 breaking down at −150 V": {
  "vd": -110.194225046
 },
 "Bridge rectifier at one instant, 10 V in": {
  "out": 8.560076611884,
  "a": 9.280038305942
 },
 "5.1 V Zener regulator, 12 V in, 1000 Ω load": {
  "out": 5.15876777432
 },
 "5.1 V Zener regulator, 9 V in, 2200 Ω load": {
  "out": 5.132581018019
 },
 "5.1 V Zener regulator, 6 V in, 330 Ω load": {
  "out": 2.999999999503
 },
 "NPN with voltage-divider bias": {
  "vb": 1.89424635188,
  "vc": 6.369891165493,
  "ve": 1.21482393323,
  "ib": 0.00002559139987862,
  "ic": 0.00255914037298
 },
 "NPN switched hard on (saturated)": {
  "vb": 0.719536756052,
  "vce": 0.07051405997314
 },
 "NPN with the Early effect": {
  "vb": 0.6909742960623,
  "vce": 10.50909204179
 },
 "PNP high-side switch": {
  "vb": 8.284360255213,
  "out": 8.931147282298
 },
 "Darlington pair": {
  "out": 5.35462380389,
  "mid": 6.112440815176
 },
 "Current mirror": {
  "ref": 0.6547312971908,
  "out": 8.029671326262
 },
 "Common-emitter amplifier gain at 1 kHz": {
  "gain": 214.3039505489,
  "phase": -169.9802555901721
 },
 "Transformer 10:1 with a 100 Ω load, 50 Hz": {
  "out": 31.0347602801,
  "phase": -0.01770647144840291
 },
 "Half-wave rectifier with a 47 µF smoothing capacitor": {
  "out": [
   8.96045,
   11.19298,
   9.747282,
   8.652423,
   9.582775,
   8.470273
  ]
 },
 "Centre-tap full-wave rectifier": {
  "out": [
   7.464124,
   8.872579,
   6.459564,
   5.018804,
   7.983803,
   2.22861
  ]
 },
 "Transistor switching an RL load with a flyback diode": {
  "iL": [
   0.06146338,
   0.08931181,
   0.05370791,
   0.005628293,
   -5.910665e-8
  ]
 },
 "NMOS in saturation": {
  "vds": 5.480984337735,
  "id": 0.01387024608992
 },
 "NMOS fully on (triode)": {
  "vds": 0.1490851988996,
  "id": 0.118509148011
 },
 "NMOS body diode with the supply reversed": {
  "vds": -0.752085810324,
  "id": -0.0424791418968
 },
 "NMOS conducting backwards with the gate on": {
  "vds": -0.413338133029,
  "id": -0.258666186697
 },
 "NMOS switched off leaks almost nothing": {
  "vds": 11.99998799001
 },
 "PMOS high-side switch": {
  "out": 11.69790084247
 },
 "CMOS inverter near its switching point": {
  "out": 7.525017460343,
  "i": 0.483785396849
 },
 "Common-source amplifier gain": {
  "gain": 7.685221405276,
  "phase": -179.63248547444766
 },
 "Inverting amplifier, gain −10": {
  "out": -4.99945006049,
  "virtual": 0.00004999450060493
 },
 "Inverting amplifier driven past its limit": {
  "out": -13,
  "virtual": 0.6363636363636
 },
 "Difference amplifier": {
  "out": 2.34986605763
 },
 "Gain of 101 at 20 kHz, past the op-amp’s bandwidth": {
  "gain": 0.04480082945605,
  "phase": -63.6393074098095
 },
 "Sallen-Key low pass at its cutoff": {
  "gain": 0.4999912108368,
  "phase": -90.1367657364578
 },
 "Integrator fed with a sine": {
  "out": [
   -1.091692,
   -3.104106,
   -0.6755864,
   -1.625364,
   -0.01353218
  ]
 },
 "DC motor running freely on 12 V": {
  "speed": 238.0952380952,
  "i": 0.04761904761905
 },
 "DC motor starting up on 12 V": {
  "speed": [
   5.490551,
   42.62199,
   107.4444,
   171.59,
   229.3238
  ],
  "i": [
   3.753987,
   5.134329,
   3.549849,
   1.830651,
   0.2827848
  ]
 },
 "Motor on a 1 kHz MOSFET drive with a flyback diode": {
  "speed": [
   17.975,
   34.0345,
   51.56546
  ]
 }
};

# Circuit Lab

A circuit simulator that runs in the browser, on a laptop or a phone, with or without internet. No build step. The only library is three.js, for the 3D view, and it is included in `vendor/`.

**The bench** (`index.html`) is a 3D breadboard with a power supply, multimeter, oscilloscope and signal generator. It runs live while you wire. Holes are joined underneath as on a real board, and parts burn out when they carry too much.

Guided labs (`bench/labs.js`) check your wiring step by step, take the readings and fill in the report. They check connections, not positions, so any layout works. Find my mistake (`bench/mistakes.js`) looks over any bench for loose legs, shorts, backwards parts and misused meters.

Real-world parts (`bench/real.js`, off by default) makes every resistor, capacitor and supply a little off its label and every meter read a little off. The bench shows a label while it's on, and a lab report made from those readings says they were simulated.

The bench stands in a room (`bench/room.js`) you can go all the way round. The gauges built into it read the selected part or wire, or the supply when nothing is selected. They show true RMS. Tap a needle to put its value on the rolling digits.

The oscilloscope has cursors, measurements, single capture, FFT, XY and maths.

**The blueprint** (`blueprint.html`) is a drawing editor for schematics, graphs and lab reports. It has two kinds of sheet:

- **Circuits**: passive parts, transformers, sources, meters, diodes, Zeners, LEDs, transistors, MOSFETs, op-amps, JFETs, SCR, TRIAC, DIAC and UJT, sensors and transducers, DC, induction, synchronous, single-phase and stepper motors, and real chips: 74HC and 74LS logic, 555, ADC, DAC, comparators, regulators, motor drivers and a relay. Modes are DC, Time, Phasor, Sweep (frequency) and Vary (any setting, for curves).
- **Logic**: gates, flip-flops, counter, multiplexer, 7-segment decoder and display. It runs live with a timing diagram, and makes truth tables.

Both export CSV and PNG. Circuits also export a lab report as a Word file: experiment number and name, circuit diagram with caption, resistor values, and a table of meter readings for the supply voltages you type. The readings can be worked out, taken from the bench, or typed in from your own lab, with calculated values and percentage error if you want them.

After a DC or Time run, dots move along the wires to show the solved currents, and wire colour shows voltage. There are two looks, dark and paper. Exports are always white.

If a circuit has no single answer, the app says why instead of showing a number.

## If something goes wrong later

- **Old version, or it won't open:** go to `update.html` on the site. It downloads everything again and keeps your saved work.
- **"Part of the app didn't download":** an ad blocker is probably stopping a file. Turn it off for this site.
- **Moving to another phone or laptop:** Open, Back up all my work. On the other device, Open, Open a file, and pick that backup. It adds to what's there and never overwrites.
- **A change broke it:** on GitHub, find the last commit with a green tick, and undo the ones after it with `git revert <commit>`. The site updates itself about a minute after a push.
- **Asking someone, or an AI, to fix it:** give them this repository, this file, and what you clicked. `npm test` tells them if they broke anything.

Work is saved in the browser, not on GitHub, so clearing the browser's data deletes it. Make a backup now and then.

## Run it on your own computer

    python3 -m http.server

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block JavaScript modules on `file://`.

## Tests

    npm test

Chips are checked against their truth tables, and drawings made from the bench against 200 random circuits. They also run in the browser at `/tests/`. Damaged files and links are fuzzed too. GitHub runs all of it on every push, and also checks that the app was stamped. Expected values come from formulas, hand working, published tables, and ngspice. The ngspice answers are saved in `tests/spice-reference.js`; with ngspice installed, `node tools/spice.js` recreates them.

## After any change

    npm run stamp

This updates the version in `sw.js`. Without it, devices that already have the app keep the old copy.

## Where things are

| Folder | Job |
| --- | --- |
| `engine/` | Solves circuits. Knows nothing about specific parts. |
| `logic/` | Runs logic circuits. Separate from `engine/`. |
| `parts/` | One file per part. Logic parts are in `parts/logic/`. |
| `bench/` | The 3D bench. `model.js` is what's plugged in where, `runner.js` keeps it running, `stage.js` draws it, and `parts/` has one file per physical part. |
| `editor/` | Drawing, wiring, undo, saving. |
| `output/` | Graphs, tables, exports. |
| `tests/` | Known-answer tests. |

## Adding a part

Before naming a new file, remember that ad blockers block by file name. `rtd.js` is on EasyPrivacy, and one blocked file stops the whole app.

Copy the closest file in `parts/`, change it, and add it to the list in `parts/index.js`. A part file describes:

- `pins`, `box`, `draw`: how it looks, in grid units (one unit is 20 px)
- `params`: its settings
- `links(params, mode)`: how its pins are connected, for the wiring checks
- `stamp(s, params)`: its equations for DC and time
- `stampAC(s, params)`: its equations for AC
- `currents`, `currentsAC`: the current into each pin, used to double-check KCL
- `branches`, `states`: extra unknown currents, and values carried through time
- `traces`, `main`, `facts`: which readings to offer when a part has more than two pins
- `active: true`: the part can amplify, so DC answers get a stability check
- `outOfRange`: a reason to refuse, for parts used outside their ratings
- `nonlinear: true`: set for diodes and transistors, so the solver repeats until it settles

A logic part is simpler: `pins` with a direction, and `evaluate(inputs, memory, params)`.

A bench part goes in `bench/parts/`. It has `pins` (or `bendy` legs), `circuit()` saying which engine parts it is made of, `build()` for its 3D model, and `stress()` for what burns it out.

## Not covered

- Bench chips: a floating input reads low, where a real one would pick up noise. All chips share one switching delay, and flip-flops start at 0.
- Phasor and Sweep refuse circuits with chips that switch. DC refuses ones that never settle, such as a 555 timer; Time shows those.
- Machines (`parts/ac-machine.js`, `parts/dc-machine.js`) use the standard two-axis equations. The iron of the AC ones doesn't saturate and has no loss, and heating isn't modelled. A brake load fades out below about one turn a minute instead of holding the shaft still.
- SCR, TRIAC, DIAC and UJT are on or off with a fixed drop. Turn-on delay and false triggering by a fast-rising voltage are left out.
- JFET values, UJT values and leg orders are typical ones. Check the drawing in the datasheet of the part you're holding, not just its pin numbers, because makers differ and some count from the other end.
- ADC0804: its clock is taken as running, and reading takes one conversion time. RAM starts at zero, where a real one starts random.
- Not on the bench: microcontrollers, radio and fibre-optic parts, and high-voltage switchgear.
- Real-world parts covers value tolerance and meter error only. Diodes, transistors, chips, contact resistance and temperature drift stay ideal, and the tolerances are typical ones, not measured.
- The Word report has been opened in LibreOffice and checked strictly against the file format, not in Word itself.
- The relay's coil has no inductance, so it makes no spike when switched off.
- Burn-out limits are typical datasheet ratings and the time taken is a guess. Damaged parts always fail open.
- 3D speed has not been measured on a real phone or graphics card.
- Semiconductors have no capacitance or switching delay, stay at 27 °C and never fail.
- Op-amps have no slew rate, offset or output resistance. Transformer cores never saturate.
- Logic gates all share one delay, and glitches are not drawn.
- Servo motors and microcontrollers are not included. The light-dependent resistor and photodiode are on the bench only, not in the blueprint.
- Testing so far is in Chromium, including simulated phone sizes and touch. The bench has also been opened in Zen, a Firefox-based browser. Real phones and Safari are untested. Sounds were measured, not heard.

The fonts are Chakra Petch and Michroma, under the SIL Open Font License (`assets/chakra-LICENSE.txt`, `assets/michroma-LICENSE.txt`). They are cut down to the characters the app uses, renamed, and given an Ω and µ drawn to match.

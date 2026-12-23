# Circuit Lab

A circuit simulator that runs in the browser, on a laptop or a phone, with or without internet. Plain HTML, CSS and JavaScript: no libraries, no build step.

It has two kinds of sheet:

- **Circuits**: passive parts, transformers, sources, meters, diodes, Zeners, LEDs, transistors, MOSFETs, op-amps, a DC motor and sensors. Modes are DC, Time, Phasor, Sweep (frequency) and Vary (any setting, for curves).
- **Logic**: gates, flip-flops, counter, multiplexer, 7-segment decoder and display. It runs live with a timing diagram, and makes truth tables.

Both export CSV and PNG. Circuits also export a lab report as a Word file: experiment number and name, circuit diagram with caption, resistor values, and a table of meter readings for the supply voltages you type.

After a DC or Time run, dots move along the wires to show the solved currents, and wire colour shows voltage. There are two looks, blueprint and paper. Exports are always white.

If a circuit has no single answer, the app says why instead of showing a number.

## Run it on your own computer

    python3 -m http.server

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block JavaScript modules on `file://`.

## Tests

    npm test

They also run in the browser at `/tests/`. Expected values come from formulas, hand working, published tables, and ngspice. The ngspice answers are saved in `tests/spice-reference.js`; with ngspice installed, `node tools/spice.js` recreates them.

## After any change

    npm run stamp

This updates the version in `sw.js`. Without it, devices that already have the app keep the old copy.

## Where things are

| Folder | Job |
| --- | --- |
| `engine/` | Solves circuits. Knows nothing about specific parts. |
| `logic/` | Runs logic circuits. Separate from `engine/`. |
| `parts/` | One file per part. Logic parts are in `parts/logic/`. |
| `editor/` | Drawing, wiring, undo, saving. |
| `output/` | Graphs, tables, exports. |
| `tests/` | Known-answer tests. |

## Adding a part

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

## Not covered

- Semiconductors have no capacitance or switching delay, stay at 27 °C and never fail.
- Op-amps have no slew rate, offset or output resistance. Transformer cores never saturate.
- Logic gates all share one delay, and glitches are not drawn.
- Light sensors, stepper and servo motors, and microcontrollers are not included.
- Testing so far is in Chromium, including simulated phone sizes and touch. Real phones, Safari and Firefox are untested.

The font is Barlow Semi Condensed, under the SIL Open Font License (`assets/barlow-LICENSE.txt`).

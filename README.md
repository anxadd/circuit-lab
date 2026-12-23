# Circuit Lab

A circuit simulator that runs in the browser, on a laptop or a phone, with or without internet. Plain HTML, CSS and JavaScript: no libraries, no build step.

Stage 1 has resistors, capacitors, inductors, DC and signal sources, ground, voltmeter, ammeter and a two-channel scope. It solves DC, time, phasor and frequency-sweep problems, and exports CSV and PNG.

If a circuit has no single answer, the app says why instead of showing a number.

## Run it on your own computer

    python3 -m http.server

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block JavaScript modules on `file://`.

## Tests

    npm test

They also run in the browser at `/tests/`. Expected values come from formulas or hand working.

## After any change

    npm run stamp

This updates the version in `sw.js`. Without it, devices that already have the app keep the old copy.

## Where things are

| Folder | Job |
| --- | --- |
| `engine/` | Solves circuits. Knows nothing about specific parts. |
| `parts/` | One file per part. |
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
- `nonlinear: true`: set for diodes and transistors, so the solver repeats until it settles

## Not covered yet

- Diodes and transistors. The nonlinear solver is tested only with a stand-in part.
- Real phones, Safari and Firefox. Testing so far is in Chromium, including simulated phone sizes and touch.
- No comparison against another simulator such as SPICE.

The font is Barlow Semi Condensed, under the SIL Open Font License (`assets/barlow-LICENSE.txt`).

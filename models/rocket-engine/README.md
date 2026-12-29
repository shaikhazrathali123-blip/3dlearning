# Rocket engine

A build-it-yourself rocket engine and design lab, for engineering students. The 3D engine is built in code from the solved design, so its shape is the calculated shape.

- **Build**: put the engine together from the bare chamber liner, in 12 stages: 558 pieces of 110 kinds with the default design. Drag a part from the tray, then hold the mouse on each bolt until the gauge reaches its torque. Progress is saved in the browser.
- **Strip down**: take it apart in the reverse order.
- **Whole engine, Cutaway, Gas flow, Fire**: change the design and follow the lessons.

Keys while building: F fits the next part, X is X-ray, C is the automatic camera, M is sound.

| File | What it does |
|---|---|
| `src/chem.js` | Combustion: chemical equilibrium and nozzle expansion (Gibbs energy, the NASA CEA method) |
| `src/thermo.json` | NASA gas data for 12 species |
| `src/physics.js` | Everything else: contour, cooling, gas generator, pumps, injector, stress, sound modes, real engines |
| `src/joints.js` | Sizes of bolts, shaft, bearings, struts and pipes, with the tightening torques |
| `src/build.js` | The 3D parts. Every piece has a home, a direction it goes in from, and a place when taken apart |
| `src/assembly.js` | The order of work: 12 stages and which bolts belong to which joint |
| `src/workshop.js`, `src/sound.js` | Build and Strip down |
| `src/parts.js` | Name, note, fitting hint and live numbers for each part |
| `src/cards.js` | The worked equations for each part (the Engineering tab) |
| `src/easy.js` | Easy explanations of every part and lesson, for ages of about 10 to 15 |
| `src/lessons.js` | The nine lessons, with equations, charts, assumptions and a problem each |
| `src/plume.js` | The exhaust |
| `src/main.js`, `src/charts.js`, `src/mathml.js` | The page, charts and equation drawing |

After changing `build.js` or the default design, remake the home-page copy from the model-library folder:

    node models/rocket-engine/tools/make_holo.mjs

## Checks

`npm test` in the model-library folder compares the chemistry with Cantera (33 cases, within 0.01 %) and NASA CEA (within 0.5 %), and whole engines with published F-1, J-2 and RS-68A figures (within 3.5 %). It also checks that every part is fitted exactly once, and that every pressure joint holds 1.5 times its load. `reference/make_reference.py` made the Cantera numbers and needs Python with `cantera`.

## Limits

One-dimensional gas flow, Bartz heat transfer, simple coolant property fits and fixed efficiencies. The page states the assumptions under each lesson. Bolts are sized for room temperature with an assumed friction factor of 0.15. Pipe routes, brackets and small fittings are drawn to suit, not calculated. It is for learning, not for building an engine.

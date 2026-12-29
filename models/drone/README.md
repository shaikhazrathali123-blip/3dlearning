# Drone

A build-it-yourself quadcopter, design lab and flight simulator, for engineering students. The 3D drone is built in code from the solved design, so its shape is the calculated shape.

- **Build**: put the drone together from the bottom plate, in 12 stages: 532 pieces of 129 kinds with the default design. Drag a part from the tray, then hold the mouse on each screw until the gauge reaches its torque. Progress is saved in the browser.
- **Strip down**: take it apart in the reverse order.
- **Whole drone, Cutaway, Airflow**: change the design and follow the 11 lessons.
- **Fly**: W A S D to move, arrow up and down for height, left and right to turn. Or use the two sticks on the screen.

Keys while building: F fits the next part, X is X-ray, C is the automatic camera, M is sound.

| File | What it does |
|---|---|
| `src/rotor.js` | Propellers: blade elements with momentum theory and tip loss |
| `src/uiuc.json` | Wind-tunnel tests of three propellers (UIUC propeller data site) |
| `src/physics.js` | Everything else: motor, speed controller, battery, mass, hover, forward flight, arms, control margin |
| `src/flight.js` | The flight simulation: a rigid body at 1000 steps a second, with motor lag and control loops |
| `src/joints.js` | Sizes of screws, shaft, blade pins and wires, with the tightening torques |
| `src/build.js` | The 3D parts. Every piece has a home, a direction it goes in from, and a place when taken apart |
| `src/assembly.js` | The order of work, the units built on the bench, and which screws belong to which joint |
| `src/workshop.js`, `src/sound.js` | Build and Strip down |
| `src/parts.js`, `src/cards.js` | Notes, live numbers and worked equations for each part |
| `src/easy.js` | Easy explanations of every part and lesson, for ages of about 10 to 15 |
| `src/lessons.js` | The lessons, with equations, charts, assumptions and a problem each |
| `src/main.js`, `src/charts.js`, `src/mathml.js` | The page, charts and equation drawing |

After changing `build.js` or the default design, remake the home-page copy from the model-library folder:

    node models/drone/tools/make_holo.mjs

## Checks

`npm test` in the model-library folder compares the propeller model with 27 static wind-tunnel tests: 6 % off on average and 14 % at worst, for thrust and power. The aerofoil constants were fitted to these tests. The tests in moving air were not used in the fit. It also checks that the simulated hover uses the calculated power, that each preset takes off, holds its place and lands, and that every part is fitted exactly once.

## Limits

Motor size, motor loss, battery resistance and masses follow simple fits to typical parts, not one product. Drag is an estimate, so top speed and range are the least certain results. Interference between propellers and body is left out. Circuit boards, camera, covers and brackets are drawn to suit, not calculated. It is for learning, not for building or certifying a real drone.

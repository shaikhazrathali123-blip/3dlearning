# Ammonia plant

A build-it-yourself ammonia synthesis loop and design lab, for engineering students. The 3D plant is built in code from the solved design, so its shape is the calculated shape.

- **Build**: put the plant together from the bare concrete base, in 13 stages: 691 pieces of 131 kinds with the default design. Drag a part from the tray, then hold the mouse on each bolt until the gauge reaches its torque. Progress is saved in the browser.
- **Strip down**: take it apart in the reverse order.
- **Whole plant, Cutaway, Gas flow, Run**: change the design and follow the lessons.

Keys while building: F fits the next part, X is X-ray, C is the automatic camera, M is sound.

| File | What it does |
|---|---|
| `src/chem.js` | Equilibrium (Gillespie and Beattie), real-gas factors, reaction rate, heat of reaction, ammonia vapour over the liquid |
| `src/physics.js` | The whole loop: three catalyst beds, recycle and purge, exchangers, compressor, vessel, separator |
| `src/joints.js` | Sizes of bolts, pipes, seals and shafts, with the tightening torques |
| `src/build.js` | The 3D parts. Every piece has a home, a direction it goes in from, and a place when taken apart |
| `src/assembly.js` | The order of work: 13 stages, which bolts belong to which joint, and the units that are lifted in whole |
| `src/workshop.js`, `src/sound.js` | Build and Strip down |
| `src/flow.js` | The moving molecules and the steam |
| `src/parts.js` | Name, note, fitting hint and live numbers for each part |
| `src/cards.js` | The worked equations for each part (the Engineering tab) |
| `src/easy.js` | Easy explanations of every part and lesson, for ages of about 10 to 15 |
| `src/lessons.js` | The ten lessons, with equations, charts, assumptions and a problem each |
| `src/main.js`, `src/charts.js`, `src/mathml.js` | The page, charts and equation drawing |

After changing `build.js` or the default design, remake the home-page copy from the model-library folder:

    node models/ammonia-plant/tools/make_holo.mjs

## Checks

`npm test` in the model-library folder checks:

- the equilibrium constant against published values: within 9 % from 400 to 600 °C, within 14 % at 300 °C
- the temperature rise in a catalyst bed against two published converters (Energies 2023, 16(18), 6680, and Entropy 2022, 24(1), 52), within 8 °C, when the ammonia at the outlet is given
- nitrogen, hydrogen, inert gas and heat balances of the loop, for seven designs
- that every part is fitted exactly once, and that every pressure joint holds 1.5 times its load

## Limits

The reaction rate is the weakest number. Real catalysts differ a lot, and with its default activity the rate equation gave less ammonia than was measured in the published axial-radial converter. So trust the trends and the balances more than the exact catalyst volume. Beds are one-dimensional with no heat loss, exchangers have fixed heat-transfer values, and machines have fixed efficiencies. The front end that makes the hydrogen is not modelled, and the refrigeration unit is only a power figure. Bolts are sized for room temperature with an assumed friction factor of 0.15. Pipe routes, brackets and small fittings are drawn to suit, not calculated. It is for learning, not for building a plant.

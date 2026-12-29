# Engine Lab

Rebuild a four-cylinder engine in the browser with a mouse: 345 parts, 12 stages, from bare block to first start.

    npm run dev      # from the model-library folder

- **Rebuild**: drag the highlighted card onto the glowing outline. Hold the mouse on a bolt to tighten it. F fits the rest of a set.
- **Strip down**: click the glowing part to take it off. **Inspect**: click any part, or pull the engine apart with Explode.
- **Run**: start it, set speed and throttle, open **Analysis** for live graphs, equations, design sliders and force arrows. With the engine stopped, drag along a graph to turn the crank.
- Keys: F fit, X X-ray, C auto camera, M sound, Esc drop.

## Code
| File | Job |
|---|---|
| `blender/make_engine.py`, `make_room.py` | Model every part and the workshop. Run with `blender -b -P <file>` |
| `src/parts.js` | Build order, descriptions, torques |
| `src/motion.js` | How each part moves with the crank |
| `src/physics.js` | Engineering model (SI): motion, combustion, forces, balance, power |
| `src/engineering.js` | Equation cards for each part |
| `src/easy.js` | Easy explanations of every part and topic, for ages of about 10 to 15 |
| `src/analysis.js` | Graphs, design sliders, force arrows |
| `src/engine.js`, `world.js`, `main.js` | Assembly, workshop, app |

## Limits of the model
A teaching model. The breathing curve, burn rate, friction (Chen-Flynn), wall heat loss (Hohenberg), masses and several part values are assumed typical figures. It does not predict knock. Torque values are typical, not for a particular engine. Some bolts are drawn slimmer than the thread size used in their calculation.

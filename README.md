# Model Library

One website for many interactive 3D models. Every folder in `models/` is one model, and the site finds it by itself.

    npm install
    npm run dev      # http://localhost:3000
    npm test

## How it is organised

Library, topic, shelf, model, lesson. For example: Chemistry, Chemical plants, Ammonia plant, Equilibrium.

`library.json` is the plan. It lists every topic (called `subject` in the files) with its colour and its shelves. The home page is a round 3D library built from it: each topic is a bay with an archway and shelves. Topics with models come first, then the planned ones, shown with empty shelves.

## Add a topic

    npm run new-topic -- "Maths" "Numbers, shapes and patterns" "Shapes" "Graphs"    # name, one line, then its shelves
    npm run new-topic -- "Space" "Telescopes"                                        # another shelf for an old topic

That is all: the library gets a new bay, with a colour of its own. Add as many as you like, because only the five nearest bays are ever drawn. To rename, reorder or recolour, edit `library.json`. If you rename one, change it in its models too: `npm test` tells you which.

## Study plans

A study plan leads to one goal, such as building a racing car, level by level and across topics. It lives in two places:

- `study/steps/<topic>.json` holds the things to learn. Each step is written once, sits on a shelf of its topic, and lists the steps it `needs` first. `see` links it to 3D models and lessons, like `"engine/Forces"`.
- `study/plans/<plan>.json` puts steps into levels for one goal. Beside each step stands why this goal needs it, and each level ends with something to build.

Because steps are shared, a student who has learned Vectors for the car has also learned it for every other plan. Progress is kept on the student's own device.

    npm run new-plan                                                          # shows all plans and steps
    npm run new-plan -- "Build a robot arm" control gears motor-drive cad     # a plan that ends with these steps

The second line finds everything those steps need and puts it into levels. Then fill in the words. To add a step, copy one in its topic's file and change it. When a new 3D lesson is ready, add it to `see`. `npm test` tells you if a step comes too early, a link is wrong or some text is missing.

## Add a model

    npm run new-model                                          # shows all topics and shelves
    npm run new-model -- f1-car "F1 car" "Mechanics" "Cars"    # starts a model on a shelf

That makes `models/f1-car` with a working starter: turn the model, click a part, read about it. The home page, the topic page and search pick it up without any other change.

| File in `models/f1-car/` | What to put there |
|---|---|
| `public/model.glb` | The 3D file, exported from Blender. It also floats on the home page |
| `public/cover.webp` | Picture on the cards, at least 400 × 314 (`.png` and `.jpg` also work). A dark background looks best |
| `model.json` | The details below |
| `src/parts.js` | A title and note for each part, using its Blender object name |

| In `model.json` | |
|---|---|
| `title`, `summary` | The name, and one sentence about what people can do |
| `subject`, `shelf` | Its place, spelled as in `library.json` |
| `added` | Date. The newest models come first on the home page |
| `topics` | Names of its lessons. Search links straight to each one |
| `also` | Other words people may search for, like "Haber process" |
| `order` | Optional number. Models on a shelf stand in this order, then by name |
| `color` | Optional. Without it the model takes the colour of its topic |
| `device` | Optional note, like "Best on a computer with a mouse" |

To remove a model, delete its folder.

### Lessons

A link to a lesson opens the model at `index.html#lesson=Equilibrium`. A model with lessons reads that name when it starts and opens the lesson, as at the end of `models/drone/src/main.js`. If the lessons are in `src/lessons.js` as `LESSONS`, `npm test` checks that the names agree with `topics`.

### Full apps

A model can also be a full app of its own, like `models/engine`: change `index.html` and `src/` freely. Load files with relative paths (`model.glb`, not `/model.glb`). Install packages in this folder, not inside a model.

### Maths labs

The 15 maths models share one page and one pencil in `shared/maths/`, so a lab is only a list of lessons. `"shared": "maths"` in `model.json` says so, and the site rebuilds every lab when that folder changes.

To add a lesson, add one `lesson(...)` to `models/maths-<topic>/src/lessons.js`. It holds the numbers to change (`ctl`), the picture (`draw`), the steps that build it up (`steps`), the results, the equations, a practice sum with new numbers each time (`ask`) and the easy text. `shared/maths/draw.js` has arrows, bars, curves, surfaces, springs, axes and points that can be dragged. Then add its name to `topics` in `model.json`, and to `see` in `study/steps/maths.json`.

`npm test` tries every lesson at its lowest, highest and 25 random settings, and looks for broken pictures, bad numbers and long sentences in the easy text. `node shared/maths/make_holo.mjs maths-<topic>` makes the 3D copy for the home page from the lesson named as `hero` in `model.json`.

### On the home page

The newest model of a topic floats in its archway, and picking one from a shelf puts that one there. A shelf shows its three newest models, and its name leads to all of them. A bay has room for six shelves; when a topic has more, the last place says how many and leads to the topic's page. "Take it apart" moves every separate object in the 3D file outward, so keep parts as separate objects in Blender.

If `model.glb` is large, or the model is a full app, add a lighter `public/holo.glb` (about 1 MB) and the home page uses that. A part can carry a custom property `away: [x, y, z]` to choose where it moves. `models/engine/blender/make_holo.mjs` does both.

## Where things are

| Path | What it does |
|---|---|
| `library.json` | The plan of topics and shelves |
| `app/`, `components/` | Home, topic, search and model pages |
| `components/stage.js` | The 3D scene on the home page: camera, light, and the model in the archway |
| `components/hall.js` | The bays and shelves of the 3D library |
| `lib/models.js` | Reads and checks `library.json` and `models/` |
| `study/` | The study plans and their steps |
| `lib/study.js` | Reads and checks `study/` |
| `components/Plan.js` | A study plan as a map of levels and topics |
| `lib/search.js` | Search, with forgiveness for typing mistakes |
| `public/gate.webp` | The gateway as a grey picture. Each page tints it with the topic's colour |
| `scripts/` | Builds each model into `public/play/`, with small pictures in `public/thumbs/` (generated, do not edit) |
| `template/` | What a new model starts from |

## Publish

`npm run build`, then `npm start`, or connect the folder to any host that runs Next.js.

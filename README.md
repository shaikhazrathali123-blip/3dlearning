# Model Library

One website for many interactive 3D models. Every folder in `models/` is one model, and the site finds it by itself.

    npm install
    npm run dev      # http://localhost:3000
    npm test

## How it is organised

Library, subject, shelf, model, lesson. For example: Chemistry, Chemical plants, Ammonia plant, Equilibrium.

`library.json` is the plan. It lists every subject with its colour and its shelves, in the order they appear. Subjects and shelves without a model stay hidden, so you can plan far ahead. To add, rename or reorder one, edit that file. If you rename one, change it in its models too: `npm test` tells you which.

## Add a model

    npm run new-model                                          # shows all subjects and shelves
    npm run new-model -- f1-car "F1 car" "Mechanics" "Cars"    # starts a model on a shelf

That makes `models/f1-car` with a working starter: turn the model, click a part, read about it. The home page, the subject page and search pick it up without any other change.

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
| `color` | Optional. Without it the model takes the colour of its subject |
| `device` | Optional note, like "Best on a computer with a mouse" |

To remove a model, delete its folder.

### Lessons

A link to a lesson opens the model at `index.html#lesson=Equilibrium`. A model with lessons reads that name when it starts and opens the lesson, as at the end of `models/drone/src/main.js`. If the lessons are in `src/lessons.js` as `LESSONS`, `npm test` checks that the names agree with `topics`.

### Full apps

A model can also be a full app of its own, like `models/engine`: change `index.html` and `src/` freely. Load files with relative paths (`model.glb`, not `/model.glb`). Install packages in this folder, not inside a model.

### On the home page

The newest model floats in a giant gateway, and its colour lights the whole place. Pointing at a subject shows that subject's newest model. "Take it apart" moves every separate object in the 3D file outward, so keep parts as separate objects in Blender.

If `model.glb` is large, or the model is a full app, add a lighter `public/holo.glb` (about 1 MB) and the home page uses that. A part can carry a custom property `away: [x, y, z]` to choose where it moves. `models/engine/blender/make_holo.mjs` does both.

## Where things are

| Path | What it does |
|---|---|
| `library.json` | The plan of subjects and shelves |
| `app/`, `components/` | Home, subject, search and model pages |
| `components/stage.js` | The 3D scene on the home page |
| `lib/models.js` | Reads and checks `library.json` and `models/` |
| `lib/search.js` | Search, with forgiveness for typing mistakes |
| `public/gate.webp` | The gateway as a grey picture. Each page tints it with the subject's colour |
| `scripts/` | Builds each model into `public/play/`, with small pictures in `public/thumbs/` (generated, do not edit) |
| `template/` | What a new model starts from |

## Publish

`npm run build`, then `npm start`, or connect the folder to any host that runs Next.js.

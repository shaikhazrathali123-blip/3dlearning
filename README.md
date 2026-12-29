# Model Library

One website for many interactive 3D models. Every folder in `models/` is one model, and the site finds it by itself.

    npm install
    npm run dev      # http://localhost:3000
    npm test

## Add a model

    npm run new-model -- rocket "Rocket engine" "Space"

That makes `models/rocket` with a working starter: turn the model, click a part, read about it.

| File in `models/rocket/` | What to put there |
|---|---|
| `public/model.glb` | The 3D file, exported from Blender. It also floats on the home page |
| `public/cover.webp` | Picture shown on devices that cannot draw 3D (`.png` and `.jpg` also work) |
| `model.json` | Title, subject, one-sentence summary, `color`, optional device note, date added |
| `src/parts.js` | A title and note for each part, using its Blender object name |

A new subject appears as a filter as soon as a model uses it. The newest model is shown first. To remove a model, delete its folder.

A model can also be a full app of its own, like `models/engine`: change `index.html` and `src/` freely. Load files with relative paths (`model.glb`, not `/model.glb`). Install packages in this folder, not inside a model.

### On the home page

The model floats in a giant gateway, and its `color` lights the whole place, so give each model its own bright colour. "Take it apart" moves every separate object in the 3D file outward, so keep parts as separate objects in Blender.

If `model.glb` is large, or the model is a full app, add a lighter `public/holo.glb` (about 1 MB) and the home page uses that. A part can carry a custom property `away: [x, y, z]` to choose where it moves. `models/engine/blender/make_holo.mjs` does both.

## Where things are

| Path | What it does |
|---|---|
| `app/`, `components/` | Home page and the page that shows a model |
| `components/stage.js` | The 3D scene on the home page |
| `lib/models.js` | Reads and checks `models/` |
| `scripts/` | Builds each model into `public/play/` (generated, do not edit) |
| `template/` | What a new model starts from |

## Publish

`npm run build`, then `npm start`, or connect the folder to any host that runs Next.js.

# Inside a language model

A small transformer that you can build, run, take apart and teach. It has the same layout as GPT-2, but only 110,064 learned numbers. It was trained for this lab on simple English sentences that `tools/train.py` writes itself. Every coloured cell in the 3D machine is a real number from the model.

- **Build** and **Strip down**: 631 pieces of 47 kinds, plus the base, in 7 stages. Progress is saved in the browser.
- **Whole machine**: take it apart with the slider and follow the 11 lessons.
- **Run**: type a text and follow it floor by floor, up to the next word.
- **Attention**: choose a layer, a head and a word, and see which earlier words it looks at.
- **Train**: teach the model your own sentence with real training steps, and see the slopes.

Keys while building: F fits the next part, X is X-ray, C is the automatic camera, M is sound.

| File | What it does |
|---|---|
| `tools/train.py` | Writes the practice text, makes the tokens, trains the model (PyTorch) and saves six moments of the training |
| `public/weights.bin` | The learned numbers at those six moments, 16 bits each |
| `src/model-data.json` | Token list, training curve, unseen pages |
| `src/token.js` | Text to tokens and back |
| `src/model.js` | The model: forward, loss, backward, one training step, rounding to fewer bits, sizes of larger models |
| `src/lab.js` | One setting in, everything that the page shows out |
| `src/screen.js`, `src/build.js` | The number screens and the 3D parts |
| `src/assembly.js`, `src/workshop.js`, `src/sound.js` | The order of work, Build and Strip down |
| `src/parts.js`, `src/cards.js`, `src/lessons.js` | Notes, worked numbers and lessons |
| `src/easy.js` | Easy explanations of every part and lesson, for ages of about 10 to 15 |
| `src/main.js`, `src/charts.js`, `src/mathml.js` | The page, charts and equation drawing |

To train again (about 10 minutes, needs Python with PyTorch and NumPy), then remake the home-page copy, from the model-library folder:

    python models/language-model/tools/train.py 14000
    node models/language-model/tools/make_holo.mjs

## Checks

`npm test` in the model-library folder compares tokens, scores, loss and slopes with PyTorch, checks slopes by trying small changes, and compares the size formulas with the published GPT-2 small and GPT-3.

## Limits

The model knows about 230 words and sees 24 tokens. It is a teaching model, not a chatbot. It leaves out what makes large models helpful: huge texts, and training on questions, answers and people's choices. Posts, floors, frames and dials are housing: a real model is only numbers in a computer. Newer models also differ in details, such as how they mark places. The practice text was made to teach looking back, with extra exercises on which colour belongs to which thing.

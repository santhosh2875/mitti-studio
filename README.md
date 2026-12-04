# Mitti

A demo site for an invented clay studio in Jaipur. The pots, the wheel, the glazes and the kiln are
real 3D, drawn in the browser by our own code. No video and no 3D library.

Open it at http://localhost:5199 (start the `all-sites` server first).
The picture prompts are at http://localhost:5199/guide.html.

## What is on the page

1. **Opening.** A lump of clay centres on the wheel while a counter runs to 100.
2. **Hero.** A pot turns on the wheel and changes between five forms. Tap a form to choose it.
3. **From mud to mug.** Scroll through eight steps. The same clay changes shape and colour as you go.
4. **The wheel.** Throw your own pot: drag the clay in or out, pull it taller, smooth it, undo. Keep it wet. Too thin or too wide and it folds.
5. **Glaze room.** Ten glazes, a rim colour, how deep to dip, four finishes. All live on your pot.
6. **Kiln.** Press "Fire it". The door closes, the heat climbs to 1240 °C, and the pot comes out glazed and 12% smaller.
7. **Your shelf.** Fired pots are kept in the browser. Name them, save a picture, remove them.
8. **Classes.** Four classes and a week of slots with seats left.
9. **Studio shop.** Eight pots that spin under the cursor, each in four glazes.
10. **The studio.** Picture slots, three teachers, a strip of reviews.
11. **Clay maths, questions, visit form.**

## Files

| File | What it does |
|---|---|
| `config.js` | Every word, price, glaze and class. Change things here. |
| `g3.js` | The small 3D core (shared with other sites). |
| `clay.js` | The pot: its shape, its measurements and how it is painted. |
| `app.js` | How each part of the page behaves. |
| `styles.css` | The look. |
| `guide.html` | The prompts for the seven pictures and the optional clip. |

## Pictures

The site works without any pictures: the studio part shows labelled boxes.
Real pictures go in `assets`, and `assets/manifest.json` says which file fills which slot, for example:

```json
{ "hands": "hands.jpg", "studio": "studio.jpg", "kiln": "kiln.jpg", "shelves": "shelves.jpg",
  "teacher1": "teacher1.jpg", "teacher2": "teacher2.jpg", "teacher3": "teacher3.jpg", "film": "throwing.mp4" }
```

`film` is optional. When it is there, the clip plays in the first slot.

## Demo mode

Press the Demo switch in the bottom right corner (or add `?demo` to the address), then just scroll.
Each part shows itself: a pretend cursor presses the buttons and a line of text says what the part does.
Touch a part yourself and its demo stops until you scroll away and back. `demo.js` is the engine,
`demo-steps.js` says what each part does.

## Good to know

- Add a glaze by adding one entry to `glazes` in `config.js`. It shows up in the glaze room by itself.
- Add a form by adding one entry to `SHAPES` in `clay.js` and a name to `forms` in `config.js`.
- `?nointro` at the end of the address skips the opening.
- Nothing is sent anywhere. The basket, the booking and the visit form are for show. Your shelf lives only in your browser.

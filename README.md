# Wolf Pack 3D

**English** · [Deutsch](README.de.md)

A wolf pack has no alpha, it is a family. This interactive 3D simulation shows in the browser how a mother, a father, yearlings and pups live together in a pine forest in Lusatia, eastern Germany. Made for teenagers and adults.

**[Try it in your browser](https://alexander-weber.com/wolfsrudel-3d/)**, no installation needed. Available in English, German, Spanish and Russian; switch at the top right.

![A wolf family in a clearing in a pine forest](docs/bilder/uebersicht.jpg)

## What there is to discover

- **Family tree:** who is related to whom. Click a wolf to see who it is and what it is doing, and the camera follows it.
- **Runa's life:** eight chapters from birth to her own pack, about four minutes.
- **Five gestures:** greeting, inviting to play, threatening, appeasing, scent marking.
- **Hunting and howling:** most hunts end without a catch, here too.
- **The whole year:** winter, mating, birth, summer site, autumn, plus day, dusk and night.
- **Events:** less prey, strange wolves, mange, a road with a wildlife bridge, a flock of sheep with livestock protection, the death of a parent.
- **People and wolves:** short background texts.

| Runa's first winter | Finding a partner |
| --- | --- |
| ![Wolves walking in single file through the snow](docs/bilder/winter.jpg) | ![Runa howling in the moonlight](docs/bilder/nacht.jpg) |

## Run it yourself

You need Node.js 22.12 or later and a browser with WebGL.

```sh
git clone https://github.com/MatrixWeber/wolfsrudel-3d.git
cd wolfsrudel-3d
npm install
npm run dev
```

Then open http://127.0.0.1:8103.

`npm run build` creates `dist/index.html`. This single file opens with a double click, without a server or internet access. `npm test` runs the tests.

## Controls

| Input | Effect |
| --- | --- |
| Drag, mouse wheel | turn, zoom |
| Touch: one finger, two fingers | turn, zoom |
| Arrow keys | move through the territory |
| Click on a wolf | select and follow |
| Esc | stop following, or end a hunt, gesture or chapter |

## Structure

| File | Contents |
| --- | --- |
| `src/modell.js` | pack model: age, litters, leaving home, events |
| `src/verhalten.js`, `src/leben.js` | daily life, gestures, hunting, howling; Runa's chapters |
| `src/gelaende.js` | position of den, stream, road and trees |
| `src/koerperbau.js`, `src/figur.js` | bodies, fur and movement of the animals |
| `src/landschaft.js`, `src/szene.js` | rendering with Three.js, camera |
| `src/klang.js` | howling, generated in the browser |
| `src/main.js`, `src/style.css` | user interface and main loop |
| `src/texte.js`, `src/sprache.js` | translations and language selection |

The code is written in German, and each German sentence is also the key to its translations in `src/texte.js`. Improvements to the translations are welcome. The [glossary](GLOSSARY.md) explains the terms (in German).

## Limits

- A learning model, not a forecast. Mortality and hunting success are rough guide values.
- The territory is much smaller than in reality. Real packs often use 200 to 300 square kilometres.
- A day lasts two seconds. Day and night therefore do not change by themselves, you switch them with a button.
- The app runs on phones, but without the family tree.
- If the frame rate is low, the app reduces resolution, fur, grass and shadows by itself.

## License

[MIT](LICENSE). Three.js is also MIT licensed. The fonts Vollkorn, Atkinson Hyperlegible and Nunito are under the SIL Open Font License 1.1.

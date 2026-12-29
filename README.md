# US Navy Fleet Explorer

Take apart 3D models of US Navy ships, the aircraft that fly from them, and their engines. It runs in the browser, and it's made for people who know nothing about ships.

**[Open the explorer](https://zainhameedo.com/us-navy-fleet-explorer/)**

![Nine ships lined up at the same scale](docs/fleet.jpg)

## Why I made it

On December 24, 2026, passengers on a cruise ship [filmed a strange-looking Navy ship off Cuba](https://www.aljazeera.com/news/2026/12/26/us-warship-spotted-off-cuban-coast-as-fears-of-strike-grow), four days before the US struck military sites in Havana. It was USS Hershel "Woody" Williams, a floating base that began as an oil tanker design. I wanted to know what it was for, so I built a viewer for it.

Then I wanted to see how Woody compared with the Navy's other ships, and after that what each of them carries.

## What you can do

- **Compare ships.** Woody, seven other types of Navy ship and the cruise ship that spotted it, all at the same scale.
- **Go inside.** Open a ship, then a helicopter on its deck, then that helicopter's engine.
- **Take it apart.** A slider pulls any model into pieces and lays them out.
- **Click any part** to read what it does, and move the ones that move.
- **See the aircraft.** Fifteen types that fly from Navy ships, side by side.
- **Follow the Cuba strike.** The aircraft reported in the December 28, 2026 operation, with a timestamped thread of what each one did. [How it's updated](UPDATING.md).
- **Take the tour.** Eleven stops around Woody, then a five-question quiz.

![USS Hershel "Woody" Williams](docs/woody.jpg)

## Accuracy

Lengths, speeds and crew sizes come from Navy fact files and other public sources, listed in the explorer under "How accurate is this?". Woody's outline follows a news photograph. Interiors, tanks, people and small fittings are illustrative, so none of this is a plan of a real ship.

## Run it

    python3 -m http.server

Then open `http://localhost:8000/`. There is no build step. It uses [three.js](https://threejs.org), loaded from a CDN, and every model is drawn in code.

| File in `src/` | What it holds |
|---|---|
| `app.js` | The viewer |
| `data.js` | Levels, facts, tour, quiz and sources |
| `words.js` | Descriptions of the other ships and the aircraft |
| `ship.js` | Woody, and the shared drawing tools |
| `warships.js` | The other ships |
| `vehicles.js` | Woody's helicopters and boats, and the engines |
| `aircraft.js` | The other Navy and Marine aircraft |
| `airforce.js` | The Air Force aircraft in the Cuba operation |

The news thread is in `updates.json`. `node tools/check.mjs` validates it and opens every model in a browser.

To add a level, write a builder that takes `P(group, kind, name, position, draw, options)`, add it to `WORLDS` in `data.js`, and set `enter` on the part that opens it.

## Credit

The idea of a clickable model you can pull apart came from [model-x-studio](https://github.com/ashemag/model-x-studio). No code or assets from it are used.

MIT license.

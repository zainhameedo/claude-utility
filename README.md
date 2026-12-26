# Inside the Woody Williams

An interactive 3D explorer of USS Hershel "Woody" Williams (ESB-4) for people who know nothing about ships.

- **Guided tour**: ten stops and a five-question check.
- **Every part responds**: click it to read what it does, move it, pull it out or view it alone.
- **Levels**: US Navy, the ship, its vehicles, their engines. Click a selected vehicle again to open it. "Up one level" or Escape goes back.
- **Take apart**: the slider separates the model, then lays every piece out on a tray.
- **Fleet comparison**: nine ships at true relative length.

## Run

    python3 -m http.server

Open `http://localhost:8000/woody/`. There is no build step. three.js 0.180.0 loads from jsDelivr.

## Files

| File | Holds |
|---|---|
| `ship.js` | Ship geometry and shared drawing tools |
| `vehicles.js` | Aircraft, boats, forklift and engines |
| `fleet.js` | Comparison ships |
| `data.js` | All text, levels, tour, quiz and sources |
| `app.js` | Viewer |

To add a level, write a builder that takes `P(group, kind, name, position, draw, options)`, add it to `WORLDS` in `data.js`, and set `enter` on the part that opens it.

## Accuracy

The outline follows a news photograph and published dimensions. Interior spaces, tanks, people and small fittings are illustrative. All geometry is original. The idea of a clickable, explodable model came from [model-x-studio](https://github.com/ashemag/model-x-studio); no code or assets from it are used.

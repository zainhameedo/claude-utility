# Squeezed

> **Deprecated copy.** This project now lives at [zainhameedo.com/squeezed](https://zainhameedo.com/squeezed/), with its code in [the site repo](https://github.com/zainhameedo/zainhameedo.github.io/tree/main/squeezed). Make changes there; this folder won't be updated.

What happened to prices in 39 cases when a big supplier was cut off, 1973 to now. Open `index.html`; it is one self-contained file.

- `episodes.csv` is the hand-coded part: event date, price series, supplier, source. Add a row to add a case.
- `forecasts.csv` says which World Bank forecast edition to score for each case. `calls.csv` holds public predictions; the verdicts are written by hand.
- `build.py` computes everything else from World Bank, FRED, USDA and Our World in Data files, then writes `data.json` and `index.html`. It needs curl. Run `pip install pandas openpyxl`, then `python build.py`.
- `template.html` is the page. Edit this, not `index.html`.

The gallium, germanium, antimony and tungsten table is typed into the template from USGS Mineral Commodity Summaries 2026.

The World Bank file address changes with each release. To update prices, replace the `pink.xlsx` address in `build.py` and delete `raw/`. The live-case text about Hormuz is partly written by hand and needs checking when prices are updated.

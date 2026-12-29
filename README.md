# Squeezed

When a big supplier is cut off, how far do prices rise, and for how long? This looks at 39 cases since 1973: embargoes, wars, strikes, and crop and mine failures.

**[Read it here](https://zainhameedo.com/squeezed/)**

![Supplier's share of world supply against the price spike](docs/chart.png)

## What I found

- A supplier's share of world supply had almost no correlation with how far the price rose (0.02, 95% interval −0.29 to 0.34). That rules out a strong link, but not a modest one.
- 10 of the 39 prices never rose more than 25% above the old price in two years.
- 24 of the 39 were at or near the old price within a year, counting those 10.
- The World Bank's first forecast after the event was too high in 12 of the 17 cases it covers.

The cases were picked by hand, and famous events are easier to remember, so the list probably overstates price spikes. The page covers this and the other weak points.

## Rebuild it

    pip install pandas openpyxl
    python build.py

This needs `curl` and downloads about 12 MB of source data the first time.

| File | What it holds |
|---|---|
| `episodes.csv` | The 39 cases, coded by hand: date, price series, supplier, source. Add a row to add a case. |
| `forecasts.csv` | Which World Bank forecast to score for each case |
| `calls.csv` | Public predictions, with verdicts written by hand |
| `build.py` | Computes everything else and writes `data.json` and `index.html` |
| `template.html` | The page. Edit this, not `index.html`. |

To update prices, replace the `pink.xlsx` address in `build.py`, since the World Bank changes it with each release, and delete `raw/`. Two parts of the page are partly written by hand and need checking after an update: the Hormuz section, and the table of gallium, germanium, antimony and tungsten prices, which comes from USGS Mineral Commodity Summaries 2026.

## Sources

World Bank, FRED, USDA, USGS and Our World in Data. Each case links to its own source.

MIT license. The font, Libre Franklin, has its own license in `FONT-LICENSE.txt`.

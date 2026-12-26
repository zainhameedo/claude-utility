"""Builds data.json from episodes.csv and open data. Usage: python build.py [--raw DIR]
Needs pandas, openpyxl and curl. Downloads about 12 MB on the first run."""
import argparse, html, json, pathlib, re, subprocess, zipfile
import numpy as np, pandas as pd

OWID = "https://ourworldindata.org/grapher/"
MIN = OWID + "minerals.csv?measure=share_of_global&metric=production&csvType=full&useColumnShortNames=true&"
URLS = {
 "pink.xlsx": "https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx",
 "cpi.csv": "https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCSL",
 "psd.zip": "https://apps.fas.usda.gov/psdonline/downloads/psd_alldata_csv.zip",
 "oil.csv": OWID + "oil-production-by-country.csv",
 "gas.csv": OWID + "gas-production-by-country.csv",
 "cocoa.csv": OWID + "cocoa-bean-production.csv",
 "s_nickel.csv": MIN + "mineral=nickel&type=mine",
 "s_potash.csv": MIN + "mineral=potash&type=mine",
 "s_phosphate.csv": MIN + "mineral=phosphate_rock&type=mine",
 "s_copper.csv": MIN + "mineral=copper&type=mine",
 "s_tin.csv": MIN + "mineral=tin&type=mine",
 "s_aluminum.csv": MIN + "mineral=aluminum&type=smelter",
}
CMO = "https://thedocs.worldbank.org/en/doc/"   # World Bank Commodity Markets Outlook forecast tables
EDITIONS = {
 "2018-04": "266711524495723107-0050022018/original/CMOApril2018Forecasts.xlsx",
 "2019-04": "497071555972921166-0050022019/original/CMOApril2019forecasts.xlsx",
 "2019-10": "454421572033462769-0050022019/original/CMOOctober2019forecasts.xlsx",
 "2020-04": "955231587395210202-0050022020/original/CMOApril2020forecasts.xlsx",
 "2021-10": "ff5bad98f52ffa2457136bbef5703ddb-0350012021/related/CMO-October-2021-forecasts.xlsx",
 "2022-04": "24e8d315b8229b791ea61e0fa09b28d0-0350012022/related/CMO-April-2022-forecasts.xlsx",
 "2022-10": "d8730a829c869c7aeaba547eb72d6b3f-0350012022/related/CMO-October-2022-forecasts.xlsx",
 "2023-10": "4df0850dcb2a5a9b7260e65863c1cd63-0350012023/related/CMO-October-2023-Forecasts.xlsx",
 "2026-04": "f3138644a1e8e2bb631399ae11d6c408-0050012026/related/CMO-April-2026-Forecasts.xlsx",
}
URLS |= {f"cmo-{k}.xlsx": CMO + v for k, v in EDITIONS.items()}
BASE, WIN, BAND = 12, 24, 1.25   # months before, months after, "back to normal" band
here = pathlib.Path(__file__).parent

def fetch(raw):
    raw.mkdir(parents=True, exist_ok=True)
    for name, url in URLS.items():
        if not (raw / name).exists():
            # curl, because FRED drops connections from Python's urllib
            tmp = raw / (name + ".part")
            subprocess.run(["curl", "-sfL", "--retry", "2", "-m", "180", "-o", str(tmp), url], check=True)
            tmp.rename(raw / name)

def sheet_rows(path):
    """Rows of the forecast sheet. Reads the XML directly because openpyxl rejects the 2018-21 files."""
    z = zipfile.ZipFile(path); text = lambda n: z.read(n).decode("utf8", "ignore")
    strings = [html.unescape("".join(re.findall(r"<(?:\w+:)?t(?: [^>]*)?>([^<]*)<", s)))
               for s in re.findall(r"<(?:\w+:)?si>(.*?)</(?:\w+:)?si>", text("xl/sharedStrings.xml"), re.S)]
    rows = []
    for r in re.findall(r"<(?:\w+:)?row [^>]*>(.*?)</(?:\w+:)?row>", text("xl/worksheets/sheet1.xml"), re.S):
        cells = []
        for attrs, body in re.findall(r"<(?:\w+:)?c ([^>]*?)(?:/>|>(.*?)</(?:\w+:)?c>)", r, re.S):
            v = re.search(r"<(?:\w+:)?v>([^<]*)<", body or "")
            if v: cells.append(strings[int(v[1])] if 't="s"' in attrs else v[1])
        rows.append(cells)
    return rows

def cmo_forecast(raw, edition, label, year):
    """The World Bank's nominal forecast for one commodity and year (the first table is the nominal one)."""
    rows = sheet_rows(raw / f"cmo-{edition}.xlsx")
    head = next(r for r in rows if r and r[0].strip() == "Commodity")
    years = [h.strip().rstrip("f") for h in head[head.index("Unit") + 1:]]
    for r in rows:
        names = [c.strip() for c in r[:2]]
        if label in names:
            return float(r[names.index(label) + 2 + years.index(str(year))])
    raise KeyError((edition, label))

def prices(raw):
    d = pd.read_excel(raw / "pink.xlsx", sheet_name="Monthly Prices", header=None)
    names = [str(x).replace("*", "").strip() for x in d.iloc[4]]
    body = d.iloc[6:]
    body = body[body[0].astype(str).str.match(r"^\d{4}M\d\d$")]
    idx = pd.PeriodIndex(body[0].str.replace("M", "-"), freq="M")
    p = body.iloc[:, 1:72].apply(pd.to_numeric, errors="coerce")
    p.index, p.columns = idx, names[1:72]
    c = pd.read_csv(raw / "cpi.csv")
    cpi = pd.Series(pd.to_numeric(c.iloc[:, 1], errors="coerce").values, index=pd.PeriodIndex(c.iloc[:, 0], freq="M"))
    cpi = cpi.reindex(p.index).interpolate().ffill()
    return p, p.div(cpi, axis=0) * cpi.iloc[-1]

def share(e, raw, cache={}):
    who = str(e.share_who).split("|"); y = int(e.share_year)
    if e.share_src == "fixed": return float(e.share_value)
    if e.share_src == "psd":
        if "psd" not in cache:
            z = zipfile.ZipFile(raw / "psd.zip")
            cache["psd"] = pd.read_csv(z.open("psd_alldata.csv"), usecols=["Commodity_Description", "Country_Name", "Market_Year", "Attribute_Description", "Value"])
        d = cache["psd"]
        x = d[(d.Commodity_Description == e.share_item) & (d.Attribute_Description == "Exports") & (d.Market_Year == y)]
        x = x.drop_duplicates("Country_Name").set_index("Country_Name").Value
        return 100 * sum(x[w] for w in who) / x.sum()
    if e.share_src == "min":
        d = pd.read_csv(raw / f"s_{e.share_item}.csv")
        x = d[d.year == y].set_index("entity").iloc[:, -1]
        return sum(x[w] for w in who)
    d = pd.read_csv(raw / f"{e.share_src}.csv")
    x = d[d.Year == y].set_index("Entity").iloc[:, -1]
    return 100 * sum(x[w] for w in who) / x["World"]

def measure(s, i, win=WIN):
    """Peak real price in months 0..win over the mean of the 12 months before."""
    b = s.iloc[i - BASE:i]
    a = s.iloc[i:i + win + 1]
    if i < BASE or b.isna().any() or a.isna().any() or len(a) < win + 1: return None
    return a.max() / b.mean()

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--raw", default=here / "raw", type=pathlib.Path)
    raw = ap.parse_args().raw; fetch(raw)
    N, P = prices(raw); E = pd.read_csv(here / "episodes.csv")
    # the same measurement started at every possible month: what "nothing special" looks like
    ratio = P[::-1].rolling(WIN + 1).max()[::-1] / P.rolling(BASE).mean().shift(1)
    placebo = {n: ratio[n].dropna().values for n in E.series.unique()}
    base_all = P.rolling(BASE).mean().shift(1)
    # month 0 is the month of the event, or the next one if it came after the 20th
    E["month"] = [pd.Period(d[:7], "M") + int(int(d[8:]) > 20) for d in E.date]
    out = []
    for e in E.itertuples():
        s = P[e.series]; i = P.index.get_loc(e.month)
        pk = measure(s, i); assert pk, e.id
        base = s.iloc[i - BASE:i].mean(); after = s.iloc[i:] / base
        k = int(np.argmax(after.iloc[:WIN + 1].values))
        # commodity-wide tide: the median of every other series at the same peak month
        oth = (P.iloc[i + k] / base_all.iloc[i]).drop(e.series)
        tide = float(oth.median())
        if pk <= BAND: back, status = 0, "never"
        else:
            hit = [j for j in range(k, len(after)) if after.iloc[j] <= BAND]
            back, status = (hit[0], "back") if hit else (len(after) - 1, "not yet")
        j0 = max(0, i - 24); j1 = min(len(s), i + 61)
        out.append(dict(id=e.id, date=e.date, series=e.series, title=e.title, kind=e.kind, shock=e.shock, source=e.source,
            share=round(share(e, raw), 1), share_kind=e.share_kind, share_year=int(e.share_year), share_who=e.share_who.replace("|", ", "),
            proxy="proxy" in str(e.share_item), peak=round(pk, 3), peak_month=k, tide=round(tide, 3), excess=round(pk / tide, 3),
            pctile=round(100 * float((placebo[e.series] < pk).mean())), back=back, status=status,
            m24=round(float(after.iloc[24]), 3), start=str(P.index[j0]), offset=j0 - i,
            path=[None if pd.isna(v) else round(float(v), 3) for v in (s.iloc[j0:j1] / base)]))
    D = pd.DataFrame(out)
    rng = np.random.default_rng(0); shocks = D.shock.unique()
    def boot(f):
        g = {k: v.index.values for k, v in D.groupby("shock")}
        v = [f(D.iloc[np.concatenate([g[k] for k in rng.choice(shocks, len(shocks))])]) for _ in range(2000)]
        return [round(float(x), 2) for x in np.nanpercentile(v, [2.5, 97.5])]
    rho = lambda c: (lambda d: d.share.rank().corr(d[c].rank()))   # Spearman
    stats = dict(n=len(D), shocks=len(shocks), median_peak=round(D.peak.median(), 2), median_excess=round(D.excess.median(), 2),
        never=int((D.status == "never").sum()), doubled=int((D.peak >= 2).sum()),
        back12=int((D.back <= 12).sum()), back24=int(((D.back <= 24) & (D.status != "not yet")).sum()), notyet=int((D.status == "not yet").sum()),
        below_start=int((D.m24 <= 1).sum()), median_back=float(np.median(D.back)),
        median_pctile=float(D.pctile.median()), top_decile=int((D.pctile >= 90).sum()), below_median=int((D.pctile < 50).sum()),
        rho_peak=round(rho("peak")(D), 2), rho_peak_ci=boot(rho("peak")),
        rho_excess=round(rho("excess")(D), 2), rho_excess_ci=boot(rho("excess")),
        rho_pct=round(rho("pctile")(D), 2), rho_pct_ci=boot(rho("pctile")),
        rho_noproxy=round(rho("peak")(D[~D.proxy]), 2), rho_exports=round(rho("peak")(D[D.share_kind == "exports"]), 2), rho_production=round(rho("peak")(D[D.share_kind == "production"]), 2),
        pct_ci=boot(lambda d: d.pctile.median()), placebo_median=round(float(np.median(np.concatenate(list(placebo.values())))), 2),
        kinds={k: dict(n=len(g), peak=round(g.peak.median(), 2), pctile=float(g.pctile.median()), back=float(g.back.median())) for k, g in D.groupby("kind")})
    # the World Bank's first published forecast after each event, for the following calendar year
    series = E.set_index("id").series; month = E.set_index("id").month; fc = []
    for f in pd.read_csv(here / "forecasts.csv").itertuples():
        y = int(f.edition[:4]) + 1; name = "Crude oil, Brent" if f.label == "Crude oil, Brent" else series[f.id]
        s = N[name]; k = s.index.get_loc(pd.Period(f.edition, "M")); i = s.index.get_loc(month[f.id])
        fc.append(dict(id=f.id, edition=f.edition, year=y, said=cmo_forecast(raw, f.edition, f.label, y), actual=float(s[s.index.year == y].mean()),
                       old=float(s.iloc[i - BASE:i].mean()), last=float(s.iloc[k - 1]), url=CMO + EDITIONS[f.edition]))
    F = pd.DataFrame(fc); miss = lambda c: np.abs(np.log(F[c] / F.actual))
    F["ratio"] = F.said / F.actual
    fstats = dict(n=len(F), high=int((F.ratio > 1).sum()), over25=int((F.ratio > 1.25).sum()), under25=int((F.ratio < 1 / 1.25).sum()),
                  within10=int(F.ratio.between(1 / 1.1, 1.1).sum()),
                  typical_miss={c: round(float(np.exp(miss(c).median()) - 1), 3) for c in ["said", "old", "last"]},
                  beat_old=int((miss("said") < miss("old")).sum()), beat_last=int((miss("said") < miss("last")).sum()))
    calls = []
    for c in pd.read_csv(here / "calls.csv", keep_default_na=False).itertuples(index=False):
        c = c._asdict() if hasattr(c, "_asdict") else dict(zip(["date", "who", "claim", "condition", "series", "from", "to", "unit", "verdict", "source"], c))
        a, b = list(c.values())[5:7]; w = N[c["series"]][a:b]
        calls.append(dict(date=c["date"], who=c["who"], claim=c["claim"], condition="" if c["condition"] == "None" else c["condition"], unit=c["unit"], verdict=c["verdict"], source=c["source"],
                          high=round(float(w.max()), 1), low=round(float(w.min()), 2), high_at=str(w.idxmax()), change=round(100 * float(w.max() / N[c["series"]][c["date"][:7]] - 1), 1)))
    # live case: Hormuz, closed 28 Feb 2026. First full month is March.
    live = []; t = pd.Period("2026-03", "M"); i = P.index.get_loc(t)
    for n in ["Crude oil, average", "Natural gas, Europe", "Liquefied natural gas, Japan", "Urea", "DAP", "Natural gas, US"]:
        s = P[n]; b = s.iloc[i - BASE:i].mean()
        lab = {"Crude oil, average": "Crude oil, Brent", "Urea": "Urea, E. Europe", "Natural gas, US": "Natural gas, U.S."}.get(n, n)
        q = N["Crude oil, Brent" if n.startswith("Crude") else n]
        live.append(dict(said=cmo_forecast(raw, "2026-04", lab, 2026), sofar=round(float(q[q.index.year == 2026].mean()), 1), series=n, base=round(b, 2), offset=-24, path=[round(float(v), 3) for v in s.iloc[i - 24:] / b]))
    oil = D[D.series == "Crude oil, average"]
    result = dict(built_from="World Bank Pink Sheet, 2 December 2026", last=str(P.index[-1]), stats=stats, forecasts=F.round(3).to_dict("records"), fstats=fstats, calls=calls, episodes=out, live=live, oil_ids=oil.id.tolist())
    text = json.dumps(result, separators=(",", ":"), allow_nan=False)
    (here / "data.json").write_text(text)
    (here / "index.html").write_text((here / "template.html").read_text().replace("/*DATA*/null", text))
    pd.set_option("display.width", 220); pd.set_option("display.max_rows", 99)
    print(D[["id", "share", "peak", "peak_month", "tide", "excess", "pctile", "back", "status", "m24"]].to_string()); print(json.dumps(stats, indent=1))
    print(F.drop(columns="url").round(2).to_string()); print(fstats)
    for c in calls: print(c["date"], c["who"][:20], "| high", c["high"], c["high_at"], "low", c["low"], "change", c["change"], "|", c["verdict"])
    for l in live: print(l["series"], l["said"], l["sofar"])
    for l in live: print(l["series"], l["base"], l["path"][24:])

if __name__ == "__main__": main()

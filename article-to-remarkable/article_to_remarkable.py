# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright", "beautifulsoup4", "lxml", "readability-lxml", "fonttools[woff]", "pillow", "pymupdf"]
# ///
"""Turn an article link into an e-ink friendly PDF (or EPUB) and put it on a reMarkable.

    uv run article_to_remarkable.py URL [--epub] [--no-upload]

See README.md.
"""
import argparse
import base64
import html
import io
import json
import os
import re
import shutil
import subprocess
import sys
import time
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin, urlparse

import pymupdf as fitz
from bs4 import BeautifulSoup, NavigableString
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image
from playwright.sync_api import sync_playwright

PAGE_W, PAGE_H, MARGIN = 157, 210, 14  # mm
BODY_PT = 12.5
MAX_IMG_MM = 150                       # leaves room for a caption under a tall image
PX_PER_MM = 96 / 25.4
PT_PER_MM = 72 / 25.4
GAP_MM = 32                            # blank space at the foot of a page that counts as "big"
HEADINGS = ["h1", "h2", "h3", "h4", "h5", "h6"]
RMAPI_CONFIG = os.environ.get("RMAPI_CONFIG") or str(Path.home() / ".rmapi")

warnings: list[str] = []


def warn(msg: str) -> None:
    warnings.append(msg)
    print(f"WARNING: {msg}", file=sys.stderr)


# ---------------------------------------------------------------- reading the page

MEASURE_JS = """() => {
  const pick = e => { const c = getComputedStyle(e); return {
    family: c.fontFamily, size: parseFloat(c.fontSize), weight: parseInt(c.fontWeight), style: c.fontStyle,
    lh: parseFloat(c.lineHeight) || null, mt: parseFloat(c.marginTop), mb: parseFloat(c.marginBottom),
    ls: parseFloat(c.letterSpacing) || 0, tt: c.textTransform, align: c.textAlign } };
  let box = document.querySelector('.body.markup');
  if (!box) {  // not Substack: the parent holding the most paragraph text
    const score = new Map();
    for (const p of document.querySelectorAll('p')) {
      const n = p.innerText.trim().length; if (n > 40) score.set(p.parentElement, (score.get(p.parentElement) || 0) + n);
    }
    box = [...score].sort((a, b) => b[1] - a[1])[0]?.[0] || document.body;
  }
  // Probe elements pick up the site's own CSS even for tags this post does not use.
  const probe = document.createElement('div');
  probe.innerHTML = '<p>x</p><h1>x</h1><h2>x</h2><h3>x</h3><h4>x</h4><h5>x</h5><h6>x</h6>' +
    '<blockquote><p>x</p></blockquote><ul><li><p>x</p></li></ul><figure><figcaption class="image-caption">x</figcaption></figure><p><strong>x</strong></p>';
  const kids = [...probe.children]; kids.forEach(k => box.appendChild(k));
  const out = { p: pick(kids[0]) };
  for (let i = 1; i <= 6; i++) out['h' + i] = pick(kids[i]);
  out.quote = pick(kids[7].querySelector('p')); out.li = pick(kids[8].querySelector('p'));
  out.caption = pick(kids[9].querySelector('figcaption')); out.strong = pick(kids[10].querySelector('strong'));
  kids.forEach(k => k.remove());
  const t = document.querySelector('h1.post-title') || document.querySelector('article h1, main h1, h1');
  const s = document.querySelector('.post-header .subtitle, h3.subtitle');
  out.title = t ? pick(t) : out.h1; out.subtitle = s ? pick(s) : null;
  return out;
}"""

META_JS = """() => {
  const m = n => document.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.content || '';
  const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent);
  return { title: m('og:title') || document.title, description: m('og:description') || m('description'),
    author: m('author') || m('article:author'), site: m('og:site_name'), date: m('article:published_time'),
    canonical: document.querySelector('link[rel=canonical]')?.href || location.href, lang: document.documentElement.lang, ld,
    paywall: !!document.querySelector('.paywall, [data-testid="paywall"], [class*="paywall" i]:not(body):not(html)') };
}"""


def launch(p):
    for channel in ("chrome", "msedge", None):
        try:
            return p.chromium.launch(channel=channel) if channel else p.chromium.launch()
        except Exception:
            continue
    sys.exit("No Chrome, Edge or Playwright Chromium found. Install Chrome and try again.")


def load(browser, url: str) -> dict:
    """Open the page once; return its post data, measured styles and font-face rules."""
    page = browser.new_page(viewport={"width": 1280, "height": 1600})
    css: list[tuple[str, str]] = []

    def on_response(r):
        try:
            if "text/css" in r.headers.get("content-type", ""):
                css.append((r.url, r.text()))
        except Exception:
            pass

    page.on("response", on_response)
    m = re.search(r"substack\.com/(?:home/post|@[^/]+/p?)/?p-(\d+)", url)
    if m:  # app-style link: look up the real address
        r = page.request.get(f"https://substack.com/api/v1/posts/by-id/{m.group(1)}")
        post = (r.json().get("post") or r.json()) if r.ok else {}
        url = post.get("canonical_url") or url
    for wait in (10, 30, 60, 0):  # Substack answers 429 when asked too often
        try:
            resp = page.goto(url, wait_until="domcontentloaded", timeout=45000)
        except Exception as e:
            sys.exit(f"Could not open {url}: {str(e).splitlines()[0]}")
        if not (resp and resp.status == 429 and wait):
            break
        print(f"The site asked for a pause; trying again in {wait} s", file=sys.stderr)
        time.sleep(wait)
    if resp and resp.status >= 400:
        sys.exit(f"{url} answered with HTTP {resp.status}; nothing was made.")
    try:
        page.wait_for_load_state("load", timeout=15000)
    except Exception:
        pass
    page.evaluate("() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 4000))])")

    post = None
    slug = re.search(r"/p/([^/?#]+)", page.url)
    if slug:
        post = page.evaluate("""async s => {
            const p = window._preloads?.post; if (p && p.slug === s && 'body_html' in p) return p;
            try { const r = await fetch('/api/v1/posts/' + s);
            return r.ok ? await r.json() : null } catch (e) { return null } }""", slug.group(1))
        if not (isinstance(post, dict) and "body_html" in post):
            post = None
            if "substackcdn.com" in page.content():
                warn("Substack did not supply the post's data, so the text was read from the page; check it for gaps.")
    inline = page.evaluate("() => [...document.querySelectorAll('style')].map(s => s.textContent)")
    css += [(page.url, t) for t in inline]
    info = {"url": page.url, "post": post, "meta": page.evaluate(META_JS), "html": page.content(),
            "styles": page.evaluate(MEASURE_JS), "faces": font_faces(css)}
    page.close()
    return info


def font_faces(sheets) -> list[dict]:
    faces = []
    for base, text in sheets:
        for block in re.findall(r"@font-face\s*\{(.*?)\}", text, re.S):
            def get(prop, default=""):
                m = re.search(rf"(?:^|;)\s*{prop}\s*:\s*([^;]+)", block.replace("\n", " "))
                return m.group(1).strip() if m else default
            # Split on ; would break data: URIs, so search the whole block for url()
            urls = re.findall(r"url\(\s*['\"]?(.*?)['\"]?\s*\)", block)
            urls = sorted(urls, key=lambda u: (".woff2" not in u and "font/woff2" not in u, ".woff" not in u))
            urls = [u for u in urls if not re.search(r"\.(eot|svg)", u)]
            if not urls:
                continue
            w = [int(x) for x in re.findall(r"\d+", get("font-weight", "400").replace("normal", "400").replace("bold", "700"))] or [400]
            faces.append({"family": get("font-family").strip("'\" ").lower(),
                          "style": "italic" if re.search("italic|oblique", get("font-style")) else "normal",
                          "wmin": w[0], "wmax": w[-1], "url": urljoin(base, urls[0]),
                          "ranges": parse_ranges(get("unicode-range"))})
    return faces


def parse_ranges(s: str):
    out = []
    for a, b in re.findall(r"U\+([0-9A-Fa-f?]+)(?:-([0-9A-Fa-f]+))?", s):
        out.append((int(a.replace("?", "0"), 16), int(b or a.replace("?", "F"), 16)))
    return out or None


# ---------------------------------------------------------------- fonts

def first_families(stack: str) -> list[str]:
    return [f.strip("'\" ").lower() for f in stack.split(",")]


def match_face(faces, family, style, weight):
    """CSS weight matching, returning every unicode-range part of the winning face."""
    c = [f for f in faces if f["family"] == family and f["style"] == style]
    if not c:
        return [], None
    inside = [f for f in c if f["wmin"] <= weight <= f["wmax"]]
    if inside:
        return inside, weight
    below = sorted({f["wmax"] for f in c if f["wmax"] < weight}, reverse=True)
    above = sorted({f["wmin"] for f in c if f["wmin"] > weight})
    order = above + below if weight > 500 else [w for w in above if w <= 500] + below + above
    got = order[0]
    return [f for f in c if got in (f["wmin"], f["wmax"])], got


def build_fonts(browser, info, text: str) -> list[dict]:
    """Download the faces the article needs, pin variable fonts to one weight, return static files."""
    styles, faces = info["styles"], info["faces"]
    declared = {f["family"] for f in faces}
    chars = {ord(c) for c in text}
    wanted: dict[str, set[int]] = {}
    for name, s in styles.items():
        if not s:
            continue
        fam = next((f for f in first_families(s["family"]) if f in declared), None)
        s["face"] = fam if fam and first_families(s["family"])[0] == fam else None
        if s["face"]:
            wanted.setdefault(fam, {400, 700}).add(s["weight"])
        elif name in ("p", "title"):
            first = first_families(s["family"])[0]
            warn(f"The site's {'body' if name == 'p' else 'title'} font '{first}' is a system font, not one the "
                 "page supplies; the PDF uses this PC's equivalent and an EPUB uses the reader's own.")
    req = browser.new_context(extra_http_headers={"Referer": info["url"]}).request
    cache: dict[tuple, bytes | None] = {}
    out, used = [], set()
    for fam, weights in wanted.items():
        for style in ("normal", "italic"):
            for w in sorted(weights):
                parts, got = match_face(faces, fam, style, w)
                if not parts or (w >= 600 and got < 600):
                    continue  # let the reader slant or embolden, as the site does
                for f in parts:
                    if f["ranges"] and not any(a <= c <= b for c in chars for a, b in f["ranges"]):
                        continue
                    key = (f["url"], got)
                    if key not in cache:
                        cache[key] = fetch_font(req, f["url"], got)
                    if cache[key] is None or (fam, style, w, f["url"]) in used:
                        continue
                    used.add((fam, style, w, f["url"]))
                    data = cache[key]
                    ext = "otf" if data[:4] == b"OTTO" else "ttf"
                    out.append({"family": fam, "style": style, "weight": w, "data": data, "ext": ext, "ranges": f["ranges"],
                                "name": re.sub(r"\W+", "-", f"{fam}-{style}-{got}") + f"-{list(cache).index(key)}.{ext}"})
    # Readers that ignore unicode-range use the last match, so the basic Latin part goes last.
    out.sort(key=lambda f: (f["family"], f["style"], f["weight"], bool(f["ranges"]) is False or any(a <= 97 <= b for a, b in f["ranges"] or [])))
    return out


def fetch_font(req, url, weight) -> bytes | None:
    try:
        if url.startswith("data:"):
            raw = base64.b64decode(url.split(",", 1)[1])
        else:
            r = req.get(url, timeout=30000)
            if not r.ok:
                raise RuntimeError(f"HTTP {r.status}")
            raw = r.body()
        font = TTFont(io.BytesIO(raw))
        if "fvar" in font:  # Chrome writes variable fonts into PDFs as shapes, not as real fonts
            pins = {a.axisTag: a.defaultValue for a in font["fvar"].axes}
            for a in font["fvar"].axes:
                if a.axisTag == "wght":
                    pins["wght"] = min(max(weight, a.minValue), a.maxValue)
            font = instancer.instantiateVariableFont(font, pins)
        font.flavor = None
        buf = io.BytesIO()
        font.save(buf)
        return buf.getvalue()
    except Exception as e:
        warn(f"Could not use the font at {url[:90]} ({e})")
        return None


# ---------------------------------------------------------------- article body

JUNK = ", ".join([
    ".subscription-widget-wrap", ".subscription-widget-wrap-editor", ".subscription-widget", ".subscribe-widget",
    ".button-wrapper", ".captioned-button-wrap", ".cta-caption", ".preamble", ".image-link-expand", ".poll-embed",
    ".install-substack-app-embed", ".community-chat", ".directMessage", ".comments-section", ".post-ufi", ".paywall",
    ".header-anchor-parent", ".header-anchor-widget", ".native-audio-embed", "form", "button", "input", "script", "style",
    "noscript", "svg", "audio", ".like-button-container", ".share-dialog", "[data-component-name='SubscribeWidget']"])


def attrs_of(el) -> dict:
    try:
        return json.loads(el.get("data-attrs") or "{}")
    except ValueError:
        return {}


def clean(body: str, base: str, substack: bool) -> BeautifulSoup:
    soup = BeautifulSoup(f"<div id='art'>{body}</div>", "lxml")
    art = soup.find(id="art")
    for el in art.find_all("source"):  # lxml nests the following <img> inside <source>, so keep its contents
        el.unwrap()

    def link_note(el, label, href, text):
        p = soup.new_tag("p", attrs={"class": "embed"})
        p.append(f"{label}: ")
        a = soup.new_tag("a", href=href)
        a.string = text or href
        p.append(a)
        el.replace_with(p)

    def figure(src, caption="", alt=""):
        fig = soup.new_tag("figure")
        fig.append(soup.new_tag("img", src=src, alt=alt))
        if caption:
            c = soup.new_tag("figcaption")
            c.string = caption
            fig.append(c)
        return fig

    # Substack embeds keep their content in data-attrs, so rebuild them before removing scripts and widgets.
    for el in art.select(".youtube-wrap"):
        vid = attrs_of(el).get("videoId") or (el.get("id") or "").removeprefix("youtube2-")
        link_note(el, "Video", f"https://www.youtube.com/watch?v={vid}", None)
    for el in art.select(".tweet, .twitter-embed"):
        d = attrs_of(el)
        if d.get("full_text"):
            q = soup.new_tag("blockquote")
            p = soup.new_tag("p")
            p.string = BeautifulSoup(d["full_text"], "lxml").get_text()
            by = soup.new_tag("p", attrs={"class": "embed"})
            a = soup.new_tag("a", href=d.get("url") or "#")
            a.string = f"{d.get('name', '')} (@{d.get('username', '')}) on X"
            by.append(a)
            q.extend([p, by])
            el.replace_with(q)
    for el in art.select(".datawrapper-wrap"):
        d = attrs_of(el)
        src = d.get("thumbnail_url_full") or d.get("thumbnail_url")
        if src:
            el.replace_with(figure(src, alt=d.get("title") or "Chart"))
        elif d.get("url"):
            link_note(el, "Chart", d["url"], d.get("title"))
    for el in art.select(".image-gallery-embed"):
        g = attrs_of(el).get("gallery", {})
        figs = [figure(i["src"]) for i in g.get("images", []) if i.get("src")]
        if figs and g.get("caption"):
            c = soup.new_tag("figcaption")
            c.string = g["caption"]
            figs[-1].append(c)
        for f in figs:
            el.insert_before(f)
        if figs:
            el.decompose()
    for el in art.select(".digest-post-embed, .embedded-post-wrap"):
        d = attrs_of(el)
        href = d.get("canonical_url") or d.get("url")
        if href:
            link_note(el, "Linked post", href, d.get("title"))
    for el in art.select(".latex-rendered"):
        code = soup.new_tag("code")
        code.string = attrs_of(el).get("persistentExpression", "")
        el.replace_with(code)
        warn("The article has LaTeX formulas; they appear as source text.")
    for el in art.select("iframe"):
        src = el.get("src") or el.get("data-src")
        if src and not src.startswith("about:"):
            link_note(el, "Embedded content", urljoin(base, src), None)
        else:
            el.decompose()
    for el in art.select(JUNK):
        el.decompose()

    # Images: one plain <figure><img><figcaption> each, pointing at the best source.
    for img in art.find_all("img"):
        src = attrs_of(img).get("src") or img.get("data-src") or img.get("src") or ""
        if src.startswith("data:") and img.get("srcset"):
            src = img["srcset"].split()[0]
        if not src or (str(img.get("width")) in ("1", "0")):
            img.decompose()
            continue
        new = soup.new_tag("img", src=urljoin(base, src), alt=img.get("alt") or "")
        for k in ("width", "height"):
            if str(img.get(k) or "").isdigit():
                new[f"data-{k}"] = img[k]
        fig = img.find_parent("figure")
        if fig and len(fig.find_all("img")) == 1:
            cap = fig.find("figcaption")
            nf = soup.new_tag("figure")
            nf.append(new)
            if cap and cap.get_text(strip=True):
                nf.append(cap.extract())
            outer = fig.find_parent(class_="captioned-image-container")
            (outer if outer and len(outer.find_all("img")) == 1 else fig).replace_with(nf)
        elif fig:
            img.replace_with(new)
        else:
            nf = soup.new_tag("figure")
            nf.append(new)
            host = img.find_parent("a") if img.find_parent("a") and not img.find_parent("a").get_text(strip=True) else img
            par = host.find_parent("p")
            if par:
                host.extract()
                par.insert_before(nf)
            else:
                host.replace_with(nf)

    # Footnotes
    for a in art.select("a.footnote-anchor, a.footnote-number"):
        if "#" in (a.get("href") or ""):
            a["href"] = "#" + a["href"].split("#")[-1]

    for el in art.find_all(True):
        cls = el.get("class") or []
        keep = {k: v for k, v in el.attrs.items() if k in ("href", "src", "alt", "id", "colspan", "rowspan", "start", "data-width", "data-height", "lang", "dir")}
        keep_cls = [c for c in cls if c in ("footnote", "footnote-anchor", "footnote-number", "footnote-content", "pullquote", "embed")]
        if keep_cls:
            keep["class"] = keep_cls
        if el.name == "a" and keep.get("href") and not keep["href"].startswith("#"):
            keep["href"] = urljoin(base, keep["href"])
        el.attrs = keep

    for el in art.find_all(["p", "div", "figure", "a", "span"]):  # leftovers from removed widgets
        if el.parent and not el.get_text(strip=True) and not el.find(["img", "br", "hr"]) and not el.get("id"):
            el.decompose()
    for br in art.find_all("br"):
        if br.parent.name == "p" and not br.parent.get_text(strip=True) and not br.parent.find("img"):
            br.parent.decompose()
    # Unwrap plain divs so paragraphs, headings and figures are direct siblings.
    for d in art.find_all(["div", "section", "article", "picture"]):
        if not d.get("class") and d.get("id") != "art" and not any(isinstance(c, NavigableString) and c.strip() for c in d.children):
            d.unwrap()

    # A paragraph that is only short bold text is a section title in many posts; keep it with what follows.
    for p in art.find_all("p"):
        t = p.get_text(strip=True)
        bold = "".join(b.get_text(strip=True) for b in p.find_all(["strong", "b"]) if not b.find_parent(["strong", "b"]))
        if t and bold == t and len(t) < 120 and p.parent is art:
            p["class"] = ["boldhead"]
    first = art.select_one(".footnote")
    if first:
        first["class"] = ["footnote", "first-note"]
    return soup


def words(s: str) -> int:
    return len(re.findall(r"\b[\w’'-]+\b", s))


def read_article(info: dict) -> dict:
    post, meta = info["post"], info["meta"]
    if post:
        names = [b.get("name") for b in post.get("publishedBylines") or [] if b.get("name")]
        art = {"title": post["title"], "subtitle": post.get("subtitle") or "", "author": ", ".join(names) or meta["author"],
               "date": post.get("post_date") or "", "url": post.get("canonical_url") or info["url"], "lang": post.get("language") or "en"}
        soup = clean(post.get("body_html") or "", info["url"], True)
        got, full = words(soup.get_text(" ")), post.get("wordcount") or 0
        pubs = [u.get("publication") or {} for b in post.get("publishedBylines") or [] for u in b.get("publicationUsers") or []]
        meta["site"] = meta["site"] or next((x["name"] for x in pubs if x.get("id") == post.get("publication_id") and x.get("name")), "")
        paid = post.get("audience") not in (None, "everyone")
        if paid and (meta["paywall"] or not post.get("body_html") or got < 0.85 * full):
            art["partial"] = f"This post is for subscribers only; only the free preview is included ({got} of about {full} words)."
        elif full > 150 and got < 0.75 * full:
            art["partial"] = f"The text looks cut off: {got} words, but Substack lists {full}."
    else:
        from readability import Document
        ld = " ".join(meta["ld"])
        body = Document(info["html"], url=info["url"]).summary(html_partial=True)
        title = re.sub(r"\s+[|–—-]\s+" + re.escape(meta["site"]) + r"$", "", meta["title"]) if meta["site"] else meta["title"]
        author = meta["author"] if meta["author"] and not meta["author"].startswith("http") else ""
        if not author:
            m = re.search(r'"author"\s*:\s*[\[{][^\]}]*?"name"\s*:\s*"([^"]+)"', ld)
            author = json.loads(f'"{m.group(1)}"') if m else ""
        art = {"title": title, "subtitle": "", "author": author, "date": meta["date"], "url": meta["canonical"], "lang": meta["lang"] or "en"}
        soup = clean(body, info["url"], False)
        h1 = soup.find("h1")
        if h1 and h1.get_text(strip=True).lower() == title.strip().lower():
            h1.decompose()
        got = words(soup.get_text(" "))
        full = max([int(x) for x in re.findall(r'"wordCount"\s*:\s*"?(\d+)', ld)] or [0])
        if re.search(r'"isAccessibleForFree"\s*:\s*"?false', ld, re.I):
            art["partial"] = f"The site marks this article as paywalled; the file may hold only the preview ({got} words)."
        elif full > 150 and got < 0.75 * full:
            art["partial"] = f"The text looks cut off: {got} words, but the page lists {full}."
        elif got < 250:
            art["partial"] = f"Only {got} words were found, so the article may be paywalled or cut off."
    if got == 0 and not soup.find("img"):
        sys.exit("No article text was found at that link; nothing was made.")
    if art.get("partial"):
        warn(art["partial"])
    art.update(soup=soup, site=meta["site"], words=got)
    return art


def fetch_images(browser, art: dict, referer: str) -> dict[str, tuple[bytes, str]]:
    """Download every image up front. Chrome printed them blank when left as web links."""
    req = browser.new_context(extra_http_headers={"Referer": referer, "Accept": "image/png,image/jpeg,image/*;q=0.8"}).request
    got = {}
    for img in art["soup"].find_all("img"):
        src = img["src"]
        try:
            if src.startswith("data:"):
                raw = base64.b64decode(src.split(",", 1)[1])
            else:
                r = req.get(src, timeout=40000)
                if not r.ok:
                    raise RuntimeError(f"HTTP {r.status}")
                raw = r.body()
            if b"<svg" in raw[:1000]:
                pg = browser.new_page(viewport={"width": 1400, "height": 1400})
                pg.set_content(f"<body style='margin:0'><img style='width:1400px' src='data:image/svg+xml;base64,{base64.b64encode(raw).decode()}'>")
                raw = pg.locator("img").screenshot()
                pg.close()
            im = Image.open(io.BytesIO(raw))
            im.load()
            if im.mode in ("RGBA", "LA", "P"):
                im = im.convert("RGBA")
                flat = Image.new("RGB", im.size, "white")
                flat.paste(im, mask=im.getchannel("A"))
                im = flat
            photo = im.format == "JPEG" or b"JFIF" in raw[:40] or b"Exif" in raw[:40]
            im = im.convert("L" if im.mode in ("L", "1", "I;16") else "RGB")
            if max(im.size) > 1800:
                im.thumbnail((1800, 1800), Image.LANCZOS)
            buf = io.BytesIO()
            if photo:
                im.save(buf, "JPEG", quality=90)
            else:
                im.save(buf, "PNG", optimize=True)
                if buf.tell() > 1_500_000:
                    buf = io.BytesIO()
                    im.save(buf, "JPEG", quality=92)
            data = buf.getvalue()
            name = f"img{len(got) + 1:03d}." + ("jpg" if data[:2] == b"\xff\xd8" else "png")
            got[name] = (data, src)
            img["src"] = name
            img["data-w"], img["data-h"] = str(im.width), str(im.height)
        except Exception as e:
            warn(f"An image could not be downloaded and is missing from the file: {src[:110]} ({str(e).splitlines()[0]})")
            (img.find_parent("figure") if img.find_parent("figure") and not img.find_parent("figure").get_text(strip=True) else img).decompose()
    return got


# ---------------------------------------------------------------- styling

def stylesheet(info: dict, fonts: list[dict], font_url, epub: bool) -> str:
    st = info["styles"]
    base = st["p"]["size"] or 19
    fam = {f["family"] for f in fonts}

    def stack(s):
        generic = [f for f in first_families(s["family"]) if f in ("serif", "sans-serif", "system-ui", "-apple-system")]
        serif = "serif" if generic[:1] == ["serif"] else "sans-serif"
        first = first_families(s["family"])[0]
        if first in fam:
            return f'"{first}", {serif}'
        return serif if epub else s["family"].replace('"', "'")

    def rule(sel, s, lo=0.0, lh=None, extra=""):
        size = max(s["size"] / base, lo)
        ratio = lh or ((s["lh"] / s["size"]) if s["lh"] else 1.25)
        tt = f"text-transform:{s['tt']};" if s["tt"] not in ("none", "") else ""
        return (f"{sel}{{font-family:{stack(s)};font-size:{size:.3f}em;font-weight:{s['weight']};font-style:{s['style']};"
                f"line-height:{ratio:.3f};letter-spacing:{s['ls'] / s['size']:.3f}em;{tt}{extra}}}\n")

    css = ""
    for f in fonts:
        rng = f"unicode-range:{','.join(f'U+{a:X}-{b:X}' for a, b in f['ranges'])};" if f["ranges"] else ""
        css += (f"@font-face{{font-family:\"{f['family']}\";font-style:{f['style']};font-weight:{f['weight']};{rng}"
                f"src:url({font_url(f)})}}\n")
    body_lh = min(max((st["p"]["lh"] or 1.6 * base) / base, 1.5), 1.7)
    if not epub:
        css += f"@page{{size:{PAGE_W}mm {PAGE_H}mm;margin:{MARGIN}mm}}\n"
    css += "html,body{margin:0;padding:0;background:#fff;color:#000}\n"
    css += rule("body", dict(st["p"], size=base, tt="none"), lh=body_lh)
    if not epub:
        css += f"body{{font-size:{BODY_PT}pt}}\n"
    css += "*{color:#000}\np{margin:0 0 1em;orphans:2;widows:2}\n"
    css += "header{margin:0 0 1.5em;padding:0 0 .8em;border-bottom:1px solid #444}\n"
    css += rule("h1.title", st["title"], 1.5, extra="margin:0;text-align:left;")
    css += rule("p.subtitle", st["subtitle"] or dict(st["p"], size=base * 1.05), 1.0, 1.35, "margin:.55em 0 0;color:#333;")
    css += "p.byline{margin:.9em 0 0;font-size:.85em;line-height:1.4;color:#333}\np.byline *{color:#333}\n"
    for h in HEADINGS:
        css += rule(h, st[h], 1.0, 1.25, "margin:1.3em 0 .5em;break-after:avoid;page-break-after:avoid;break-inside:avoid;")
    css += "p.boldhead{break-after:avoid;page-break-after:avoid;break-inside:avoid}\n"
    css += "strong,b{font-weight:700}\nem,i{font-style:italic}\na{text-decoration:underline;text-decoration-thickness:.05em;text-underline-offset:.15em}\n"
    css += "h1 a,h2 a,h3 a,h4 a{text-decoration:none}\n"
    css += "blockquote{margin:1em 0;padding:0 0 0 1em;border-left:3px solid #000}\nblockquote>:last-child{margin-bottom:0}\n"
    css += ".pullquote{margin:1.2em 0;padding:.6em 1em;border-top:1px solid #000;border-bottom:1px solid #000;font-size:1.1em;text-align:center;break-inside:avoid}\n.pullquote>:last-child{margin:0}\n"
    css += "ul,ol{margin:0 0 1em;padding:0 0 0 1.5em}\nli{margin:0 0 .45em}\nli p{margin:0 0 .45em}\nli ul,li ol{margin:.45em 0 0}\n"
    css += "figure{margin:1.2em 0;text-align:center;break-inside:avoid;page-break-inside:avoid}\n"
    css += f"img{{max-width:100%;height:auto;{'' if epub else f'max-height:{MAX_IMG_MM}mm;width:auto;display:block;margin:0 auto'}}}\n"
    css += rule("figcaption", st["caption"], 0.8, 1.4, "margin:.5em 0 0;text-align:center;color:#333;break-before:avoid;")
    css += "figcaption *{color:#333}\n"
    css += "a.footnote-anchor{font-size:.7em;line-height:0;vertical-align:super;text-decoration:none;padding:0 .1em}\n"
    css += "sup,sub{font-size:.7em;line-height:0}\n"
    css += ".footnote{font-size:.85em;margin:0 0 .6em}\n.first-note{border-top:1px solid #444;margin-top:2em;padding-top:1em}\n"
    css += ".footnote-number{float:left;text-decoration:none;font-weight:700}\n.footnote-content{margin-left:1.8em}\n.footnote-content p{margin:0 0 .5em}\n"
    css += ".embed{font-size:.9em}\nhr{border:0;border-top:1px solid #444;margin:1.8em 20%}\n"
    css += "pre,code{font-family:Consolas,monospace;font-size:.85em}\npre{white-space:pre-wrap;border:1px solid #888;padding:.6em}\n"
    css += "table{border-collapse:collapse;font-size:.82em;line-height:1.35;margin:1em 0;width:100%}\ntd,th{border:1px solid #444;padding:.3em .5em;text-align:left;vertical-align:top}\ntr{break-inside:avoid}\n"
    css += "a,p,li,figcaption{overflow-wrap:break-word}\n"
    return css


def header_html(art: dict) -> str:
    e = html.escape
    when = ""
    if art["date"]:
        try:
            d = datetime.fromisoformat(art["date"].replace("Z", "+00:00"))
            when = f"{d:%b} {d.day}, {d.year}"
        except ValueError:
            pass
    site = f'<a href="{e(art["url"])}">{e(art["site"] or urlparse(art["url"]).netloc)}</a>'
    by = " · ".join(x for x in (f"<strong>{e(art['author'])}</strong>" if art["author"] else "", site, when) if x)
    sub = f'<p class="subtitle">{e(art["subtitle"])}</p>' if art["subtitle"] else ""
    note = f'<p class="byline"><strong>Incomplete:</strong> {e(art["partial"])}</p>' if art.get("partial") else ""
    return f'<header><h1 class="title">{e(art["title"])}</h1>{sub}<p class="byline">{by}</p>{note}</header>'


# ---------------------------------------------------------------- PDF

def data_uri(data: bytes, mime: str) -> str:
    return f"data:{mime};base64,{base64.b64encode(data).decode()}"


def make_pdf(browser, info, art, fonts, images, out: Path) -> None:
    css = stylesheet(info, fonts, lambda f: data_uri(f["data"], f"font/{f['ext']}"), False)
    soup = art["soup"]
    # Lay out with tiny stand-ins of the right size; printing many full images over and over crashes Chrome.
    dot = io.BytesIO()
    Image.new("L", (4, 4), 128).save(dot, "PNG")
    real = []
    for i, img in enumerate(soup.find_all("img")):
        data, _ = images[img["src"]]
        real.append(data_uri(data, "image/jpeg" if data[:2] == b"\xff\xd8" else "image/png"))
        img["src"], img["id"] = data_uri(dot.getvalue(), "image/png"), f"im{i}"
    inner = soup.find(id="art").decode_contents()
    doc = (f'<!DOCTYPE html><html lang="{html.escape(art["lang"])}"><head><meta charset="utf-8"><title>{html.escape(art["title"])}</title>'
           f"<style>{css}</style></head><body>{header_html(art)}<main>{inner}</main></body></html>")
    page = browser.new_page(viewport={"width": round((PAGE_W - 2 * MARGIN) * PX_PER_MM), "height": 800})
    page.set_content(doc, wait_until="load")
    page.evaluate("""async maxH => { await document.fonts.ready;
        for (const i of document.images) {
            const w = +i.dataset.w, h = +i.dataset.h, box = i.parentElement.clientWidth || document.body.clientWidth;
            const k = Math.min(1, box / w, maxH / h);
            i.style.width = w * k + 'px'; i.style.height = h * k + 'px';
        } }""", MAX_IMG_MM * PX_PER_MM)

    def render():
        return page.pdf(prefer_css_page_size=True, print_background=True, outline=True, tagged=True)

    # An image that does not fit moves to the next page and leaves a hole. Fill it by letting the text that
    # follows run ahead of the image, or by shrinking the image slightly.
    pdf, moves, given_up = render(), {}, set()
    for _ in range(60):
        hole = next((h for h in find_gaps(pdf) if h["img"] is not None and h["img"] not in given_up), None)
        if not hole:
            break
        k, n = hole["img"], moves.get(hole["img"], 0)
        r = page.evaluate("""([k, free, n]) => {
            const img = document.getElementById('im' + k), fig = img.closest('figure') || img;
            const ih = img.getBoundingClientRect().height, fh = fig.getBoundingClientRect().height;
            const prev = fig.previousElementSibling;
            const isHead = e => e && (/^H[1-6]$/.test(e.tagName) || e.classList.contains('boldhead'));
            const room = free - (fh - ih) - 24 - (isHead(prev) ? prev.getBoundingClientRect().height + 30 : 0);
            const shrink = min => { if (room < min * ih) return false; const k = Math.min(1, room / ih);
                img.style.width = img.getBoundingClientRect().width * k + 'px'; img.style.height = ih * k + 'px'; return true };
            if (shrink(0.8)) return 'shrunk';
            const next = fig.nextElementSibling;
            if (n < 4 && next && ['P', 'UL', 'OL', 'BLOCKQUOTE'].includes(next.tagName) && !isHead(next)) { next.after(fig); return 'moved' }
            return shrink(0.55) ? 'shrunk' : 'stuck' }""", [k, hole["free"] / PT_PER_MM * PX_PER_MM, n])
        if r == "moved":
            moves[k] = n + 1
        else:
            given_up.add(k)
        pdf = render()
    bad = page.evaluate("""async real => { for (const [n, src] of real.entries()) document.getElementById('im' + n).src = src;
        await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
        return [...document.images].filter(i => !i.naturalWidth).length }""", real)
    if bad:
        warn(f"{bad} image(s) did not load into the PDF.")
    pdf = render()
    page.close()
    out.write_bytes(pdf)
    check_pdf(pdf, art, len(images), sum(1 for _ in soup.find_all("img")))


def content_boxes(pg):
    """(top, bottom) of text lines and images, in points."""
    text = [(l["bbox"][1], l["bbox"][3]) for b in pg.get_text("dict")["blocks"] if b["type"] == 0
            for l in b["lines"] if "".join(s["text"] for s in l["spans"]).strip()]
    imgs = [(i["bbox"][1], i["bbox"][3]) for i in pg.get_image_info()]
    return text, sorted(imgs)


def find_gaps(pdf: bytes) -> list[dict]:
    doc = fitz.open(stream=pdf, filetype="pdf")
    pages = [content_boxes(p) for p in doc]
    foot, out, seen = (PAGE_H - MARGIN) * PT_PER_MM, [], 0
    for i in range(len(pages) - 1):
        text, imgs = pages[i]
        seen += len(imgs)
        free = foot - max([b for _, b in text + imgs] or [MARGIN * PT_PER_MM])
        if free < GAP_MM * PT_PER_MM:
            continue
        ntext, nimgs = pages[i + 1]
        # The image that caused it is first on the next page, or comes right after a heading there.
        top = nimgs[0][0] if nimgs else None
        caused = nimgs and sum(1 for _, b in ntext if b <= top + 2) <= 3
        out.append({"page": i + 1, "free": free, "img": seen if caused else None})
    return out


def check_pdf(pdf: bytes, art, n_images: int, n_expected: int) -> None:
    doc = fitz.open(stream=pdf, filetype="pdf")
    fonts = {(f[3].split("+")[-1], f[2], f[1]) for p in doc for f in p.get_fonts(full=True)}
    print(f"PDF: {len(doc)} pages, {doc[0].rect.width / PT_PER_MM:.0f} x {doc[0].rect.height / PT_PER_MM:.0f} mm")
    print("Fonts: " + ", ".join(sorted({n for n, _, _ in fonts})))
    for name, kind, ext in fonts:
        if ext == "n/a" and kind != "Type3":
            warn(f"Font {name} is not embedded.")
    drawn = sum(len(p.get_image_info()) for p in doc)
    if drawn < n_expected:
        warn(f"Only {drawn} of {n_expected} images are in the PDF.")
    for g in find_gaps(pdf):
        warn(f"Page {g['page']} ends with {g['free'] / PT_PER_MM:.0f} mm of blank space.")


# ---------------------------------------------------------------- EPUB

def make_epub(info, art, fonts, images, out: Path) -> None:
    css = stylesheet(info, fonts, lambda f: f"fonts/{f['name']}", True)
    soup, e = art["soup"], html.escape
    toc = []
    for i, h in enumerate(soup.select("#art > h1, #art > h2, #art > h3, #art > .boldhead")):
        h["id"] = h.get("id") or f"sec{i}"
        toc.append((h["id"], h.get_text(" ", strip=True)))
    for img in soup.find_all("img"):
        img["src"] = "images/" + img["src"]
        for k in ("data-width", "data-height", "data-w", "data-h"):
            del img[k]
        img["alt"] = img.get("alt") or ""
    for i, el in enumerate(soup.find_all(id=True)):  # ids must be valid XML names and unique
        if not re.match(r"[A-Za-z_]", el["id"]):
            el["id"] = f"x{el['id']}"
    from lxml import etree, html as lhtml
    frag = lhtml.fragment_fromstring(header_html(art) + soup.find(id="art").decode_contents(), create_parent="div")
    inner = etree.tostring(frag, encoding="unicode", method="xml")
    lang, uid = e(art["lang"]), str(uuid.uuid5(uuid.NAMESPACE_URL, art["url"]))
    head = '<?xml version="1.0" encoding="utf-8"?>\n'
    xhtml = (f'{head}<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="{lang}" xml:lang="{lang}">'
             '<head><title>{t}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>{b}</body></html>')
    items = [(id_, t) for id_, t in toc] or []
    top = f'<li><a href="article.xhtml">{e(art["title"])}</a></li>'
    nav = '<nav epub:type="toc"><h1>Contents</h1><ol>' + top + "".join(f'<li><a href="article.xhtml#{e(i)}">{e(t)}</a></li>' for i, t in items) + "</ol></nav>"
    ncx_pts = "".join(f'<navPoint id="n{n}" playOrder="{n}"><navLabel><text>{e(t)}</text></navLabel><content src="article.xhtml{a}"/></navPoint>'
                      for n, (a, t) in enumerate([("", art["title"])] + [("#" + i, t) for i, t in items], 1))
    ncx = (f'{head}<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="urn:uuid:{uid}"/></head>'
           f'<docTitle><text>{e(art["title"])}</text></docTitle><navMap>{ncx_pts}</navMap></ncx>')
    files = {f["name"]: f for f in fonts}
    man = "".join(f'<item id="f{i}" href="fonts/{n}" media-type="font/{f["ext"]}"/>' for i, (n, f) in enumerate(files.items()))
    man += "".join(f'<item id="i{i}" href="images/{n}" media-type="image/{"jpeg" if n.endswith("jpg") else "png"}"/>' for i, n in enumerate(images))
    opf = (f'{head}<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="{lang}"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/">'
           f'<dc:identifier id="id">urn:uuid:{uid}</dc:identifier><dc:title>{e(art["title"])}</dc:title><dc:language>{lang}</dc:language>'
           + (f'<dc:creator>{e(art["author"])}</dc:creator>' if art["author"] else "") + f'<dc:source>{e(art["url"])}</dc:source>'
           f'<meta property="dcterms:modified">{datetime.now(timezone.utc):%Y-%m-%dT%H:%M:%SZ}</meta></metadata><manifest>'
           '<item id="a" href="article.xhtml" media-type="application/xhtml+xml"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>'
           f'<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="c" href="style.css" media-type="text/css"/>{man}</manifest>'
           '<spine toc="ncx"><itemref idref="a"/></spine></package>')
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(zipfile.ZipInfo("mimetype"), "application/epub+zip", zipfile.ZIP_STORED)
        z.writestr("META-INF/container.xml", head + '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles>'
                   '<rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
        z.writestr("OEBPS/content.opf", opf)
        z.writestr("OEBPS/toc.ncx", ncx)
        z.writestr("OEBPS/nav.xhtml", xhtml.replace("{t}", "Contents").replace("{b}", nav))
        z.writestr("OEBPS/article.xhtml", xhtml.replace("{t}", e(art["title"])).replace("{b}", inner))
        z.writestr("OEBPS/style.css", css)
        for n, f in files.items():
            z.writestr(f"OEBPS/fonts/{n}", f["data"])
        for n, (data, _) in images.items():
            z.writestr(f"OEBPS/images/{n}", data)
    print(f"EPUB: {len(images)} images, {len(files)} font files ({', '.join(sorted({f['family'] for f in fonts})) or 'none'})")


# ---------------------------------------------------------------- upload

def rmapi(*args) -> subprocess.CompletedProcess:
    exe = os.environ.get("RMAPI") or shutil.which("rmapi") or str(Path.home() / ".local" / "bin" / "rmapi.exe")
    if not Path(exe).exists():
        raise RuntimeError("rmapi is not installed. See README.md.")
    if not Path(RMAPI_CONFIG).exists():
        raise RuntimeError("rmapi is not logged in yet. Run `rmapi ls` once and enter the one-time code from "
                           "https://my.remarkable.com/device/browser/connect")
    return subprocess.run([exe, *args], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300,
                          stdin=subprocess.DEVNULL, env=os.environ | {"RMAPI_CONFIG": RMAPI_CONFIG})


def entries(folder: str) -> dict[str, str]:
    """Names and types directly inside a reMarkable folder."""
    r = rmapi("ls", "--json", folder)
    if r.returncode or "[" not in r.stdout:
        raise RuntimeError(f"Could not list {folder} on the reMarkable: " + (r.stderr or r.stdout).strip()[-300:])
    return {n["name"]: n["type"] for n in json.loads(r.stdout[r.stdout.index("["):]) or []}


def ensure_folder(folder: str) -> None:
    at = "/"
    for part in [x for x in folder.split("/") if x]:
        here = at.rstrip("/") + "/" + part
        if entries(at).get(part) != "CollectionType":
            r = rmapi("mkdir", here)
            if r.returncode:
                raise RuntimeError(f"Could not create {here}: " + (r.stderr or r.stdout).strip()[-300:])
        at = here


def upload(path: Path, folder: str) -> None:
    ensure_folder(folder)
    if path.stem in entries(folder):
        raise RuntimeError(f"'{path.stem}' is already in {folder} on the reMarkable. Nothing was changed; use --name to upload under another name.")
    r = rmapi("put", str(path), folder)  # never --force, which would replace a document
    if r.returncode:
        raise RuntimeError("Upload failed: " + (r.stderr or r.stdout).strip()[-300:])
    if path.stem not in entries(folder):
        raise RuntimeError("rmapi reported success, but the file is not in the listing.")
    print(f"On the reMarkable, in {folder}: {path.stem}")


def safe_name(s: str) -> str:
    s = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', " ", s)
    return re.sub(r"\s+", " ", s).strip(" .")[:120]


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="Make an e-ink friendly PDF or EPUB from an article link and upload it to a reMarkable.")
    ap.add_argument("url")
    ap.add_argument("--epub", action="store_true", help="make an EPUB instead of a PDF")
    ap.add_argument("--no-upload", action="store_true", help="only make the file")
    ap.add_argument("--partial", action="store_true", help="upload even if the article is paywalled or cut off")
    ap.add_argument("--folder", default="/", help="reMarkable folder, made if missing; {author} becomes the first author (default: top level)")
    ap.add_argument("--name", help="document name (default: the article's title)")
    ap.add_argument("--out", type=Path, default=Path.home() / "Downloads" / "article-to-remarkable", help="folder for the file")
    a = ap.parse_args()
    url = a.url if re.match(r"https?://", a.url) else "https://" + a.url

    with sync_playwright() as p:
        browser = launch(p)
        info = load(browser, url)
        art = read_article(info)
        fonts = build_fonts(browser, info, art["soup"].get_text() + art["title"] + art["subtitle"] + art["author"])
        images = fetch_images(browser, art, info["url"])
        name = safe_name(a.name or art["title"]) or "Article"
        a.out.mkdir(parents=True, exist_ok=True)
        out = a.out / f"{name}.{'epub' if a.epub else 'pdf'}"
        print(f"{art['title']} / {art['author']} / {art['words']} words / {len(images)} images")
        if a.epub:
            make_epub(info, art, fonts, images, out)
        else:
            make_pdf(browser, info, art, fonts, images, out)
        browser.close()
    print(f"Saved {out} ({out.stat().st_size / 1024:.0f} KB)")
    if a.no_upload:
        return 0
    if art.get("partial") and not a.partial:
        print("Not uploaded, because the article is incomplete. Add --partial to upload it anyway.", file=sys.stderr)
        return 2
    try:
        upload(out, "/" + a.folder.replace("{author}", safe_name(art["author"].split(", ")[0]) or "Unknown").strip("/"))
    except (RuntimeError, subprocess.TimeoutExpired, ValueError) as e:
        print(f"NOT UPLOADED: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

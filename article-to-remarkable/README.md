# article-to-remarkable

Turns an article link into a PDF made for e-ink (or an EPUB) and puts it on a reMarkable. Built for Substack; other sites work with a simpler text extractor.

## Run

    uv run article_to_remarkable.py https://example.substack.com/p/some-post

| Option | What it does |
|---|---|
| `--epub` | Make an EPUB with the same fonts and styling instead of a PDF |
| `--no-upload` | Only make the file |
| `--folder "/Substack/{author}"` | Upload into this folder, made if missing (default: top level) |
| `--name "..."` | Use another document name |
| `--partial` | Upload even if the article is paywalled or cut off |
| `--out DIR` | Where to save the file (default: `Downloads/article-to-remarkable`) |

## Set up once

1. Install [uv](https://docs.astral.sh/uv/) and Chrome or Edge. uv installs the Python packages on the first run.
2. Download [rmapi](https://github.com/ddvk/rmapi/releases) and put it on your PATH.
3. Log in: run `rmapi ls` and type the one-time code from <https://my.remarkable.com/device/browser/connect>.

rmapi keeps its login token in `~/.rmapi` (or wherever `RMAPI_CONFIG` points), outside this repo. Never commit it.

## What it does

- Reads the title, subtitle, author, text and images. Drops subscribe boxes, buttons and comments.
- Measures the fonts and sizes on the page and embeds those fonts. If a site uses a system font (many Substacks do for titles), it says so and uses the PC's equivalent.
- PDF: 157 x 210 mm pages, 14 mm margins, 12.5 pt body text, black on white. Headings stay with their text and images are never split. To avoid big gaps, an image may move a paragraph or so later, or shrink a little.
- Never overwrites or deletes anything on the reMarkable. If the name is taken, it stops. After uploading it lists the folder to confirm.

## Warnings

It warns if an article is paywalled or cut off, an image or font failed, or a page has a large blank space. Incomplete articles are saved but not uploaded unless you add `--partial`. It reads pages signed out, so posts you pay for count as paywalled.

Exit codes: 0 done, 1 failed, 2 made but not uploaded because it is incomplete.

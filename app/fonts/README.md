# Kangabooh brand fonts (self-hosted)

The app's two brand typefaces are served from this folder, so no font request ever leaves the site and the
whole branded experience works offline (the service worker saves them at install). Approved by the owner on
30 Nov 2026 (decision register: fonts approved to obtain and self-host from legitimate sources).

| Family | Use | Licence | File here | Size |
| --- | --- | --- | --- | --- |
| Figtree 2.002 (Erik Kennedy) | body and UI (`--kb-ui`) | SIL Open Font License 1.1, see `figtree/OFL.txt` | `figtree/figtree-latin-var.woff2` | 21 KB |
| Bricolage Grotesque 1.001 (Mathieu Triay) | headings (`--kb-display`) | SIL Open Font License 1.1, see `bricolage-grotesque/OFL.txt` | `bricolage-grotesque/bricolage-grotesque-latin-var.woff2` | 79 KB |

Each licence file is copied unchanged from the official source. The OFL allows bundling, subsetting and
redistribution with software; the fonts are not sold on their own. Neither family uses a Reserved Font Name,
so the subset files keep their family names.

## Sources (official upstream only)

Downloaded on 30 Nov 2026 from the Google Fonts repository (`github.com/google/fonts`, branch `main`), which
mirrors the foundries' own releases:

- Figtree: `https://raw.githubusercontent.com/google/fonts/main/ofl/figtree/Figtree%5Bwght%5D.ttf`
  and `.../ofl/figtree/OFL.txt`. Last change to that folder: google/fonts commit `a60a77e14f28abd4ef243a1b5dfc48df0cec5205`.
  Upstream: https://github.com/erikdkennedy/figtree (commit `032dfa7fe219ef3a02890d6d3add84eacc9aebfe`, per `METADATA.pb`).
  SHA-256 of the downloaded TTF: `26ad3db9b31ff7dde67a91ff515d022d2f495cd506590699cf264f0bfe6fb714`.
- Bricolage Grotesque: `https://raw.githubusercontent.com/google/fonts/main/ofl/bricolagegrotesque/BricolageGrotesque%5Bopsz%2Cwdth%2Cwght%5D.ttf`
  and `.../ofl/bricolagegrotesque/OFL.txt`. Last change to that folder: google/fonts commit `6ce172f74aa355ea43eb964fa4a91570a4d3064d`.
  Upstream: https://github.com/ateliertriay/bricolage (commit `84745e5b96261ae5f8c6c856e262fe78d1d6efdd`, per `METADATA.pb`).
  SHA-256 of the downloaded TTF: `413e7357809ddd12fd80a96a8a396de0e401638d4acd3cb3e37532f0472ac682`.

## How the files were made (fontTools 4.55.0 with brotli)

Same axes the app requested from Google Fonts before (Figtree 400–800; Bricolage optical size 12–96 and
weight 600–800, normal width), Latin subset (Google's "latin" range plus ₹ and arrows):

```
U="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+20B9,U+2122,U+2190-2199,U+2212,U+2215,U+FEFF,U+FFFD"
fonttools varLib.instancer "Figtree[wght].ttf" wght=400:800 -o fig.ttf
pyftsubset fig.ttf --unicodes="$U" --layout-features='*' --flavor=woff2 --output-file=figtree-latin-var.woff2
fonttools varLib.instancer "BricolageGrotesque[opsz,wdth,wght].ttf" opsz=12:96 wght=600:800 wdth=100 -o bri.ttf
pyftsubset bri.ttf --unicodes="$U" --layout-features='*' --flavor=woff2 --output-file=bricolage-grotesque-latin-var.woff2
```

## Hindi (Devanagari)

Neither family has Devanagari glyphs, so Hindi text uses the phone's own Devanagari font (Noto Sans
Devanagari on Android, Kohinoor Devanagari on iPhone), reached through `system-ui` in the font stacks in `kangaboo.css`
("GLOBAL LAYER", section G1), exactly as before self-hosting. No Devanagari font is downloaded.

## Updating

Add the new file under a new name (or bump the `?v=` in `index.html` and `kangaboo.css`), update this table,
and bump `CACHE` in `sw.js`.

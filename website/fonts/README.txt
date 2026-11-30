Self-hosted web fonts for the Kangabooh website
==============================================

The website uses the same two open-source typefaces as the Kangabooh app. Both are licensed under the
SIL Open Font License, Version 1.1 (no Reserved Font Name is declared). The OFL allows the fonts to be
used, bundled and redistributed with a website, provided the licence text travels with them; it is
kept here next to the files.

Files (downloaded 30 November 2026, unmodified, from the official Google Fonts service, which serves
these subsets of the upstream releases; requested CSS:
https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Figtree:wght@400..800&display=swap)

  bricolage-grotesque-latin.woff2      https://fonts.gstatic.com/s/bricolagegrotesque/v9/3y9K6as8bTXq_nANBjzKo3IeZx8z6up5BeSl9D4dj_x9PpZBMlGIInHWVyNJ.woff2
  bricolage-grotesque-latin-ext.woff2  https://fonts.gstatic.com/s/bricolagegrotesque/v9/3y9K6as8bTXq_nANBjzKo3IeZx8z6up5BeSl9D4dj_x9PpZBMlGGInHWVyNJtvI.woff2
  figtree-latin.woff2                  https://fonts.gstatic.com/s/figtree/v9/_Xms-HUzqDCFdgfMm4S9DaRvzig.woff2
  figtree-latin-ext.woff2              https://fonts.gstatic.com/s/figtree/v9/_Xms-HUzqDCFdgfMm4q9DaRvziissg.woff2

Licence texts (from the official google/fonts repository on GitHub):
  OFL-BricolageGrotesque.txt  https://raw.githubusercontent.com/google/fonts/main/ofl/bricolagegrotesque/OFL.txt
  OFL-Figtree.txt             https://raw.githubusercontent.com/google/fonts/main/ofl/figtree/OFL.txt

Upstream projects:
  Bricolage Grotesque  https://github.com/ateliertriay/bricolage   (Copyright 2022 The Bricolage Grotesque Project Authors)
  Figtree              https://github.com/erikdkennedy/figtree     (Copyright 2022 The Figtree Project Authors)

The @font-face rules are at the top of ../tokens.css. The two latin files are preloaded in every page's <head>.
To update: request the CSS URL above with a current browser user agent, download the latin and latin-ext
files it lists, and replace these files (keep the names, or update tokens.css and _src/build.py).

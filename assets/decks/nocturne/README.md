# RWS Nocturne
This deck uses Pamela Colman Smith's original public-domain Rider–Waite–Smith illustrations. It preserves the original drawing, labels and symbols, with a deterministic hue-selective color grade and decorative frame. No generative artwork was added.
All 78 WebP files are indexed by the canonical card filenames. See manifest.json for source URLs (the original Wikimedia scans were also available from the sixseeds/tarot-api public-domain mirror). The source art is not affiliated with a modern commercial RWS edition.
To reproduce from a folder of source JPGs named as in the manifest, use Node.js and ImageMagick 7:
```sh
node tools/render-nocturne.cjs originals assets/decks
```
The existing application selects Original or Nocturne using deck-aesthetics.js. The selection is presentation-only and is not part of the reading/session state.

# People talking — sound credits

The **🗣️ people talking** option in the projector's sound dropdown shuffles recordings of people talking in public places: markets, cafes, restaurants, bars, streets, plazas, stations, parks, beaches, festivals, malls and similar crowds. The curated list lives in `data/people_talking.json`. Only licenses that allow reuse on a public site without a non-commercial or no-derivatives restriction were included: **CC0**, **Public Domain Mark**, **Public Domain**, **CC BY**, and **CC BY-SA**. CC BY-NC and CC BY-ND items were skipped.

Each playing clip shows `title · creator · license` and links to the item page (Internet Archive details or Wikimedia Commons file page).

## Free services used

- **Internet Archive / radio aporee** — most of the pool. Clips are streamed at play time from `https://archive.org/download/<id>/<file>.mp3`. African market recordings were listed first; later entries add cafes, restaurants, bars, streets, plazas, stations, parks, beaches, festivals and malls. See each item's `details` URL in `data/people_talking.json`.
- **Wikimedia Commons** — a few Public Domain field recordings streamed from `upload.wikimedia.org` (restaurant and mall ambience). File pages are linked from each clip's `details` URL.

These were checked and **not** used (no keyless public access, or no reusable-license direct stream):

- **Openverse audio API** (`api.openverse.org/v1/audio/`) returned HTTP 401 Unauthorized without a registered API key.
- **Freesound** and similar libraries need an API key, so they were not queried.
- **BBC RemArc** was skipped.

A clip was recorded but **not** included because a 15-second volume check was near-silent: `aporee_15016_17500` (Body Oil Man, Tenderloin, San Francisco; mean −48.2 dB, 24 s). Temple interviews and similar non-crowd recordings (including `aporee_23572_27406`) were also skipped.

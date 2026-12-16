# Well Connected

A helper for the NYT Connections puzzle: sort the day's 16 words into groups
by colour, with a scratchpad and dictionary lookups. Play at
https://well-connected.boneski.dev/.

## How it runs

The repository lives on Forgejo (`jeames/well-connected`); GitHub is a
secondary remote. `.forgejo/workflows/site.yml` does everything:

- Twice a day (12:10 and 00:10 UTC) the `scrape` job opens the puzzle in
  headless Chromium (`main.py`, `scrape.py`), writes `archive/<date>.json` and
  pushes it. The second run is a retry and does nothing once the day is saved.
- The `deploy` job then publishes `index.html`, `app.js`, `styles.css` and
  `archive/` to Cloudflare Workers with Wrangler. A push to `main` deploys
  without scraping.
- The deploy checks that `https://well-connected.boneski.dev/commit.txt`
  serves the deployed commit. Roll back with `npx wrangler rollback`.

A failed scrape uploads the page's screenshot and HTML (`debug/`) as a job
artifact.

## Run locally

    uv sync && uv run python main.py   # scrape today's puzzle into archive/
    python3 -m http.server             # then open http://localhost:8000

## The old address

https://jeamesbone.github.io/well-connected/ serves only `stub/index.html`
(published by `.github/workflows/pages.yml`). It hands the saved puzzles kept
in that address's browser storage to the new address in the link, and
`importSave()` in `app.js` takes any day not already saved there.
`node tools/test-handover.js` checks both halves.

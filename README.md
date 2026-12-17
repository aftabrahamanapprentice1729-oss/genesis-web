# PROJECT GENESIS — Research Preview v0.1

The Cognitive Observatory provides a scientific archive, bounded browser experiments and a separately launched loopback integration with the original Python research.

Created and authored by **Mir Aftab Rahaman (Jackwardveni)**. Academic affiliation is listed for biographical context: B.Tech Artificial Intelligence, IIT Gandhinagar.

© 2026 Mir Aftab Rahaman (Jackwardveni). Original software source is [MIT licensed](LICENSE). The original research data, results, documentation, checkpoint-derived assets, parity fixtures, artwork, and architecture diagrams in this website release are [CC BY 4.0](public/licenses/project-cc-by-4.0.txt). Third-party materials retain their [own notices](public/licenses/).

## Quick start

Install Node.js 24 and pnpm 11.25.0. In this directory:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the address printed by Vite. The browser workbench, archived experiments and benchmark work with the data included in this local checkout. Use **Laboratory → Think** to learn relay transitions, present a delayed cue, choose a new goal, inspect both planners, and compare prediction with execution.

## Original local Python engine

Keep the frozen research checkout at `../Genesis` or supply its path as the final argument. Use the Python 3.14.10 and NumPy 2.5.5 environment pinned by RELEASE-0001. For the default Vite origin, start this in a second terminal:

```sh
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1 \
  ../Genesis/.venv/bin/python -m local_engine.server ../Genesis
```

The service binds to `127.0.0.1:8765`. Choose **Local Python · native frames** in the workbench. The EDEN sandbox and the Dream/Initiative local protocol reruns also use this service. To use a different local frontend port, provide its exact `--origin` such as `http://127.0.0.1:4173`. The website keeps the browser session and downloads on the client. The service validates bounded complete requests and holds the verified checkpoint adapters in memory.

## Test and preview production

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
node scripts/serve-production.mjs
node scripts/measure.mjs
```

The production server models GitHub Pages at `http://127.0.0.1:4173/genesis-web/`. Use `GENESIS_TEST_LOCAL=1 pnpm test:browser` with the Python service configured for port 4173 to include the original-engine browser checks. Browser screenshots can be regenerated with `node scripts/capture.mjs` while the dev server is running. The capture script also regenerates application and social assets. Refresh their candidate fingerprints afterward.

## Refresh research inputs

Run from this repository. Each recording comes from the handoff index, and the exporter only accepts known checkpoint identities from the frozen local research configuration.

```sh
python scripts/import_handoff.py ../Genesis
python scripts/extract_study_notes.py ../Genesis
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1 \
  ../Genesis/.venv/bin/python scripts/export_models.py ../Genesis
python scripts/review_public.py
node scripts/verify_public.mjs
pnpm test
```

## Maintenance

- Add architecture records in the research handoff and pair them with native-path explanations in `src/data/architectures.js`.
- Add experiment metadata and recordings through the handoff contract, then update the release-specific import count and provenance assertion if the frozen release changes.
- Keep visualization adapters in `src/laboratories/Recorded.jsx`. Preserve sample axes, units, stride and null values. Add a plain-text or table alternative when the figure carries essential evidence.
- Add a book chapter in `src/app/Book.jsx` with sources, variable definitions and a related experiment where available.
- Add new benchmark cohorts or exploratory comparisons as new objects. Preserve the GCB-1 definition, source hashes, individual grouping and frozen result rows.
- Use a known local commit or a reviewed release tag to restore the application configuration and its matching data. Reinstall from its lockfile, then run the parity tests and build.
- See [Feature matrix](FEATURE_MATRIX.md), [Numerical parity](SCIENTIFIC_PARITY.md), [Progress](WEBSITE_PROGRESS.md), and [Deployment checklist](DEPLOYMENT_CHECKLIST.md) for scope and release status.

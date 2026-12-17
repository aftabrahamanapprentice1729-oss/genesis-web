# WEB-0001 verification

| Check | Result |
|---|---|
| Clean source archive | Frozen-lockfile install, verified public asset manifest, production build and all 10 Chromium cases passed in a fresh git archive |
| Website scientific tests | 12 passed. Nine cross-runtime relay cases and three bounded scientific/data checks |
| Chromium production suite | 10 cases, including the loopback original Python checks, two appearance themes, accessibility rules, errors and cancellation |
| Frozen cognition regression after quarantine | 36 passed, 0 skipped, 12.750 seconds |
| Quarantine inventory | All 32 entries matched exact destination trees, sizes and SHA-256 with original locations absent |
| Loopback request checks | Wrong origin returned 403 and unsupported architecture returned 400 |
| Production test path | HTTP 200 at `/genesis-web/`, with refresh-safe hash links and separate worker paths |
| Static candidate inventory | 55 enumerated files with exact hashes, 16,794,162 bytes |
| Accessibility | Automated WCAG 2.0/2.1 A/AA checks reported no violations for Overview and Think in both themes. This is scoped automated coverage |

The validated checkpoint export reproduced the exact relay, evaluator and parity-fixture fingerprints.

The archived regression used every documented run variable in the research `RELEASE_VALIDATION.md` and the original Python 3.14.10 / NumPy 2.5.5 environment. The tests consumed archived runs. They did not write historical outputs.

## Browser measurements

One headless Chromium run per page, new browser context, local uncompressed static server. The measured widths were 1366 px desktop and 390 px mobile. No load failures, JavaScript errors or horizontal document overflow were observed.

| Page | Largest contentful paint | Transfer | Requests |
|---|---:|---:|---:|
| Overview desktop | 276 ms | 391,421 bytes | 9 |
| Overview mobile | 112 ms | 391,421 bytes | 9 |
| Relay Workbench desktop | 412 ms | 911,027 bytes | 9 |

The maximum-horizon workbench measurement was 22.10 ms inside the worker for the two fitted models and branch results. Each model evaluates 510 prefixes at horizon eight. This is a local headless measurement, not hosted network performance. Details and reproducible commands are in `docs/performance.json` and the README.

## Screenshots

- `screenshots/overview-porcelain.png` · 1366 px desktop
- `screenshots/overview-mobile.png` · 390 px mobile
- `screenshots/workbench-obsidian.png` · 1366 px dark theme, computed plans
- `screenshots/benchmark-tablet.png` · 768 px benchmark table
- `screenshots/genesis-book.png` · 1366 px math rendering

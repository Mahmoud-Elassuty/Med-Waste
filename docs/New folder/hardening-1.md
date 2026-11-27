# Hardening 1 — performance and docs

## Starting point

- Branch: `hardening-1-performance-docs`, created from updated local `main` at `b4ae46f` after merging the finished public Contact/About/manifest-verification work.
- Working tree was clean after the branch was created.
- Baseline production bundle: Vite 7.3.8 transformed 1,011 modules. The entry chunk was 625.65 kB (188.35 kB gzip), above the requested 250 kB entry budget. The next largest JavaScript chunks were React at 141.13 kB (48.20 kB gzip) and the shared `index-DLdv-cz4.js` at 95.27 kB (25.17 kB gzip). CSS was 106.45 kB (26.23 kB gzip).
- Baseline command note: `npm run build` first hit a sandbox `spawn EPERM`; the elevated retry then failed while TypeScript emitted an existing shared test artifact (`TS5033`/`UNKNOWN`). Running Vite directly succeeded and produced the bundle measurements above. This will be investigated during final validation.

## Progress

Implementation and validation notes will be added here as each workstream is completed.

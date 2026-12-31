---
name: onboarding-providers
description: Researches, rates, and adds new AI providers, coding tools, gateways, apps, compute hosts, or cloud sandboxes to The Fine Print (PrivacyWatch), or rechecks existing profiles end to end. Use when adding one or more providers, introducing a new category, splitting a product into multiple surfaces, or running a policy recheck. Not for UI-only styling changes or watcher Worker code edits.
argument-hint: "add <provider names or URLs> | recheck <provider-id>"
---

# Onboarding Providers

Add new provider profiles or recheck existing ones in The Fine Print (`providers.json`, `dossiers/*.json`, `scripts/lib/*-review.json`, logos, OG cards, API/docs, and tests) using verified primary legal sources.

## Before you start

1. Read `AGENTS.md`, `providers.schema.json`, `dossier.schema.json`, and `scripts/lib/v2-fields.mjs`. Derive current counts, categories, and rating totals from `providers.json` rather than assuming numbers from older releases.
2. Check whether the candidate is already covered or needs a multi-surface split (for example free vs. paid, personal vs. commercial, hosted cloud vs. local BYOK). Read `reference/research-and-rating-rules.md` for the three-part inclusion test, `clientOnly` rules, rating precedents, and evidence-confidence rules.
3. For 1–5 providers, work directly in the primary thread. For 6+ providers, read `reference/batch-orchestration.md` and use the two-wave parallel `Task` subagent pattern (Wave 1: staged `providers.json` rows under `.amp/in/orb-backup/`; Wave 2: disjoint `dossiers/{id}.json` files).
4. Never push to `main` or merge a PR without explicit user approval. Local edits, validation, tests, builds, and pushing to a feature branch / open PR are fine when requested.

## End-to-end workflow

### 1. Discover and extract primary sources

1. Load `using-executor`, `executor/bloodrunner/bloodrunner`, and `executor/bloodrunner/bloodrunner-policy`. Call `tools.bloodrunner.overview` first and stop if `snapshot.status !== "ready"` or `errors` is non-empty.
2. Discover official legal URLs (Terms of Service, Privacy Policy, DPA, Subprocessors, Trust Center, Security/ZDR/Retention/Regions docs). When a provider is also tracked in `thelaggingway/sandbox-guide`, inspect its profile for official URLs and company facts, then re-verify every legal claim against live pages.
3. Fetch legal pages and PDFs via `tools.bloodrunner.batch` with `mainOnly: "false"`, `extractHeadings: true`, `links: true`, targeted `searchPatterns`, and `concurrency: 3–4`. For giant documents (>40K chars), use `headings` and `searchMatches` offsets to fetch exact chunks with `chunkOffset` and `maxChars: 5000`.
4. Verify every extract before trusting it: require `complete === true`, `item.ok === true`, `item.qualityState === "verified"`, `item.originStatus < 400`, and real policy body text (not nav chrome, login gates, or soft-404 shells). If a page returns `403`/`challenge`, fall back to Executor TinyFish Fetch or Context.dev rather than treating it as dead or silent.
5. Never commit full-text third-party policy captures to Git. Keep scratch captures and helper scripts under `.amp/in/orb-backup/`.

### 2. Rate and structure the data

Follow `reference/research-and-rating-rules.md` to assign:

- **Functional category:** `coding`, `inference`, `gateways`, `apps`, `compute`, or `sandboxes`. If adding a new category, update every category list in `reference/file-checklist.md`.
- **Rating:** `clean`, `guarded`, `caution`, `high-risk`, or `unverified` (never invent a 6th rating such as `provider-dependent`; use `clientOnly: true` for configurable local/BYOK clients rated in isolation assuming upstream ZDR).
- **Structured v2 fields + verbatim `evidence[]`:** Every non-`silent` structured group (`training`, `retention`, `zdr`, `location`, `compliance`) requires at least one verbatim copy-paste quote with an absolute `https://` URL and `retrieved` date (`YYYY-MM-DD`).
- **Deep dossier (`dossiers/{id}.json`):** Required for every new profile. Include `summary`, 3–4 `keyPoints` (each ≤160 chars), `corporate` (never guess jurisdiction if unstated in primary sources), `sources`, `matrix`, `contractGaps`, `subprocessors`, and `relays` when applicable. Every URL cited in `matrix`, `contractGaps`, `relays`, or `subprocessors` must appear in `sources`.
- **Four evidence-confidence reviews (`scripts/lib/{training,retention,zdr,location}-review.json`):** Every active provider ID must appear in all four files (`direct`, `limited`, `conflicting`, or `unstated`, plus one short reader-facing reason). Never use `unreviewed`; `direct` requires at least one verbatim quote.

### 3. Integrate logos, OG cards, docs, and tests

Follow `reference/file-checklist.md` for every file to update:

1. Add brand mapping(s) to `scripts/lib/logos.mjs` and save a 64×64 PNG at `assets/logos/{slug}.png`. Do not run `node scripts/fetch-logos.mjs` blindly across all providers (it can hit HTTP 429 and dirty existing PNGs); fetch only the new marks directly from Logo.dev or official favicons resized with `magick`.
2. Bump `meta.version` and `meta.lastUpdated` in `providers.json` and matching `version` in `package.json`.
3. Add a dated `CHANGELOG.md` entry and update counts/category lists in `README.md`, `docs/API.md`, `api-docs.html`, and `tests/social.test.mjs`. Check whether crossing a product/provider threshold changed `homeSeo()` (`Math.floor(products/50)*50+` and `Math.floor(makers/10)*10+`) or the directory OG card tier (`120-100`, etc.).
4. Run validation and tests:
   - `npm run validate`
   - `node --test tests/*.test.mjs`
   - `npm run build`
5. Render updated OG link-preview cards using the preinstalled Chrome binary:
   - `CHROME=$(find /home/user/.agent-browser/browsers -name chrome -type f | head -n 1)`
   - `TMPDIR="$PWD/.amp/in/orb-backup" CHROME="$CHROME" npm run og`
   - Re-run `npm run build` and confirm zero missing link-preview cards.
6. Serve `dist/` locally (e.g. `python3 -m http.server` or a lightweight Node server; `wrangler pages dev` fails in orbs without Cloudflare AI auth) and visually inspect affected pages (`/compare`, new `/p/{id}` briefs, and logos) with `agent-browser` (`set viewport 1280 720 2`) + `view_media`.

## High-value gotchas from past releases

- **Never write the literal word `"undefined"` in prose** (`notes`, `detail`, `summary`, or `*-review.json`): `tests/briefs.test.mjs` and `tests/site.test.mjs` assert that rendered HTML/Markdown never leaks `"undefined"`. Write `"unstated"` or `"does not define"` instead.
- **Never leak internal tool/schema names into reader-facing copy:** Keep `"Bloodrunner"`, `"retention.kind"`, `"retention.days"`, and `"v2-fields"` out of `providers.json` and `dossiers/*.json`.
- **Keep `scripts/lib/*-review.json` compact (one line per key)** so diffs stay readable.
- **Check `keyPoints` length (≤160 chars)** and `dossier.schema.json` enums (`fetchMethod`: `native-md | keenable | firecrawl | browser | html`) before running `npm run validate`.
- **Check live production propagation after merge:** Cloudflare Pages can briefly serve the previous release after a merge check turns green; verify `https://thefineprint.dev/api/v1/meta` and new `/p/{id}` URLs directly (use `node --use-system-ca` if fetching from Node in an orb).

## Reference files

- `reference/file-checklist.md` — Exact list of files, commands, category-addition touchpoints, and verification checks.
- `reference/research-and-rating-rules.md` — Inclusion test, multi-surface splits, `clientOnly` and local-history ZDR rules, rating precedents, Bloodrunner screening traps, and evidence-confidence (`direct` vs. `limited`) rules.
- `reference/batch-orchestration.md` — Two-wave parallel `Task` subagent architecture for onboarding 6+ providers cleanly.

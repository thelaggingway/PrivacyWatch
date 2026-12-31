# Batch Orchestration for 6+ Providers

When onboarding or auditing 6 or more providers (as in the 36-profile v1.42.0 release and the 111-provider v1.41.0 audit), split research and drafting across parallel background `Task` subagents while keeping shared-file integration, validation, and publication in the primary thread.

## Two-wave pattern

### Wave 1 — Staged `providers.json` rows (strict write isolation)

1. Group candidates into 3–6 non-overlapping batches (e.g., by category or surface family: `sandboxes`, `editors`, `agents`, `clients`, `inference`, `splits`).
2. Dispatch parallel background `Task` subagents (`mode: "async"`). Assign each subagent:
   - Its exact provider IDs and official starting URLs.
   - A **unique staging output file** under `.amp/in/orb-backup/<batch>.json` (never allow subagents to edit `providers.json`, `package.json`, `CHANGELOG.md`, `README.md`, or `scripts/lib/*-review.json` directly).
   - Instructions to fetch primary sources via Bloodrunner (with TinyFish/Context.dev fallback on WAF blocks), verify every quote verbatim, and validate its staged JSON array against `providers.schema.json` and `validateV2` using a dependency-free Node check (do not assume Python `jsonschema` is installed).
3. While Wave 1 runs, the primary thread can prepare schema/category changes, logos, and integration scripts.
4. Once Wave 1 finishes, run a single parent integration script (`.amp/in/orb-backup/integrate.mjs`) to:
   - Strip any leaked internal jargon (`Bloodrunner`, `retention.kind`, `retention.days`) and check for literal `"undefined"` in prose.
   - Merge all staged arrays into `providers.json` and bump `meta.version` / `meta.lastUpdated`.
   - Generate or update all four `scripts/lib/*-review.json` files (compact one-line-per-key format).

### Wave 2 — Deep-dive dossiers (disjoint file ownership)

1. Assign each subagent a disjoint list of `dossiers/{id}.json` paths plus its own scratch folder under `.amp/in/orb-backup/<batch>-deep/`.
2. Require each subagent to validate every written dossier with `validateDossier` from `scripts/lib/dossiers.mjs` and verify **source closure** (every URL referenced in `matrix`, `contractGaps`, `relays`, or `subprocessors` appears in `sources`).
3. Before reporting completion, run a parent reconciliation check across the full set:
   - Confirm 100% of expected `dossiers/{id}.json` files exist on disk and pass `npm run validate`.
   - Re-fetch any Trust Center or subprocessor URL where a subagent got a sparse or blocked read, then resume only the affected subagent(s) with `mode: "wait"` to close gaps.
   - Never announce completion while background subagents are still running or partial files remain unwritten.

## Parallel evidence-confidence review pattern (v1.41.0)

When auditing or refreshing all four `scripts/lib/*-review.json` files across a large batch, dispatch four parallel read-from-local `Task` subagents—one per topic (`training`, `retention`, `zdr`, `location`)—so each owns exactly one `*-review.json` file with zero merge conflicts.

## Parent responsibilities (never delegated)

- Resolving cross-provider rating consistency, multi-surface splits, and `clientOnly` classifications.
- Editing shared files (`providers.json`, `package.json`, `CHANGELOG.md`, `README.md`, `docs/API.md`, `api-docs.html`, `compare.html`, `scripts/lib/logos.mjs`, `tests/*.test.mjs`).
- Running the full verification gate: `npm run validate`, `node --test tests/*.test.mjs`, `npm run og`, `npm run build`, local browser QA via `agent-browser` + `view_media`, git commit/push, PR creation, and live production check after merge.

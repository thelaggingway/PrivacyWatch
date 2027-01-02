# The Fine Print — guide for AI agents

## Amp environment: global skills

Specifically within Amp environments, reusable global skills may be available under `~/.config/agents/skills/`. Before relevant work, inspect that directory for an applicable skill. When using a skill, read its complete `SKILL.md` and all referenced bundled resources before proceeding.

For adding new providers, splitting surfaces, adding categories, or rechecking existing profiles in this repo, load the repository skill [`onboarding-providers`](.agents/skills/onboarding-providers/SKILL.md).

## What this repo is

The Fine Print tracks data privacy, retention, and model-training practices for 111 LLM provider surfaces (90 families): a static Cloudflare Pages site (generated Directory home page, `compare.html` table, vanilla JS/CSS) plus a public read-only JSON API at `/api/v1` (Pages Functions under `functions/`). Data licence CC BY-SA 4.0 (`LICENSE-DATA.md`), code AGPL-3.0-only (`LICENSE`).

## Key files

| Path | Role |
|---|---|
| `providers.json` | The dataset — source of truth. Do not edit provider data without a research-backed reason. |
| `providers.schema.json` | JSON schema for rows (mirrors the vocabularies). |
| `scripts/lib/v2-fields.mjs` | Structured-field vocabularies (`VOCAB`) and validation/evidence rules — the source of truth for allowed values. |
| `scripts/lib/briefs.mjs` | Per-provider brief pages (`/p/<id>`, with JSON-LD) and the sitemap, generated at build. |
| `scripts/lib/site.mjs` | Directory home page (`/`), `/llms.txt`, Markdown briefs (`/p/<id>.md`) and `404.html`, generated at build. |
| `compare.html`, `llms-intro.md` | The full comparison table at `/compare`; the hand-written top of `/llms.txt`. |
| `scripts/lib/api.mjs` | API summaries/filters — shared by the `/api/v1` Pages Function and the build. |
| `functions/` | Pages Functions: `/api/v1` (providers, meta, openapi) and `/api/search`. |
| `worker/` | Watcher Worker: checks policy URLs on cron (3×/day) and reports changes to issue #2. |
| `policies/` | Archived policy snapshots + research notes; index in `policies/index.md`. |
| `docs/`, `docs/plans/` | Plans, audits, API reference (`docs/API.md`). |
| `scripts/build.mjs`, `scripts/validate.mjs`, `tests/` | Build, validation (schema + vocab + coverage), `node --test` suites. |

## Commands

- `node --test tests/*.test.mjs` — unit tests (must pass).
- `npm run validate` — validates providers.json against the schema and vocabularies, checks evidence rules, prints structured-field coverage; also checks `meta.version` === `package.json` version.
- `npm run build` — builds `dist/` (injects logo map, copies API assets, stamps the OpenAPI version, generates brief pages + sitemap, emits the watcher manifest).

All three must pass before any data change ships.

- `npm run og` — renders the per-page link-preview cards (`scripts/lib/og.mjs`) into `og/cards/` with headless Chrome (`CHROME=/path/to/chrome` if it is not on PATH). Run it after a data change and commit `og/cards/`; the build warns and falls back to the directory card for any page whose card is out of date.

## Research rules

- **Primary sources only**: the provider's privacy policy, ToS, DPA, or API docs. Never infer from industry norms.
- **Verbatim quotes**: every structured value needs an `evidence[]` entry — `{ field, url, quote, retrieved }`. Quote is copy-paste from the source; omit only when the value is `silent`.
- **`silent` vs missing**: `silent` = we read the document and it doesn't address the field. A missing field = not researched yet. Never conflate the two.
- **Never change a rating without evidence.** Precedents from the 2026-09-30 audit (details in CHANGELOG v1.7.0–v1.12.0):
  - "improve the Services" wording that never names training → Caution, not High Risk;
  - export-control listings and parent-company content fines → notes, not the incident flag;
  - the incident flag is additive and never changes the base rating;
  - no documented ZDR caps a row at Guarded;
  - vague retention → Caution;
  - opaque-after-live-check → Caution for opacity, Unverified only when the document never addresses API data at all;
  - China-mainland storage alone is not High Risk: it is weighed with training, retention and ZDR (vague retention + no ZDR → Caution, as on `zhipu-bigmodel`).
- Update both layers when data changes: the human-readable `label`/`detail` text **and** the structured fields, plus `sourceDate`, `meta.version` + `package.json` version, and a CHANGELOG entry.

## Processing issue #2

The watcher Worker posts a comment per detected policy change to issue #2 and reopens it. To process: read new comments since the last processed one, re-research each affected provider from primary sources per the rules above, open a PR whose description says "Processes #2 up to comment `<id>`". Maintainers close #2 once every comment is processed — a closed issue means nothing is pending.

## API versioning policy

Within `/api/v1`, fields are added freely. Removing or renaming a field, or changing what a value means, is announced in the CHANGELOG at least 30 days ahead, and the old field keeps working during the notice period. Incompatible changes ship under `/api/v2`. Spec: `api/openapi.json`; reference: `docs/API.md`.

## Table and sticky-header UI checks

Recurring lessons from user QA on comparison tables and mobile pages — run these checks before calling any table, sticky-header, or compact-summary UI done:

- **Freeze identity on long tables:** when a side-by-side matrix or comparison table is taller than a screen, keep a frozen provider identity row visible during vertical scroll so readers always know which column is which. Show only icon, provider name, and surface/tier (`API`, `ChatGPT`, `Enterprise workspace`, etc.) in the frozen strip — no links, buttons, rating badges, or dropdowns.
- **Pin the table's own header, not the picker toolbar above it:** the `Profile 1..N` picker card row does not line up with matrix columns, especially after horizontal scroll. Keep the frozen strip inside the same `<table>` (`<colgroup>` columns) so it stays 1:1 aligned with body cells both when the page scrolls vertically and when the table scrolls horizontally.
- **Do not rely on CSS `position: sticky` vertically inside an `overflow-x: auto` wrapper:** horizontal scroll containers trap vertical sticky offsets in their own scrollport. Use transform-based pinning (as `pinMatrixHead` on `/compare/custom` does) anchored flush to `document.querySelector('.header').getBoundingClientRect().bottom` with no gap above (a gap lets cut-off row text peek between header and strip). Measure untransformed reference elements (`tr.cm-full-head` bottom, layout `table.getBoundingClientRect().bottom` — never `display: none` rows) to avoid feedback drift, clamp to the table bottom, and give the left label cell `position: sticky; left: 0` plus higher `z-index` and an opaque background above body label cells and scrolling cells. Re-pin on render, view switch, `Show differences only`, and resize.
- **Verify real browser geometry and hit targets:** `agent-browser click` can report `✓ Done` while landing on a sticky bar or missing a scrolled element. Scroll targets clear of sticky bars, click, then assert resulting state/URL changed. For pinned headers check mid-table scroll and near-bottom clamping, per-column `left` offsets matching body cells within 1px, horizontal scroll with the label column still on top (`elementFromPoint` returns frozen cells, not content underneath), view switching, dark mode, and 320px/390px widths (`document.documentElement.scrollWidth <= window.innerWidth`).
- **Avoid implicit `auto` grid track blowouts and gap-fill blocks on mobile:** grids with `display: grid` and implicit `auto` columns (`grid-template-columns` omitted) size tracks to `max-content` of `nowrap` children such as horizontal pill strips or badges, stretching the whole document horizontally (`.brief-rail`, `.cat-rail`). Give explicit `minmax(0, 1fr)` tracks and `min-width: 0`. Grid containers using a dark `background` for 1px gap lines render solid dark blocks in empty cells of partial last rows (`.filter-tabs`); use a surface-colored background with item borders or box-shadow dividers instead.
- **Account for multi-row sticky mobile headers and long strings:** mobile headers wrap to 2–3 rows (100–140px tall), so fixed `scroll-margin-top: 84px` hides headings on anchor jumps and `#hash` deep links — track the real header height. Long surface badges, verbatim quote URLs, and notes need `white-space: normal` / `overflow-wrap: anywhere`. Primary buttons on `--accent` must use `color: var(--bg)` so dark mode stays high contrast.
- **Keep scope on condensed summary cards:** when building downloadable comparison cards or compact summaries, never show bare duration labels without scope (for example `Fixed: 30 days` when app state or some endpoints persist longer, or `Until deleted` when that refers to thread retention while inference uses ZDR/MDR). Use scoped `retention.label` text and a prominent `SUMMARY ONLY` banner (`scripts/lib/compare-card.mjs` is the reference implementation: pure native SVG without `foreignObject` so Safari canvases do not taint, budgeted `textLines` wrapping with core scope text never truncated, and explicit unit tests asserting `fits` and `assertWellFormed`).

## Keep it simple

No new dependencies, no frameworks, no bundlers. Plain HTML/CSS/vanilla JS and Node ESM; tests with `node --test`. Escape every value from `providers.json` before putting it in HTML. Do not change provider data in `providers.json` without a research-backed reason.

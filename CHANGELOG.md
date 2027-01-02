# Changelog

All policy changes, new providers, and corrections are logged here.
Format: `[YYYY-MM-DD] Provider — what changed — source`

## v1.46.2 — 2027-01-02

UI-only feature patch (no provider data or rating changes; version bumped in `package.json` and `providers.json` `meta.version`): adds **downloadable comparison summary image cards** with scope-aware labels to `/compare/custom`.

- **`Download image` menu on `/compare/custom`:** sits next to `Copy share link` and exports **Landscape (`1200 × 630`)**, **Portrait (`1080 × 1350`)**, and **A4 print (`794 × 1123`)** cards drawn at **2x** to PNG (`2400 × 1260`, `2160 × 2700`, `1588 × 2246` pixels), falling back to downloading `.svg` if a browser refuses canvas `toBlob` or taints. Reuses the brief card conversion pattern from `CARD_JS` (inlines `/assets/fonts/*.woff2` and `/cards/<id>-landscape-logo.png` as data URLs, `FileReader` data URL for `<img>` loading) with no new backend functions, no new dependencies, and zero new data sourcing. Works for 2–6 selected profiles, any view tab, and optional manual field selections; the frozen matrix header row and view state are unaffected.
- **Scope-aware cards (`scripts/lib/compare-card.mjs`):**
  - **Scoped retention and ZDR text:** retention cells always use `row.retention.label` (the human scope label from `providers.json`, e.g. `Threads until deleted; 30-day purge; MDR inference` or `Up to 30 days (abuse logs)`) — never bare `Fixed: N days` or scopeless `Until deleted`. ZDR cells show status + access plus `zdr.label` underneath for eligibility scope, and core rows never ellipsis-truncate their scope text.
  - **Prominent summary notice:** every card places a full-width highlighted banner above the table (`SUMMARY ONLY: condensed comparison, not full terms. Training, retention and ZDR cover specific data scopes...`) plus `Not legal advice` and `thefineprint.dev` in the footer, so a downloaded card cannot be mistaken for full terms or an unscoped guarantee.
  - **Auto-highlight rule:** pinned core rows first (`training`, `retention`, `zdr` for `full`/`privacy`; `input ownership`, `output ownership`, `license scope` for `rights`), then substantive researched differences ranked by a curated priority order (license scope/modifiers, location, subprocessor notice terms, opt-out license effect, IP indemnity, etc.), then coverage differences involving `Not researched`. `ToS silent` (reviewed silence, `missing: false`) is never conflated with `Not researched` (`missing: true`), and both stay visually muted grey. Comparable counts match the live matrix (`26` full / `12` privacy / `14` rights).
  - **Optional manual field picker:** `<details id="cmFieldsPanel">` under presets lists every field of the active view with checkboxes (tagged `core` / `same`) pre-set to auto picks; editing switches to a custom field set without touching live matrix rows, and `Reset to auto-highlight` restores auto mode. The grid uses explicit `repeat(2, minmax(0, 1fr))` tracks with `min-width: 0` so phones never overflow horizontally.
  - **Budgeted pure SVG layout:** native `<rect>`/`<text>`/`<image>` primitives only (no `foreignObject`, so Safari canvas never taints), using `textLines`/`textWidth` from `scripts/lib/cards.mjs` (now exported alongside `charWidth` and `FONT_CSS`) to measure every header, banner, row and footer block before placement, shrink body font steps until core rows fit budget, and include only fitting non-core rows. Any omitted candidates are named in the footer under `Also on live sheet`, and the page's live status region announces what was downloaded and how many fields fit.
  - Cards are generated in the browser at click time rather than prebuilt at build time because 2–6 profile combinations from 156 profiles (plus views and manual subsets) are combinatorial; comparison social unfurl (`og:image`) cards remain unchanged generic static cards.

## v1.46.1 — 2027-01-02

UI-only patch (no provider data or rating changes; version bumped in `package.json` and `providers.json` `meta.version` so `/api/v1` metadata and OpenAPI match): adds a **frozen compact provider row** on `/compare/custom` and records standing table/mobile UI checks in `AGENTS.md`.

- **Frozen compact provider row on `/compare/custom`:** below the full matrix header cards (which keep their plan dropdowns, brief links and verified dates at the top of the table) sits a compact `tr.cm-pin-head` strip showing only logo icon, provider name and surface/tier (`r.surface`, e.g. `API`, `ChatGPT`, `Enterprise workspace`) plus the row label `Provider`. While scrolling down the matrix it stays pinned flush beneath the sticky site header via `pinMatrixHead()` (`translateY` on the strip's cells measured from untransformed `tr.cm-full-head` bottom, anchored to live `.header` bottom, clamped above the matrix layout bottom and recomputed on scroll, resize, renders, view switches and `Show differences only` toggles). Because the strip lives inside the same `<table>` (`table-layout: fixed` + `<colgroup>`) and `.cm-table-wrap` scrolls it horizontally as part of the table, each frozen cell stays 1:1 aligned with its body column during both vertical page scroll and horizontal table scroll; the `Provider` label cell itself sticks horizontally at `left: 0` with higher `z-index` and an opaque `var(--surface)` background so rows never bleed through. Marked `aria-hidden="true"` and has no `data-cm-row-key`, so screen-reader column headers, `summarizeRows` counts and view/diff filtering are unaffected.
- **`AGENTS.md` table & sticky-header checklist:** documented rules for frozen identity strips (minimal content, table-native alignment), `overflow-x: auto` vs vertical `sticky` pitfalls, real browser geometry assertions (`elementFromPoint`, column offset checks, 320px/390px `scrollWidth`), mobile implicit grid-track blowouts, sticky-header `scroll-margin-top` offsets, dark-mode button contrast, `agent-browser` sticky-bar click pitfalls, and scope-accurate retention labels on condensed summary cards.

## v1.46.0 — 2027-01-02

Added public **Content & IP rights** fields (`rights`) across 148 profiles and a shareable **custom comparison sheet** (`/compare/custom`) built from existing data with zero new sourcing, plus an **Amp** ZDR/retention recheck from the December 30 Terms.

- **Content & IP rights (`rights`, additive in `/api/v1`):** promoted the 14-field Terms rights synthesis into an optional `rights` group on `providers.json` for all **148** `researched` ToS profiles: input/output ownership, output uniqueness, content license scope and training wording, license modifiers (`perpetual`, `sublicensable`, etc.), termination survival, opt-out effect on prior licenses (`prospective-only` = prior licenses kept), derived-data rights, waivers, confidentiality, third-party sharing, feedback rights and IP indemnity. On the **8** rows where ToS rights were not readable or not applicable (`dekallm`, `nex-agi`, and the 6 `client-only-local` surfaces), `rights` is **omitted** rather than mapped to `silent`, keeping missing distinct from silent. Every non-silent group carries verbatim `field: "rights"` evidence quotes with source URLs and retrieval dates (an all-silent group carries no-quote source pointers per repo convention). Subfield values live in `VOCAB` (12 enums) plus validated tag arrays (`licenseModifiers`, `waiversAndRights`), and each row gets a `rights.label`/`rights.detail` summary.
- **Brief pages, API and docs for `rights`:** every brief page and Markdown brief now renders a dedicated **Content & IP rights** section (human-readable value phrases via `PLAIN`/`rightsValueText`) and groups `rights` evidence in Exhibits. `/api/v1/providers` summary rows include a compact `rights` values object when present, five new filters are supported (`licenseScope`, `licenseTraining`, `inputOwnership`, `outputOwnership`, `optOutLicenseEffect`) that distinguish `silent` from missing, and OpenAPI, `docs/API.md`, `/api-docs`, `README.md` and `providers.schema.json` are updated. Version bumped to `1.46.0` in `providers.json` and `package.json` (`lastUpdated` / `sourceDate` for Amp `2027-01-02`).
- **Custom comparison sheet with checkboxes:** added checkboxes to provider cells on `/compare` (selection synced to `?sel=` URL and `sessionStorage`, capped at 6 with a floating selection bar linking to `/compare/custom?ids=…`). New static `/compare/custom` page renders a side-by-side matrix for **2 to 6 selected profiles** with no new backend functions: it loads `/providers.json` and the existing static `/api/v1/dossiers/{id}.json` files, showing colored status pills, 14 content & IP rights rows (distinguishing `Silent` vs `Not researched`), expandable per-field evidence quotes with retrieval dates, optional per-column `dossier.matrix` plan rows (shown with plan-level source links and dates, not attributed with profile-level quotes; kept distinct from the top profile pickers, which group each provider family's surfaces under `<optgroup>` headers so consumer vs API variants like `OpenAI — API` / `OpenAI — ChatGPT` and `xAI / Grok — API` / `xAI / Grok — Grok.com / X` sit adjacent in dropdowns, with new presets `ChatGPT vs OpenAI API`, `Grok app vs Grok API`, and `OpenAI + Grok: app vs API`), side-by-side `contractGaps` cards, and dated primary sources. Selections and plan choices are saved in the URL (`?ids=…&plans=…`). Adds three switchable matrix variants (`Full comparison`, `Privacy & ZDR`, `Content & IP rights` via `?view=`), a `Show differences only` filter with shared/differing counts (keeping `silent` vs missing distinct via structured signatures), evidence-confidence cues (`Direct evidence`, etc.) on core fields, and subprocessor list/count rows from dossiers and unit-explicit notice terms derived from `subprocessors.summary` (business/working/calendar days, months, objection-only windows and future/non-active regimes, with source links on each cell; shared with brief pages so bare `noticeDays` chips never mislabel business-day or objection windows) (`?diff=1` in URL). Shares the general Compare OG card and is added to the sitemap.
- **Rights column on `/compare`:** added a sortable **Rights** column between ZDR and Location summarizing Terms of Service content rights (license scope on the main line, output ownership below, and the top 2 notable license-modifier chips with a `+N` count badge and the full modifier list in the cell tooltip). Clicking the header sorts by structured license scope from narrowest to broadest (`service-only` → `service-and-improvement` → `business-purposes` → `any-purpose` → `tier-dependent` → `silent` → `client-only` → `Not researched`, `?sort=rights` in URL), search matches rights labels/details/modifier tags and output-ownership phrases, and expanding a row shows the full `rights.label`/`rights.detail` summary with a link to `/p/<id>#rights` verbatim quotes. Rows without a `rights` group show `Client-only tool` (for `clientOnly` surfaces, with upstream model terms note) or `Not researched` rather than `Silent`. Uses a shared self-contained `rightsSummaryInfo` helper exported from `scripts/lib/briefs.mjs` and inlined into `dist/compare.html` at build time via `injectComparisonData`. Also adds a **Content license scope** filter dropdown next to the region filter (`?license=` URL parameter, options matching the eight Rights column buckets via `rightsSummaryInfo().filterKey`, combinable with category, region, rating, sort, and search) and fixes the mobile category tab grid at `max-width: 768px` so empty cells in partial last rows no longer render as a solid `--rule-strong` block (surface-colored grid background with box-shadow tab dividers, plus bounded mobile chip scrolling inside `#compareBar` with `Clear` / `Compare` buttons always visible, dark-mode primary button text contrast via `color: var(--bg)`). Fixed brief-page mobile layout bugs at `max-width: 900px`: `.brief-rail` implicit `auto` grid track was sizing to the `nowrap` TOC strip's max-content (~1,942px) and stretching the whole document horizontally on every brief; explicit `minmax(0, 1fr)` tracks plus `min-width: 0` on `.brief-rail`, `.toc`, and `.cat-rail` keep the horizontal TOC pill strip scrolling inside the viewport. Also allowed long surface badges in `.brief-sub` (`.badge-api`, `.badge-consumer`, 59 rows with 24+ character surfaces) to wrap within their container, and added `overflow-wrap: anywhere` to brief blockquotes, field labels/details, and `.brief-notes` so long quote URLs/tokens and notes wrap instead of clipping inside `.exhibit` or overflowing at 320px, and `TOC_JS` now sets `--brief-anchor-offset` from the live sticky `.header` height (`offsetHeight + 20`, updated via `ResizeObserver`) for section `scroll-margin-top` plus re-aligns initial `#hash` deep links on `load`, so mobile TOC jumps and `/p/<id>#rights` links no longer hide section headings under the 2–3-row mobile header.
- **Amp recheck (details below):** `amp` (Guarded) and `amp-enterprise` (Clean) rechecked from the December 30, 2026 Terms; ratings unchanged.

### Amp ZDR and retention recheck (2027-01-02)

Re-researched **Amp** (`amp` and `amp-enterprise`) Zero Data Retention and retention from the [December 30, 2026 Terms](https://ampcode.com/terms), [Security Reference](https://ampcode.com/security), [Minimal Data Retention guide](https://ampcode.com/docs/enterprise/minimal-data-retention), Orb lifecycle docs, and the [December 21, 2026 Data Processing Addendum](https://ampcode.com/terms/dpa) and [Subprocessors page](https://ampcode.com/security/subprocessors). **Ratings unchanged (`amp` Guarded, `amp-enterprise` Clean).**

- **Dec 30 Terms add §8(e) on Orbs; §2(a)–(d) and §8(b) are unchanged.** Line-level diffing against the December 18 Terms confirmed only the header date and new §8(e) changed. §8(e)(i) defines Orb Contents (files, code, repositories, environment variables, credentials, processes and generated data in an Orb) as User Content — so user ownership (§2(a)) and training limits (§2(d), including Enterprise no-training) still cover them — but states §2(b) (ZDR and MDR) **does not apply to Orb Contents**, and permits Amp and third-party orb infrastructure providers to copy, store, execute, snapshot and transmit Orb Contents to provide the Services. Both ZDR and MDR protect model inference prompts and responses only, not Amp thread storage (as the MDR guide already states) or orb disks.
- **Why ratings stay unchanged:** `amp` already had `zdr.status: none` on Hobby, Individual and Teams and keeps MDR on eligible managed inference. `amp-enterprise` keeps inference ZDR for eligible models (with a workspace setting to restrict selection to ZDR-eligible models) and the Enterprise no-training commitment, which now expressly covers Orb Contents too; Enterprise threads and stored data were already retained under until-deleted/workspace rules rather than inference ZDR. Both rows now spell out the §8(e) Orb carve-out in `zdr.detail`, `retention.detail`, `notes`, `evidence[]` and dossiers.
- **Orb retention and backup specifics added from linked primary docs:** deleting a thread deletes its orb immediately; idle Amp-hosted orbs are deleted after 7 days without use (30 days for No Project threads) unless pinned while unarchived or on active automation; Amp saves repository Git work up to 2 GB and, on Amp-hosted orbs only, `.amp/in/orb-backup/` up to 2 GB for restore into the next orb (10-minute total backup cap on idle deletion, after which the orb is deleted without the un-backed-up part), and deletes the rest of the disk. Deleted Orb Contents may remain in Amp or service-provider systems for a "limited period" before permanent removal, but no numeric residual window or saved restore-backup lifetime is published. Project snapshots (repository plus setup-script changes) are reused for at most 72 hours and replaced snapshots cannot be deleted until all orbs created from them are deleted. Settings secrets are written in plain text to `~/.env`: `~/.env` is excluded from project snapshots, but paused orb filesystems include it and files setup scripts write to disk can enter snapshots. Self-hosted orbs are available on every plan with optional idle cleanup (3–30 days, off by default) and never copy `.amp/in/orb-backup/` or non-Git disk files off the customer's infrastructure (Git work is saved before swap/idle cleanup).
- **DPA updates supersede stale subprocessor-notice gap:** the public DPA (last updated December 21, 2026, auto-applied via Terms §6) now states at least 10 business days' notice of subprocessor additions/replacements (§6.2, with stated model/feature/integration and urgent-replacement exceptions) and objection on reasonable data protection grounds (§6.3; if unresolved after 30 days, termination of affected Services is the sole and exclusive remedy). DPA §10 and Annex 1 also commit to deleting Customer Personal Data within 30 days after Agreement end, account or workspace deletion or written request (backups cleared in the ordinary backup cycle, whose length is not stated). Removed the stale "no stated notice period" gap from both dossiers and replaced it with the remaining notice exceptions and termination-only remedy.
- **Evidence and confidence reviews:** advanced `sourceDate` to `2027-01-02` and re-verified every evidence quote verbatim against fresh captures (including Markdown link formatting on Security Reference quotes), added `terms/dpa`, `security/subprocessors`, and Orb docs to dossier sources, and updated `retention-review.json` (`amp-enterprise` retention confidence moves `limited` → `direct` now that Security explicitly documents Enterprise workspace thread ownership, retention settings and member opt-outs) and `zdr-review.json`. Included in the `1.46.0` release.

## v1.45.1 — 2026-12-31

Added **global directory search** across every page header and re-verified **Mistral**'s Labs and Public Preview model exclusions (including Mistral 5 Flash Preview and Mistral 5 Nano Preview, released 2026-12-17).

- **Global directory search:** Added a header search box and magnifying glass submit button next to `Directory` across all built HTML pages (`/`, `/compare`, `/api-docs`, `/p/<id>`, `/compare/chatgpt-vs-api`, and `/404.html`). Lazy-loads a compact build-generated `/search-index.json` for instant multi-term ranked results across provider names, aliases, surfaces, categories, ratings, regions, compliance tags, and policy details; submitting filters the Directory at `/?q=...#directory`.
- **Mistral (`mistral`, `mistral-vibe-code`, `mistral-vibe-web`) — ratings unchanged (`Caution` / `Guarded` / `Caution`).** Re-verified live Mistral Commercial Terms (§4.2–4.3), ZDR guide, Consumer Terms, and the 2026-12-17 Public Preview release note:
  - `mistral` (API): named Mistral 5 Flash and Mistral 5 Nano as current Public Preview examples excluded from both training opt-out and ZDR, added the ZDR guide and release note quotes, and updated the stateless ZDR endpoint count from 10 to 12.
  - `mistral-vibe-code` (CLI): qualified ZDR and training details to warn that Vibe CLI API calls follow the underlying API endpoint's ZDR rules, so routing to Labs or Public Preview models (e.g. Mistral 5 Flash or Mistral 5 Nano) voids both Mistral API ZDR and training opt-out.
  - `mistral-vibe-web` (Hosted web): clarified from `limits-and-lifecycle` that hosted web sessions currently run on GA Mistral Medium 3.5, so the Public Preview carve-out does not currently apply there.

## v1.45.0 — 2026-12-31

Added **Executor** (`executor.sh`, Useful Software Company) as two surfaces — **Executor Cloud** under `Gateways` and **Executor Local & Self-Hosted** under `Apps & Agents` — because hosted Cloud and local/self-hosted deployments handle workspace data differently.

- **Executor — Cloud (MCP Gateway) — Caution.** Hosted MCP gateway and tool-execution plane connecting third-party accounts, secrets, workflows, and webhooks. Although the homepage states Executor runs no AI and the [December 16, 2026 Privacy Policy](https://executor.sh/privacy) explicitly bars training generalized AI/ML models on Google Workspace API data, neither the Privacy Policy nor the [April 14, 2026 Terms of Service](https://executor.sh/terms) states a general no-training rule for non-Google Customer Content. Retention is open-ended ("as long as reasonably necessary" with limited post-deletion backup/log retention), there is no documented ZDR, signed-in Cloud dashboard pages run account-linked session replay (excluding credential/secret/connection pages), and no public DPA, SOC 2, or HIPAA BAA is published.
- **Executor — Local & Self-Hosted (Desktop / CLI / Docker) — Clean (`clientOnly: true`).** Rated in isolation assuming upstream connected services and model providers enforce ZDR. Per [Where to run Executor](https://executor.sh/docs/where-to-run), Local Desktop/CLI (`~/.executor/v2/cli` on `127.0.0.1:4312`) and Docker Self-Host (`/app/data/product`) keep accounts, secrets, and embedded PGlite databases on your own machine or container with OS credential store / `0600` `keys.json` and a bundled local tracing collector. Signing in to Executor Cloud switches to `executor-cloud`.

## v1.44.0 — 2026-12-31

Added a new **Sandboxes** category (`sandboxes`) with five cloud AI-agent sandbox providers researched from primary legal, DPA, subprocessor, and security documents via Bloodrunner.

- **E2B (FoundryLabs, Inc.) — Caution.** Isolated microVMs on AWS and Google Cloud across US, EU, and Singapore regions, SOC 2 Type II under NDA, GDPR DPA on request, Enterprise HIPAA BAA, and BYOC. Rated Caution because the [December 2024 Terms](https://e2b.dev/terms) grant a perpetual, irrevocable license to Submissions for "generally operating our business" with no no-training clause, no documented ZDR, and no post-termination sandbox deletion timeline.
- **Daytona (Daytona Platforms Inc.) — Guarded.** [Terms of Service](https://www.daytona.com/terms-of-service) explicitly bar using Customer Content to improve services or train models; public [DPA](https://www.daytona.com/dpa) is auto-incorporated with prompt deletion on termination and 30-day subprocessor email notice; selectable US and EU regions plus BYOC; SOC 2 Type II. Capped at Guarded because no ZDR mode is documented and the DPA bars sensitive data without publishing public BAA terms despite a Trust Center HIPAA badge.
- **InstaBox (InsForge AI, Inc.) — Guarded.** Updated December 29, 2026 [Privacy Policy](https://instabox.sh/privacy) explicitly prohibits training machine learning models on Customer Data and publishes clear retention schedules (until deleted, 30-day active purge on account deletion, 90-day backups, 12-month API/CLI logs), alongside a public 16-vendor [subprocessor list](https://instabox.sh/subprocessors), standard [DPA](https://instabox.sh/dpa) on request (14-day notice), HIPAA BAA availability, and SOC 2 Type II. Capped at Guarded because there is no ZDR, sandbox regions across US/Germany/France/Switzerland cannot be pinned, and Anthropic reviews redacted process/network details from some free-plan sandboxes for abuse.
- **Blaxel (Blaxel, Inc. / Baseten Sandboxes) — Caution.** In-memory microVM root filesystems guarantee ZDR on delete if a sandbox never enters standby mode, with selectable Oregon, North Virginia, London, and Frankfurt regions, a public 26-vendor [subprocessor list](https://compliance.blaxel.ai/en/subprocessors), SOC 2 Type II, ISO 27001, and HIPAA BAA availability. Rated Caution because the [December 2025 Terms](https://blaxel.ai/legal/terms/2025-12-10-blaxel-terms-and-conditions.pdf) predate the September 2026 Baseten acquisition, are silent on AI training, permit unrestricted exploitation of Telemetry and De-Identified Data from Customer Logs, and list no DPA on the Compliance Portal.
- **Sprites (Fly.io, Inc.) — Guarded.** December 29, 2026 [Security & Compliance Questionnaire](https://fly.io/legal/security-questionnaire/) explicitly bars training or improving AI/ML models on customer data, offers a self-service GDPR DPA and free HIPAA BAA covering Sprites on every plan, holds EU-U.S./UK/Swiss DPF certification, and publishes a 42-vendor [subprocessor list](https://fly.io/legal/sub-processors/) with 30-day notice. Capped at Guarded because there is no ZDR (fixed 7-day stdout/stderr + 30-day US S3 log archive; no opt-out from internal AI log/support tooling), Sprites cannot be pinned to a region, and Sprites 2 is not yet covered by the SOC 2 Type II report.
- Added [deep dossiers](dossiers/), logo mappings, evidence-confidence reviews, API/OpenAPI `sandboxes` category support, comparison tab, and OG cards for all five providers.

## v1.43.0 — 2026-12-30

Added OpenDesign (Powerformer, Inc.) as two profiles, because its hosted gateway and its local-first desktop app handle prompts differently.

- **OpenDesign Cloud — Caution.** The [router](https://router.open-design.ai/providers/) states that all endpoints enforce zero prompt or response storage and that the gateway logs only account, model, usage units and billing totals. The [Privacy Policy](https://open-design.ai/privacy) lists request routing metadata as collected, says hosted request content is transmitted to the upstream provider, and describes no ZDR setting. The [Terms](https://open-design.ai/terms) allow routing to different upstream providers and bar specially regulated data without a separate written agreement. No DPA, SOC 2 or BAA is published. Workspace controls shown on the [landing page](https://router.open-design.ai/) (zero data retention, EU/US in-region routing, provider allowlists) appear as an interactive preview only.
- **OpenDesign local app — Clean.** With [BYOK](https://open-design.ai/help/byok) or a local CLI, projects, prompts and keys stay on the device and requests go straight to the provider you configure. Product analytics is on by default and can be turned off in Settings → Privacy.
- Added [deep dossiers](dossiers/) for both profiles, the `OpenDesign` logo mapping and the evidence-confidence reviews.

## v1.42.0 — 2026-12-29

Added 26 products across 21 coding tools and five model services. Separate entries cover different terms for personal and commercial accounts, local and hosted agents, and free and funded requests. Each entry links to the vendor clauses in [providers.json](providers.json). Eight configurable tools carry a `clientOnly` flag. Their ratings assume upstream ZDR and assess vendor retention of prompts, code, files and replies. User-controlled local history and content-free metrics are separate.

- Added [deep dossiers](dossiers/) for all 36 new profiles. The HTML briefs, Markdown copies and downloadable cards use the same short findings. Each dossier links its comparisons and policy exceptions to primary sources.
- Moved [NeuralWatt](https://docs.neuralwatt.com/api/chat-completions) and [Wafer](https://docs.wafer.ai/serverless/zero-data-retention.md) to Inference. OpenCode Go and Models are Gateways. [OpenCode Agent](https://opencode.ai/legal/privacy-policy) has separate local and hosted profiles. HyperAgent is under Apps & Agents. Compute covers infrastructure and training platforms.
- Separated [Gemini App](https://support.google.com/gemini/answer/13594961), [unpaid AI Studio and paid Developer API terms](https://aistudio.google.com/docs/terms), and Vertex AI. Split [Comet browsing](https://www.perplexity.ai/hub/legal/privacy-notice) from Perplexity chat. Windsurf finds Devin without assigning cloud terms to Desktop.
- All existing IDs remain valid. The `category` field groups products by function. The old `us-frontier` and `chinese` filters still match the original groups via `legacyCategory`. Use `region` for documented processing locations.

## v1.41.0 — 2026-12-29

**Provider policy audit.** The [source audit](docs/bloodrunner-audit.md) records the baseline, the documents that could not be verified and links to primary sources. Current evidence is attached to each provider; historical quotations remain dated.

The directory, comparison table and dossiers now show how well sources support training, retention, zero-retention and location claims. The [evidence labels](docs/plans/2026-12-29-evidence-confidence-design.md) are independent of privacy ratings. Comparison headings stay visible while scrolling.

- [Liquid AI](https://www.liquid.ai/terms-conditions) moves from High Risk to Caution. Designated zero-retention endpoints exclude training, but the licence still permits training elsewhere. [Alibaba Model Studio](https://www.alibabacloud.com/help/en/model-studio/data-retention-policy) now documents a default retention period and conditional workspace controls.
- Separated model-specific, batch, cache, abuse-review and application-state exceptions from ordinary inference for cloud APIs and inference hosts. Updated the [Azure cutoff](https://learn.microsoft.com/en-us/legal/cognitive-services/openai/data-privacy), [Bedrock model rules](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html) and [OpenAI storage defaults](https://developers.openai.com/api/docs/guides/your-data).
- Updated training rights, deletion conditions, processing locations and subprocessor disclosures across consumer services, coding tools and media APIs.
- Added privacy contacts and source links to dossier overviews. Clarified that [Z.ai’s consumer training opt-out](https://docs.z.ai/legal-agreement/privacy-policy) is separate from a written API retention agreement.
- Recovered the [mainland Kimi training licence](https://www.kimi.com/user/agreement/modelUse?version=v2) and [MiniMax mobile sharing list](https://code.minimax.cn/doc/zh/third-party-list.html). Replaced obsolete FAQ and pricing evidence with narrower enterprise documentation, and aligned Ionstream’s dossier with its existing Caution rating.
- Reclassified [Kimi API](https://platform.kimi.ai/docs/agreement/modeluse), [StepFun](https://platform.stepfun.ai/docs/en/agreement/userservice) and [Fish Audio Enterprise](https://fish.audio/enterprise-terms/) from `conflicting` to `permitted` for training. The documents allow use without establishing routine training. Removed the unconfirmed individual default from Cursor’s off-mode label. StepFun and Open Inference now report `silent` for the method of opting out because neither documents a standard-account control. All five ratings remain Caution.

## v1.40.0 — 2026-12-29

**PrivacyWatch is now The Fine Print, at https://thefineprint.dev.** No data or rating changes.

- The site, API docs, OpenAPI spec, `llms.txt`, link cards and one-pager cards use the new name and domain. The API itself is unchanged: same paths, fields and values.
- Every `https://privacywatch.wyrdwerk.com/...` URL, including `/api/v1/...`, `/p/<id>`, `/p/<id>.md` and `/llms.txt`, redirects with a 301 to the same path on `https://thefineprint.dev`. Update stored base URLs when convenient; the redirect stays in place.
- Attribution is now "The Fine Print by WyrdWerk — https://thefineprint.dev".

## v1.39.0 — 2026-12-29

**AionLabs wording update and Inception Labs removed as defunct.** No rating changes; 112 → 111 surfaces, 91 → 90 families.

- **AionLabs — Guarded.** The 2026-12-23 Terms took effect and now incorporate the 8 December 2026 DPA for Business Customers: §6 says that for Business Customers, processing "is governed by our Data Processing Agreement, which forms part of these Terms." The row and dossier drop the "preview Terms … will incorporate" wording, the not-yet-incorporated contract gap is removed, and the dossier Terms source moves to https://www.aionlabs.ai/terms/ with `effectiveDate` 2026-12-23. Training now cites ToS version 2026-12-23 §6, ZDR drops the not-incorporated caveat while `zdr.status` stays `none`, and upstream model operators remain unnamed. Rating stays Guarded. `sourceDate` and evidence `retrieved` dates are 2026-12-29.
- **Inception Labs — removed (defunct).** Inception announced the Mercury API wind-down after 2026-12-28: "After December 28, 2026 | API requests stop being served, and you lose access to the platform and to any data submitted to it." (https://docs.inceptionlabs.ai/support/wind-down). On 2026-12-29 the API host still returned error responses to unauthenticated requests (with a cached model list on `/v1/models`), so serving status could not be confirmed; the row was removed on the announced date. Row, dossier, keyPoints, logo and logo mapping are dropped, and `/p/inception-labs` and `/p/inception-labs.md` now 301 to `/`. The archived policy snapshot stays in `policies/`, marked defunct in the index. API users requesting the removed id `inception-labs` now get a 404.

Version 1.38.3 → 1.39.0.

## v1.38.3 — 2026-12-25

**Fresh clean share alias for X cards.** No provider data or ratings change.

- Added a second clean alias file for link sharing, with canonical `/` and its own `og:url`, plus single HTML `Cache-Control` rules. The exact URL is intentionally not repeated here before deployment.

Version 1.38.2 → 1.38.3.

## v1.38.2 — 2026-12-25

**Clean `/directory` alias for link sharing.** No provider data or ratings change.

- **`/directory`.** Serves the homepage directory content under a clean, query-free URL, with canonical `/` and its own `og:url` (`https://privacywatch.wyrdwerk.com/directory`) so X treats it as a fresh page and shows the current card.
- **Headers.** Added `/directory` and `/directory.html` to the single `Cache-Control: public, max-age=0, must-revalidate` HTML rules.

Version 1.38.1 → 1.38.2.

## v1.38.1 — 2026-12-25

**Refresh X link cards after 1.38.0.** No provider data or ratings change.

- **New homepage metadata.** `<title>` is now “Who trains on your prompts? | PrivacyWatch”, with “Who trains on your prompts?” as `og:title` and `twitter:title`, and a new description so X sees a changed page.
- **Fresh image URLs.** All tiered directory cards and the comparison card moved to `-v2` filenames that had never been served, with tier selection unchanged.
- **TokenWatch tag parity.** Added `og:site_name`, `og:image:type` and `twitter:image:alt` alongside the existing Open Graph and Twitter tags, enforced by the build check.
- **Single HTML Cache-Control.** `_headers` now gives HTML routes one `Cache-Control: public, max-age=0, must-revalidate` value and keeps separate caching rules for `/assets/*`, `/og/*` and `/cards/*`.

Version 1.38.0 → 1.38.1.

## v1.38.0 — 2026-12-25

**Shareable link cards and a ChatGPT vs OpenAI API comparison.** No provider data or ratings change.

- **Tiered directory cards.** Four 1200 × 630 cards choose the highest applicable count tier at build time: 120+/100+, 110+/90+, 100+/80+, and a no-count fallback. The build warns on fallback, notes when the top tier qualifies, stamps static pages with the selected card, and checks the image path and alt text across every HTML page.
- **Default social cards everywhere.** Every server-rendered page now sends complete Open Graph and Twitter `summary_large_image` tags, including an absolute versioned image URL and matching title, description and alt text.
- **`/compare/chatgpt-vs-api`.** A new comparison page built from the existing `openai-chatgpt` and `openai-api` dossiers, with switchable plan and API settings panels, training/retention/ZDR/HIPAA details, dated sources, contract gaps and explicit unknowns. It is linked from `/compare`, added to the sitemap, and uses its own card.

Version 1.37.0 → 1.38.0.

## v1.37.0 — 2026-12-11

**Downloadable one-pager cards.** No provider data or ratings change.

- **Three card sizes for every surface.** The build writes Portrait (1080 × 1350), Landscape (1200 × 630) and A4 (794 × 1123) cards for every surface to `/cards/<id>-<shape>.svg`: logo, name, surface, category, rating badge and incident flag; four plain-English tiles for training, retention, zero data retention and location; the short version; contract warnings with their severity labels; the incident line; compliance chips on Portrait and A4; and a footer with the source date, licence and the count of sibling products.
- **"Download image" on every brief.** A menu on `/p/<id>` saves a 2x PNG drawn from a parallel print card built from SVG shapes and text, or the SVG itself when the browser cannot draw it.
- **New optional dossier field `keyPoints`, filled for every surface.** Three or four plain-English bullets of at most 160 characters, validated by `npm run validate` and `dossier.schema.json`, shown on the brief above the deep dossier overview, in `/p/<id>.md` and as the card's short version. A dossier without them falls back to the first two sentences of its summary.

## v1.36.0 — 2026-12-11

**Rating filter on the Directory home page.** No provider data or ratings change.

- **`/` feedback.** A rating dropdown now sits beside the search box and category tabs: All ratings plus Clean, Guarded, Caution, High Risk and Unverified, each showing how many products carry it. It ANDs with the search and category filters, hides non-matching product chips inside multi-product families, hides category sections that end up empty, and updates the section counts.
- **`?rating=` links.** The dropdown reads and writes `?rating=caution` (and `high-risk`, `unverified`, …), the same parameter name and values `/compare` uses. Without JavaScript the page still lists every provider.

Version 1.35.0 → 1.36.0.

## v1.35.0 — 2026-12-11

**Wafer's two rows are now one Serverless surface, and AkashML's dossier says Guarded.** No rating changes: Wafer stays Caution and AkashML stays Guarded. All Wafer sources retrieved 2026-12-11.

- [2026-12-11] Wafer AI — `wafer-ai-privacy` is removed and merged into `wafer-ai-standard`, which now describes **Serverless (pay-as-you-go credits)** as an `api` surface. Wafer sells prepaid credits only ("No subscription is required") and ZDR is the baseline for every request ("Every Wafer Serverless request uses Zero Data Retention (ZDR) by default, with no header required"), so `zdr` is `full`/`default` and `retention.kind` moves `transient` → `none`: prompt and completion content is processed in-memory only and never logged or stored, request metadata is kept about 365 days (365–400), and billing records 7 years. Training stays `silent`/`silent` because no live page states it; the Terms' "No competing-model training" clause restricts customers rather than promising provider-side no-training. The Nov 28, 2026 Terms still describe Wafer Pass billing and a 3-request Starter concurrency limit for legacy accounts, and Wafer has published no withdrawal date for either plan. `sourceDate` → 2026-12-11, and the YC-launch and retired-policy links are replaced with live pricing, docs, Terms, security-page and Privacy Policy quotes. Rating stays Caution, `incident` false — https://app.wafer.ai/pricing, https://docs.wafer.ai/serverless/zero-data-retention.md
- **API note:** `/api/v1/providers/wafer-ai-privacy` no longer exists. `/p/wafer-ai-privacy` redirects 301 to `/p/wafer-ai-standard`, and `/p/wafer-ai-privacy.md` to `/p/wafer-ai-standard.md`. Dataset coverage is 112 surfaces across 91 families.
- [2026-12-11] AkashML — dossier wording only: the summary now says it holds its Guarded rating, and its 2026-12-10 dossier entry ends "Guarded stays in place", matching the Clean → Guarded move recorded on Dec 10. No data change.

Version 1.33.0 → 1.35.0.

## v1.33.0 — 2026-12-11

**Seven rows corrected against their live documents, and five dossiers cleared of stale text.** No ratings change. All sources retrieved 2026-12-11.

- [2026-12-11] Wafer AI (Starter) — `zdr` `partial`/`silent` → `full`/`default` and `retention.kind` `silent` → `transient`. The Zero Data Retention page now says "every Wafer Serverless request uses Zero Data Retention (ZDR) by default, with no header required" and that "no setting turns it off", and Wafer rejects a model that does not support ZDR. The app pricing page sells credits only, and wafer.ai/pass and wafer.ai/pricing return 404, so the May 2026 non-ZDR Starter tier survives only in the archive and no live document carves out a non-ZDR plan. Rating stays Caution because training is still not stated in any live document — https://docs.wafer.ai/serverless/zero-data-retention.md
- [2026-12-11] Upstage — `compliance.hipaaBaa` `available` → `silent`. The docs FAQ says Upstage is "certified for SOC 2, HIPAA, and ISO/IEC 27001 & 27701" and the healthcare page says "HIPAA compliant", but no BAA or BAA request path appears in the Terms, the privacy policy, the deployment docs or the healthcare page; upstage.ai/trust redirects to a 404 and trust.upstage.ai does not resolve. The row's own notes already said hipaaBaa was omitted for that reason. Rating stays Guarded — https://console.upstage.ai/docs/resources/faq.md
- [2026-12-11] Neuralwatt — `location` Unknown with no regions → US and EU. Every model card states one "Available regions" value (deepseek-v4.1-flash US, glm-5.3-flash EU) while the models API reference says "Region filtering is currently disabled", so the region is visible but not choosable. The policy still names no processing region. Rating stays Guarded — https://neuralwatt.com/models
- [2026-12-11] MARA — `location.regions` `US` → `US` and `GLOBAL`, matching the existing "US + other countries" label. The Cloud Privacy Policy permits storage and processing in the United States "and other countries outside the United States", which it does not name, unless a separate agreement says otherwise. Rating stays Clean — https://www.mara.com/legal/ai-policies
- [2026-12-11] Parasail — `location.regions` `GLOBAL` → `US`, `EU` and `GLOBAL`. The Privacy Policy names the United States, the European Union, or any other country where Parasail or its providers maintain facilities, which the label and detail already said. Rating stays Clean — https://www.parasail.io/legal/privacy-policy
- [2026-12-11] AkashML — retention text now lists all four carve-outs from the request-lifetime promise: saved Voice Samples and Voiceprints, saved Outputs, content submitted for moderation review, and data kept for legal obligations or to investigate Terms violations. Failed requests can still sit in a third-party error log for up to thirty days. `retention.kind` stays `transient`; rating stays Guarded — https://akashml.com/privacy
- [2026-12-11] Sourceful — the free-tier training conflict is recorded as live, not superseded. The help-centre FAQ dated December 5, 2025 is still published and unamended and still says free users' inputs and outputs may be used for training and marketing, while the platform terms promise no training only to Paid Subscriptions. Training stays `off` for the Riverflow surface, whose §4.10 covers every tier; rating stays Caution — https://help.sourceful.com/en/articles/10706189-faq
- **Dossier text only.** Morph's SOC 2 gap no longer says no report exists: the Delve trust centre lists "AutoInfra, Inc. SOC 2 Type 2 Report 2025" and a Type I report, both request-gated, while both legal pages still describe an audit in progress. Perceptron, ionet, decart-consumer and Baidu Qianfan dossier text is rewritten to match the row values they had already recorded (training on, silent, permitted and permitted), removing "conflict" and "on-by-default" wording that the rows had dropped. Baidu Qianfan's row detail also stops pointing at the dossier conflict. No ratings, values or evidence changed in these five.

Version 1.32.0 → 1.33.0.

## v1.32.0 — 2026-12-11

**Training opt-out wording corrected on five rows.** No ratings change: `deepseek-api`, `deepseek-consumer`, `moonshot-kimi-consumer`, `nebius-ai` and `openai-api` keep their current ratings. All sources retrieved 2026-12-11.

- [2026-12-11] DeepSeek API — `training.optOut` `email` → `contract`. The Open Platform Privacy Policy (published 2026-11-04, effective 2026-11-11, zh-CN only) names a separate written agreement as the only training exception (§7.2: "除与您另有书面约定外", unless separately agreed in writing) and excludes the chat products, so the chat "Improve the model for everyone" / "数据用于优化体验" toggle does not cover API traffic. The API FAQ says the standard cooperation agreement cannot be modified, and the published template instead grants DeepSeek use of service-generated data (§四.3, corrected from "Article 7.3"). privacy@deepseek.com is a general rights channel. Rating stays High Risk — https://cdn.deepseek.com/policies/zh-CN/deepseek-open-platform-privacy-policy.html
- [2026-12-11] DeepSeek Chat — the detail now names the current toggle ("Improve the model for everyone" / "数据用于优化体验") and its path (avatar → Settings → Data management), and records that inputs and outputs stop being used for training once it is off. `training.optOut` stays `setting`; rating stays High Risk — https://cdn.deepseek.com/policies/zh-CN/deepseek-privacy-policy.html
- [2026-12-11] Moonshot AI / Kimi — the mainland opt-out is a support request to support@moonshot.cn with identity verification, registration within 1–5 business days and account-wide scope only; kimi.ai remains a separate NOVASCENT service with a prospective-only opt-out to membership@moonshot.ai. Values and rating unchanged — https://www.kimi.com/help/others/data-usage
- [2026-12-11] Nebius — both current opt-out routes are recorded: ZDR on the account profile page (self-serve) and the Supplemental Terms §6.4 onboarding-form or tokenfactory-support@nebius.com request. Values and rating unchanged — https://docs.tokenfactory.nebius.com/legal/legal-quick-guide
- [2026-12-11] OpenAI API — the row no longer says API data is never trained on. The Help Center (updated 2026-12-04) carves out safety-classifier training and safety evaluations for a limited subset of self-serve API customers without modified retention, separate from foundation-model training and requiring no training opt-in. `training.default` stays `off`, `training.optOut` stays `not-needed`; rating stays Clean — https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance

Version 1.30.0 → 1.32.0.

## v1.30.0 — 2026-12-11

**Lighter home page and agent-readable site.** No provider data or ratings change.

- **Directory home page.** `/` is now a static directory of every provider family, grouped by category, with rating chips per surface and a one-line summary generated from the structured fields (training, retention, ZDR). Provider names and chips link straight to `/p/<id>`. Search and category tabs filter it in the browser; the page works without JavaScript.
- **`/compare`.** The previous full table moved here unchanged, except that provider names now link to their dossier and the expanded row says "Open full dossier".
- **`/llms.txt`.** Generated at build from `providers.json` plus a hand-written intro in `llms-intro.md`: rating and training-value guide, data/API links, and one entry per surface linking to its Markdown brief.
- **`/p/<id>.md`.** A Markdown copy of every brief and deep dossier, generated from the same sources as the HTML page.
- **JSON-LD and link tags.** Each brief carries schema.org `Dataset` JSON-LD and `<link rel="alternate">`/`<link rel="describedby">` tags pointing at its Markdown, JSON and `llms.txt` forms.
- **Real 404s.** Unknown URLs now return a 404 page instead of the home page.
- **Legend fix.** The rating key no longer says "High Risk — data in China"; it now matches the rule since v1.27.0 (training on with a weak opt-out, a breach, or a government ban).

## v1.29.0 — 2026-12-11

**Wave 11: five coding-agent providers, seven new surfaces, each with a deep dossier.** Coverage is now 113 surfaces across 91 families. All sources retrieved 2026-12-11.

- [2026-12-11] Amp — added `amp` (Hobby, Individual and Teams) at **Guarded** and `amp-enterprise` at **Clean**. The Terms say Amp does not train on User Content unless you expressly opt in, and that training cannot be enabled for Enterprise workspaces. Standard plans have no documented ZDR; Enterprise gets ZDR for eligible models with Minimal Data Retention as the fallback, a DPA and SOC 2 Type II — https://ampcode.com/terms, https://ampcode.com/security
- [2026-12-11] Capy — added `capy` at **Guarded**. Capy does not train models it controls on non-public Customer Content without opt-in; threads and files stay until you delete them; ZDR is Enterprise-only. Two free ad-supported models have no ZDR and the ad partner may keep conversation data, which is noted on the row and does not change the rating. Public DPA, SOC 2 Type II — https://capy.ai/privacy-policy, https://docs.capy.ai/admin/security
- [2026-12-11] Hoplite — added `hoplite-free` at **Caution** and `hoplite-paid` at **Guarded**. Free-plan Muse Spark requests go through Meta's Contributor route, where "Meta may use prompts and completions ... to train and improve its models", so training is `permitted` with no opt-out setting; paid plans avoid that route and Hoplite says it does not train on Customer Content. No public ZDR, DPA or SOC 2; the transfer-mechanism clauses are still marked "TO CONFIRM" — https://hoplite.sh/privacy, https://hoplite.sh/terms
- [2026-12-11] Reason Machines — added `reason-machines` at **Guarded** with training `off`. The security docs and Trust Center say Reason and its model providers do not train on code, prompts or Sessions. The Terms' licence to process content to "improve the Service" never names training, and unlike the v1.28.0 `permitted` rows the provider states outright that it does not train, so the row is `off`. ZDR is Enterprise-only; SOC 2 is in progress with no report published — https://docs.reason.bot/docs/security, https://reasonmachines.com/terms-of-service
- [2026-12-11] Replicas — added `replicas` at **Guarded**. The DPA says Replicas will not use Customer Personal Data to train models, but makes no commitment for the model providers customers choose, and no ZDR is offered. Public DPA, SOC 2 Type I (Type II in progress), HIPAA BAA on Enterprise — https://replicas.dev/dpa, https://replicas.dev/security

## v1.28.0 — 2026-12-11

**New `training.default` value: `permitted`.** It marks terms that grant the right to use your content to improve or develop the service, without naming training and without saying it happens by default. Briefs show it as "Terms allow training on your data but don't say it happens by default". `on` now means a document says training happens, or offers an opt-out from it. No ratings change: these rows already sat at Caution under the 2026-09-30 "improve" precedent.

- **Seven rows recoded `on`/`silent` → `permitted`:** `minimax-api`, `baidu-qianfan`, `coreweave`, `decart-consumer`, `phala-redpill`, `modelrun-modular` (were `on`) and `opencode-zen` (was `silent`; its Terms let unpaid accounts' Content "further develop and improve" the Services). Evidence is unchanged.
- **API note:** `permitted` is an added value under the `/api/v1` policy. Clients that filter `training=on` to find rows that may train should add `training=permitted`; the seven rows above no longer match `training=on`. Broad licences that mention neither improvement nor training (`ionet`, `minimax-consumer`, `streamlake`) stay `silent`.

Version 1.27.0 → 1.28.0.

---

## v1.27.0 — 2026-12-11

- **Rating rule corrected to match practice: China storage alone is not High Risk.** The README, API docs and AGENTS.md listed "China storage" as a High Risk criterion, but China-mainland rows have been rated on their training, retention and ZDR evidence: `zhipu-bigmodel`, `seed-volcengine` and `tencent-cloud-cn` are Caution, while `minimax-code-cn`, `deepseek-api` and `deepseek-consumer` are High Risk on training and incident grounds. The docs now say so. No rating changes.
- **Morph watcher fix.** Morph's HTML Terms and Privacy pages return HTTP 429 to automated requests, so the watcher could not see changes. `sourceUrl` and `privacyUrl` now point to Morph's own Markdown mirrors (`/privacy/tos.md`, `/privacy.md`), which carry the same text; the HTML pages move to `relatedUrls`. Evidence quotes and values are unchanged.

Version 1.26.0 → 1.27.0.

---

## v1.26.0 — 2026-12-10

**Wave 10: deep coverage complete.** The last 11 rows without dossiers are re-verified, so all 106 rows now have a deep dossier. **Two rating changes**, and **Poolside is removed as defunct** (107 → 106 rows, 87 → 86 families).

- **Perceptron — Caution → High Risk.** The default Consumer Use License grants Perceptron "a perpetual, irrevocable, worldwide, royalty-free license to use Customer Data and Customer Inputs to develop, train, test, validate, improve, and operate the AI", with no opt-out short of a negotiated enterprise licence. The Privacy Policy's "aggregated and anonymized form" condition limits how, not whether, so `training.default` `conflicting` → `on`.
- **Inference.net — Caution → Guarded.** The ZDR Policy: "Customer Content is not used to train, fine-tune, evaluate or benchmark any model", and it controls "over any conflicting provisions" of the Terms; new teams start with ZDR on. `retention.kind` → `transient`, `zdr` → `partial`/`default`, regions → US, `dpa` → `on-request`. Third-party, BYOK and ad-supported (Gravity) routes keep it below Clean.
- **Poolside — removed (defunct).** Poolside Platform inference shut down on 2026-10-31; the platform now points to self-hosting from Hugging Face. Row and logo dropped; the archived policy snapshot stays in `policies/`, marked defunct in the index.
- **Inception Labs — Caution.** The Mercury API stays available through 2026-12-28, after which users lose access to the platform and submitted data; recorded in notes. `retention.kind` → `indefinite`, ZDR case by case (`zdr.access` → `approval`), regions → US, SOC 2 Type II.
- **HeyGen — Caution.** Enterprise data is excluded from training and a ZDR addendum sets 24-hour to 100-day windows, but self-serve accounts train by default with an email-only opt-out. `zdr.access` → `enterprise`, regions add SG (BytePlus), `hipaaBaa` → `enterprise`.
- **Mancer — Caution.** Fuller quotes of the existing opt-out clause, which names training and third-party sharing; the opt-out is an in-product setting, as on other Caution rows.
- **Phala (RedPill) — Caution.** The DPA no-training clause and TEE no-logging were already cited; evidence refreshed, location quote fixed, and the ZDR text notes that a TEE constrains execution, not storage.
- **Krea — Caution.** `training.default` `on` → `tier-dependent`: self-serve terms grant a broad licence without naming training, while the enterprise page says "We never use customer data to train or improve our models". ZDR covers four API models (`zdr.status` → `partial`). `retention.kind` → `indefinite`.
- **Sourceful — Caution.** Source moves to the Riverflow Terms (2026-11-30): no training on uploads except anonymised statistics. Regions add US.
- **FriendliAI, Open Inference, ModelRun (Modular) — Caution.** FriendliAI regions → US, EU, KR. Open Inference keeps `conflicting`: its Terms offer a training opt-out while its Privacy Policy says it does not train. Modular's SOC 2 evidence moves to the 2026 report; Qualcomm completed its acquisition on 2026-07-29.

Version 1.25.0 → 1.26.0.

---

## v1.25.0 — 2026-12-10

**Wave 9: 12 Caution rows re-verified**, with **one rating change**. 12 more deep dossiers, 95 in total; still 107 rows.

- **AtlasCloud — Caution → Guarded.** The Data Retention & Enterprise ZDR Policy (June 2026): "Atlas does not use Customer Content submitted through Atlas-controlled services to train, fine-tune, improve, evaluate, benchmark, or develop Atlas-hosted AI models" without written authorisation, and keeps content "up to seven (7) days". Enterprise ZDR by addendum. Third-party models (OpenAI, Google, BytePlus, Alibaba Cloud, xAI, DeepSeek) follow their own terms, so `training.default` is `tier-dependent`. `retention.kind` → `fixed` (7 days), `zdr.access` → `enterprise`, regions → US.
- **StepFun — Caution, `training.default` `on` → `conflicting`.** Terms §4.4 limits training to certain programs, while §8.1 says the Services generally "MAY BE IMPROVED THROUGH THE USE OF USAGE DATA FOR MODEL TRAINING AND FINE-TUNING", alongside a licence over Usage Data "for any purpose". No opt-out. The China-mainland platform would also rate Caution, so no separate page. The CISA advisory AA26-251A stays a note.
- **CoreWeave — Caution, `training.default` stays `on`.** Serverless Inference now says "CoreWeave does not use Inference Content to train models", while the W&B agreement covering Forge lets W&B use Customer Data to "provide and improve the W&B Assets". Only the Serverless page names training, so the improvement wording keeps its earlier reading and the disagreements are recorded as dossier contract gaps. 180-day deletion deadline; ZDR for Serverless Inference only.
- **Sakana AI — Caution, `training.default` → `tier-dependent`.** New Terms (2026-12-01) set each service's training default on its own screen, with an opt-out; ZDR only by separate written agreement (`zdr.access` → `approval`). The product page's flat no-training claim is recorded as a conflict.
- **SiliconFlow — Caution.** `retention.kind` `silent` → `indefinite`: personal data is kept "for as long as it is necessary". Terms §7.4 limits Interaction Data to providing the Services. No ZDR.
- **Baidu Qianfan — Caution.** The Qianfan user agreement's "no unauthorized use" sits against the Product Terms' licence to "develop, enhance, and improve AI services"; no opt-out either way. Location "partly China". `privacyUrl` → the international Privacy Policy.
- **Reka AI — Caution.** Free use may train, with human review; paid use trains only on opt-in; commercial API use falls under Business Terms that allow improving the Services. `zdr.status` `partial` → `none`: the paid control is training consent, not zero retention. `dpa` → `on-request`.
- **Deepgram — Caution.** The Model Improvement Program is on by default with no stated retention period; `mip_opt_out=true` gives zero retention. The global endpoint may run outside the US after 2027-01-31.
- **Voyage AI — Caution.** Training on by default; the opt-out needs a payment method and an admin, and applies only to later content. A BAA is now part of the Terms (`hipaaBaa` → `available`).
- **GMICloud — Caution.** Hosted models may store or train on inputs under each model's terms; Prime ZDR scope lives only in signed Orders. SOC 2 Type 2 recorded.
- **DekaLLM, StreamLake — Caution.** Evidence refreshed and dead quotes replaced. DekaLLM's privacy link moved; its 10-year archive clause is recorded as unreconciled. streamlake.cn redirects to the international site.
- **Briefs:** an unconfirmed incident of type `allegation` now reads "Unconfirmed allegation of misconduct" instead of "Alleged allegation of misconduct".

Version 1.24.0 → 1.25.0.

---

## v1.24.0 — 2026-12-10

**Wave 8: 17 more Guarded rows re-verified**, plus **three new surfaces** (104 → 107 rows) and **three rating changes**. 20 more deep dossiers, 83 in total.

- **New row `seed-volcengine` — ByteDance Seed / Ark on Volcengine (China mainland), Caution.** A separate contract with 北京火山引擎科技有限公司, storage in mainland China, no ZDR, and retention stated only as "a reasonable time" or until an alarm clears. Rated Caution, matching `zhipu-bigmodel`; a literal reading of the README's China-storage rule would give High Risk.
- **New row `tencent-cloud-cn` — Tencent Cloud TokenHub (China mainland), Caution.** The China service terms (effective 2026-09-14) bar training Tencent's own models, but give no ZDR and only a necessary-period retention rule, with processing on the China site. Same rating basis as `seed-volcengine`.
- **New row `decart-consumer` — decart.ai apps (Lucy, Oasis), Caution.** Consumer Terms (2026-07-26): "We may use Content to help develop and improve the Platform", plus a marketing licence, with no opt-out. Training is never named, so Caution rather than High Risk under the 2026-09-30 precedent. Processing location not disclosed.
- **Cloudflare Workers AI (`cloudflare-r2`) — Guarded → Clean.** The data-usage page (modified 2026-10-16) now documents zero retention for standard inference and states "Cloudflare does not use Customer Content processed by Workers AI to train AI models." Batch jobs publish no retention period and AI Gateway logs by default; both are named in the retention text. `retention.kind` → `transient`, `zdr.access` → `default`.
- **Darkbloom — Guarded → Caution.** Retention exceptions for support, abuse review, legal compliance and disputes have no stated limit (`retention.kind` → `indefinite`), and the docs now agree with the Terms: "This is not end-to-end encryption." `zdr.status` → `none`.
- **CommandCode — Guarded → Caution.** The Privacy Policy (2026-12-03) enables no-training only where the upstream provider offers it, free-model sessions "may be used to improve AI models", and the default model (deepseek/deepseek-v4.1-flash) has no published upstream or no-training agreement. ZDR stays self-serve and fails closed.
- **Morph — Guarded, unchanged.** No-training now covers every tier; the support/debugging exception is withdrawn. Free-tier retention 90 → 30 days. The Privacy Policy's "zero-retention policy on every tier" contradicts its own tier table, and both legal pages call the SOC 2 Type II report in progress; both recorded in notes.
- **Sail Research — Guarded.** ZDR excludes Files API uploads and Sailbox disks (`zdr.status` → `partial`); fine-tuning at the customer's direction is a named carve-out. Ten subprocessors with a 15-day objection window.
- **Venice — Guarded.** Zero retention covers only models marked Private (68 of 138); Anonymized models follow each provider's policy. `zdr.access` → `self-serve`.
- **AionLabs — Guarded.** New Terms (2026-10-17) forbid training; a public DPA (2026-12-08) says API content is not kept (`retention.kind` → `transient`, `dpa` → `public`, regions → US). The DPA joins the Terms on 2026-12-23.
- **Modal — Guarded.** ZDR covers Servers, Endpoints and Model APIs; Functions keep data up to 7 days and logs follow the plan. EU Model API variants recorded.
- **SambaNova — Guarded.** The DPA sets a 30-day abuse-monitoring window (`retention.kind` → `fixed`, 30 days) and bars training on personal data. `zdr.status` corrected `full` → `none`: no SambaCloud document promises zero retention. Regions now US, GB, EU, JP, AU (partner data centres, no region selector).
- **Seed / BytePlus, Tencent Cloud, JarvisLabs — Guarded.** BytePlus DPA deletion timetable (30-day export, 180-day deletion) added; Tencent links moved to www.tencentcloud.com; JarvisLabs no-training and no-logging now cited from its data-privacy guide, while its binding Terms stay silent.
- **AI21, Upstage, Decart (API) — Guarded.** AI21's source moves to the Terms of Use of 2026-08-02, which keep the "foundational or generally available" training limit. Upstage records Contributor-model opt-in training and 23 overseas subcontractors (regions GLOBAL, US, KR). Decart's zero retention appears only on a sales page.
- **HyperAgent, Neuralwatt — Guarded.** HyperAgent's Terms now list 14 subprocessors. Neuralwatt's rewritten policy drops the cached-representations clause; a new subprocessors page says KV caches are never used for training.

Version 1.23.0 → 1.24.0.

---

## v1.23.0 — 2026-12-10

**Wave 7: every Clean row re-verified**, plus the only Unverified row, **three new enterprise surfaces** (101 → 104 rows) and **four rating changes**. 13 more deep dossiers, 63 in total.

- **New row `runway-enterprise` — Runway Enterprise Services, Guarded.** Enterprise Terms (2026-06-01): "Runway may not use Customer Content as training data for the Services", and the Services include third-party models. ZDR appears only on the Enterprise sales page, and retention has no fixed period, so not Clean. Public DPA, SOC 2 Type II, 30 subprocessors.
- **New row `tinker` — Thinking Machines Tinker, Guarded.** Service Terms §3(c): Thinking Machines "will not use, copy or share any of your Customer Content" to improve its technologies. Tinker Serving does not store prompts or outputs after a request, except flagged requests (30 days); checkpoints stay until deleted. Public DPA; no SOC 2 or BAA.
- **New row `fish-audio-enterprise` — Fish Audio Customer Agreement, Caution.** Fish promises no training only while ZDR is enabled, and Authorised Users still accept the public Terms, which allow training, so `training.default` is `conflicting`. No DPA and no stated retention.
- **Novita AI — Clean → Guarded.** The Terms (2026-11-30) limit no-training and ZDR to Novita-hosted models; for Third-Party APIs, a Model Provider "may log, retain, review, or use your Inputs and Outputs, including for model training". 53 of 57 catalogue models are third-party. `training.default` `off` → `tier-dependent`, `zdr.status` → `partial`.
- **Chutes — Clean → Guarded.** Terms, Privacy Policy and DPA reissued 2026-11-01; all earlier quotes are gone. No-training stands, but zero retention covers only TEE models; others follow the Model Provider's retention, generally up to 30 days, and flagged content up to two years (`retention.kind` `transient` → `fixed`, `zdr.access` → `self-serve`). Location now US, Asia and worldwide.
- **AkashML — Clean → Guarded.** The GPU-operator contract that bars retention and training covers only voice, image and transcription features; text prompts run on independent Akash providers with no quoted contract. Error logs are kept up to 30 days.
- **ionstream — Unverified → Caution.** The MSA v4 (2026-10-07) now limits use of Customer Data to performing the Services, so the documents address customer data but stay silent on training, retention and ZDR. `sourceUrl` → the MSA.
- **Crusoe — Clean, unchanged.** Zero retention is now in the DPA v1.4 (2026-11-09) for the Managed Inference Service, excluding async inference and fine-tuning.
- **Parasail — Clean, unchanged.** Public DPA (2026-11-04) and SOC 2 Type II added (`compliance` `dpa` `public`, `soc2` `type2`); `retention.kind` `silent` → `transient`. Hardware comes from unnamed hosting partners.
- **MARA — Clean, unchanged.** Both cited URLs 404; moved to mara.com/legal/. **Nextbit — Clean, unchanged.** Moved to the English documents, which govern; caching and the Global Endpoint's 30-day legal hold recorded. **Inceptron, Relace — Clean, unchanged.** Evidence and notes refreshed.
- **Runway, Thinking Machines, Fish Audio** notes now point to their new sibling pages. The Runway dossier no longer quotes a help-centre sentence that is gone from the live page.

Version 1.22.0 → 1.23.0.

---

## v1.22.0 — 2026-12-10

**Wave 6: 11 more deep dossiers** (io.net, DigitalOcean, Fish Audio, Nex AGI, Thinking Machines, Liquid AI, Black Forest Labs, Runway, MiniMax Code China, plus the two new consumer pages), **two new surfaces** (99 → 101 rows) and **two rating changes**. Every High Risk and incident-flagged row now has a deep dossier. 50 deep dossiers in total.

- **New row `perplexity-consumer` — Perplexity app and Comet, Caution.** The help centre says "For Free, Perplexity Pro and Perplexity Max users, AI Data Retention is enabled by default" and "If the toggle is enabled, your data is being collected for AI training"; the settings toggle stops future collection only. The API Terms forbid training, so the two surfaces now have separate rows. Enterprise Pro and Max stay out of this row.
- **New row `meta-ai-consumer` — Meta AI in Meta's apps, High Risk.** Meta's Privacy Center says "Your interactions with AI features can be used to train AI models." Meta publishes no training switch; settings offer export and deletion only, and only EU and UK users can object. Deletion can take up to 90 days plus 90 for backups.
- **io.net — High Risk → Caution.** The Terms (2026-09-21) never mention training; the rating rested on a broad, non-confidential content licence, which the README maps to Caution. `training.default` `on` → `silent` (opt-out `none` → `silent`). ZDR now exists for confidential inference (`zdr.access` `silent` → `self-serve`). Incident flag kept.
- **DigitalOcean — Caution → Guarded.** A dedicated inference data-privacy page now says DigitalOcean "does not use this data to train, retrain, or fine-tune any model" and does not store inputs or outputs (`training.default` `silent` → `off`, `retention.kind` → `transient`, `zdr.access` → `default`). Exceptions: Claude Fable 5.x keeps prompts 30 days, the Files API and batch outputs persist, and the ToS allows retention for abuse investigation. The 2021 incident now cites DigitalOcean's customer email.
- **Liquid AI — High Risk, unchanged.** ToS and Privacy Policy replaced on 2026-09-30; the perpetual §3.3.4 licence is gone, but the new licence still covers training with no opt-out. Evidence re-cited (the old training quote was truncated). Enterprise ZDR appears only on sales pages.
- **Thinking Machines — High Risk, unchanged.** The rating covers the Free Research API tier (re-dated 2026-11-06). Tinker's Service Terms forbid using Customer Content to improve its technologies; noted, not rated.
- **Black Forest Labs — High Risk, unchanged.** The general-Terms email opt-out does not govern FLUX API use, because the API Terms supplement the Developer Terms. 10 subprocessors now published.
- **Runway — High Risk, unchanged.** Terms of Use (2026-10-23) cover the developer API and still allow training. Location now lists subprocessors in the UK, Singapore, Canada, Spain and Germany (`location.regions` `US` → `US, GB, SG, CA, ES, DE`).
- **Fish Audio, Nex AGI — High Risk, unchanged.** Fish's enterprise Customer Agreement offers ZDR with no training, but the public API Terms rated here do not. Nex AGI has no international policy version; its terms URL now shows a page-not-found message.
- **MiniMax Code (China) — High Risk, unchanged.** Dossier added; the linked third-party sharing list returns 404.

Version 1.21.0 → 1.22.0.

---

## v1.21.0 — 2026-12-10

**Wave 5: 8 more deep dossiers** (Groq, Cerebras, DeepInfra, Nebius AI, Perplexity API, Meta Model API, NVIDIA API Catalog, Baseten) and **one rating change** (Nebius AI Guarded → Caution). 39 deep dossiers in total.

- **Nebius AI — Guarded → Caution.** The Token Factory Terms (effective 2026-11-30) let Nebius process Input and Output to "train smaller Models used for Speculative Decoding" by default; customers can opt out, and enabling ZDR in account settings switches it off. `training.default` `off` → `on`, `optOut` `not-needed` → `setting`. The Legal Quick Guide says speculative decoding "does not involve training any model"; the binding terms govern, and both quotes are shown. `sourceUrl` → docs.nebius.com/legal/token-factory and `privacyUrl` → docs.nebius.com/legal/privacy; the old Token Factory terms now apply only to customers with a reserve as of 2026-09-15.
- **Meta Model API — Caution, unchanged.** Terms moved to dev.meta.ai (last updated 2026-12-02). The Discounted tier is now Contributor Services, which train on Content with no per-traffic exclusion; Coding Harness subscriptions default to Contributor regardless of model until the account setting is changed to Standard. Standard Services still do not train. ZDR (Supplemental ZDR Terms, 2026-10-22) can only be enabled by Meta, excludes Contributor Services and covers only eligible models (`zdr.access` `enterprise` → `approval`); its 30-day flagged-content window conflicts with the help page's 2 years.
- **Baseten — Clean, incident unchanged.** No-training is now contractual (Terms §6.3, including inference logs). The cited docs page was rewritten; evidence now cites the Model APIs overview and async docs (async inputs queue for up to 72 hours, outputs not stored).
- **DeepInfra — Clean, unchanged.** Terms (2026-10-15) limit Zero Data Retention to models DeepInfra hosts; every partner model (not only Google and Anthropic) follows the partner's terms. The DPA moved to trust.deepinfra.com and could not be fetched.
- **NVIDIA API Catalog — High Risk, unchanged.** The trial terms (2025-09-19) still allow use of User Content to improve NVIDIA models and 30-day storage. Notes now say the rating covers the free trial; paid and DGX Cloud terms state no training or retention default.
- **Groq — Guarded; Perplexity API — Caution; unchanged.** Re-verified. Groq's dossier records 2-hour prompt caching, Exa and E2B for built-in tools, and a 30-day vs 180-day deletion conflict between its agreement and DPA. Perplexity's consumer plans default to AI training while the API Terms forbid it.
- **Cerebras — Clean, unchanged.** `compliance.soc2` `type2` → `silent`: the trust center now lists "SOC 2" with no type and the audit report is available only on request, so Type 2 could not be re-verified. Its dossier records that the Privacy Policy keeps logs until no longer necessary while the support article says chat and transaction logs are not retained, and that Dedicated Inference documents no retention or ZDR terms.

Version 1.20.0 → 1.21.0.

---

## v1.20.0 — 2026-12-10

**Wave 4: 8 more deep dossiers** (Amazon Bedrock, Azure, Alibaba Qwen, Xiaomi MiMo, Mistral, Cohere, Fireworks AI, Together AI), **China-mainland research for MiniMax**, **one new surface** (`minimax-code-cn`, 98 → 99 rows) and **one rating change** (Mistral Clean → Caution). 31 deep dossiers in total.

- **New row `minimax-code-cn` — MiniMax Code (China mainland), High Risk.** hailuo.ai now redirects to agent.minimax.cn, operated by 上海稀宇科技有限公司. Its Privacy Policy (effective 2026-12-10) trains on de-identified input, output and behaviour data by default with email-only withdrawal, stores data only in the PRC, and sets no retention limit for agent files, shell commands and logs. The existing `minimax-consumer` row is relabelled "Hailuo AI (international)" and stays Caution. Both MiniMax dossiers now compare the international and China versions; the China API (上海稀宇极智科技有限公司, effective 2026-11-13) also rates Caution, so it has no separate row.
- **Mistral — Clean → Caution.** The docs sentence "API data isn't used for model training" is gone (the page now redirects to the ZDR guide); DPA §2.3 lets Mistral train "unless Customer is or has opted-out of training" and no document says whether the API is opt-in or opt-out by default. `training.default` `off` → `tier-dependent`. EU and US regional endpoints now exist (`location.regions` → `EU, US, GLOBAL`); ZDR narrowed to pay-as-you-go stateless endpoints; DPA retention ("duration of the Agreement") conflicts with the 30-day policy. Le Chat is now Vibe.
- **Cohere — Caution, unchanged.** A public DPA and a Commercial SaaS Agreement (both 2026-11-30) now govern paid accounts (`compliance.dpa` `on-request` → `public`); default SaaS still trains unless opted out. HIPAA BAAs cover custom model development only (`hipaaBaa` `enterprise` → `none`). Hosted SaaS is US-only; Model Vault adds EU and Canada.
- **Amazon Bedrock — Clean, unchanged.** Retention is now a per-Region mode (none / default / aws_review / inherit); the old "does not store model inputs or outputs" quote is gone. Claude Fable 5.x retains all traffic 30 days; GPT-6 Cyber has no ZDR path. Retained cross-region content stays in the source Region (corrected).
- **Azure — Clean, unchanged.** Modified abuse monitoring, the only ZDR path, will not be available for models released on or after 2026-11-01 and has no published replacement. Claude can run on Anthropic infrastructure outside the chosen geography; new DPA adds 30-day AI-subprocessor notice.
- **Fireworks AI — Clean, unchanged.** No-training and inference ZDR are now contractual (Terms 2026-07-10), with explicit exceptions for the Response API, Batch (paused), training and agents; account-wide ZDR enforcement for Enterprise.
- **Together AI — Caution, unchanged.** New organizations default to ZDR with prompt storage off (`retention.kind` `until-deleted` → `none`, `zdr.access` → `default`), but this is documentation, not contract; passthrough models forward prompts to third parties; US-only processing on `us-api.together.ai` for seven models.
- **Alibaba Qwen and Xiaomi MiMo — Guarded, unchanged.** Dossiers compare the international and China versions; both versions rate Guarded, so no separate China rows. Alibaba Product Terms now 2026-11-20; the China Bailian agreement holds the only written retention promise (shortest time necessary). MiMo's mainland policy is effective 2026-11-04.

Version 1.19.0 → 1.20.0.

---

## v1.19.0 — 2026-12-10

**Waves 2 and 3: 11 more deep dossiers** (Moonshot AI / Kimi, Zhipu BigModel, MiniMax, Cursor, OpenCode, Wafer AI), so every multi-surface family now has a dossier for each surface (23 in total), plus **Dec 2026 policy-drift updates** in `providers.json`. No ratings changed. Chinese-provider dossiers compare the international (Singapore) and China-mainland versions side by side; a separate page is added only where the two would rate differently.

- **Moonshot AI / Kimi (`moonshot-kimi-api` Caution, `moonshot-kimi-consumer` High Risk).** The privacy policy at the Open Platform URL is now NOVASCENT PRIVATE LIMITED's international policy (Nov 25, 2026), which excludes Open Platform processing. For the international API, the old "secure servers located in Singapore" and "retained while your account is active" statements are gone, so `retention.kind` → `silent` and `location.regions` → `[]`; the China platform (platform.moonshot.cn) keeps its own policy with PRC storage. ToS unchanged (Jul 30, 2026); ZDR exclusions (Batch API, file uploads, Hosted Agents, third-party connectors) now explicit. The consumer row is relabelled "Kimi App (China mainland)": kimi.com policy effective Nov 12, 2026 with unchanged training, storage and retention text; kimi.ai is a separate Novascent regime with default training and an email opt-out.
- **Zhipu AI BigModel (`zhipu-bigmodel` Caution).** No version change. Added User Agreement §7.2, the operative training clause with two "optimise products and services" carve-outs (safety review, submitted feedback/troubleshooting) that do not name training. Added docs-only retention facts: Responses API stores nothing by default and stored responses live 7 days; Managed Agents files never expire automatically; Service Agreement limits storage to the minimum necessary. A public sharing list names 12 partners including WPS (Kingsoft); English legal pages now 404.
- **MiniMax (`minimax-api` Caution, `minimax-consumer` Caution).** API Terms and Privacy Policy reissued effective Dec 2, 2026 at `platform.minimax.io/protocol/*` (old URLs return 503). Training clause unchanged with no opt-out; new clauses allow access to Client Data for maintenance and support and say using Confidential Information to improve algorithms is no breach. Registered address moved to 8 Kaki Bukit Road 2 (Hailuo still lists 152 Beach Road). Hailuo documents unchanged; hailuo.ai now redirects to the China product. China-mainland research is in a follow-up.
- **Cursor (`cursor-privacy-on` Clean, `cursor-privacy-off` Caution).** Product rebranded Grok Build under SpaceXSI (legal entity still Anysphere, Inc.). Privacy Mode OFF `training.default` `on` → `conflicting`: the Data Use page says Cursor may train when Privacy Mode is off, while the Terms §1.3, MSA §2(c) and the Nov 6, 2026 Privacy Policy require explicit agreement, and no document says the toggle is that agreement. Subprocessors now 19; Claude Fable 5.x, own API keys and Cloud Agents sit outside ZDR. Re-copied the SOC 2 and DPA quotes verbatim.
- **OpenCode (`opencode-go` Guarded, `opencode-zen` Caution).** Terms Nov 25 and Privacy Policy Dec 1, 2026. Go blocks training-capable paid endpoints and defaults to Europe/US (`location.regions` → `EU, US, GLOBAL`); retention now 0–55 days by model (`retention.days` 30 → 55); Contributor endpoints train. OpenCode dropped the "Zen" name: the row keeps its ID and is relabelled "OpenCode Models (formerly Zen, free tier)", with US/EU hosting and a provider zero-retention baseline (`zdr.status` `none` → `partial`, `zdr.access` → `default`); unpaid-account Content may still be used to improve the Services.
- **Wafer AI (`wafer-ai-privacy` Caution, `wafer-ai-standard` Caution).** Both rows now describe legacy Wafer Pass plans: Privacy ($25/wk, withdrawn) and Starter ($10/wk, live status unconfirmed). Privacy Policy v1.2 (Nov 23, 2026, Herdora Corp dba Wafer AI) no longer addresses training, so `training.default` → `silent` on both. ZDR is now always on for Serverless (`wafer-ai-privacy` `zdr.access` → `default`); Starter's current retention and ZDR are unconfirmed. Default endpoint may use GPUs in any country (`location.regions` → `GLOBAL, US`); no relay to other inference providers.

Version 1.18.0 → 1.19.0.

---

## v1.18.0 — 2026-12-10

**Wave 1 deep dossiers (8 frontier surfaces across 4 families: OpenAI, Google Gemini, xAI / Grok, DeepSeek)** and **Dec 2026 policy-drift updates** in `providers.json` (12 deep dossiers live in total). No ratings changed.

- **OpenAI (`openai-api` Clean, `openai-chatgpt` Caution — both unchanged).** Added deep dossiers for both surfaces (`dossiers/openai-api.json`, `dossiers/openai-chatgpt.json`). API drift: ZDR/modified retention split into 4 arrangements (Zero Data Retention, ZDR with Private Safety Processing, Private Retention with PSP, Safety Retention); non-US data residency no longer requires a Modified Retention amendment, and AU/IN/JP/AE now process in-region; `/v1/videos` retired 2026-09-24; 16 public sub-processors. ChatGPT drift: Free and Go tiers show ads that can personalize from past chats and memory (since Feb 2026); Codex and Daybreak Blue on personal accounts follow on-by-default training; Temporary Chats may keep a copy up to 30 days for safety; corrected ZDR detail to clarify ZDR is API-only (not offered on ChatGPT Enterprise).
- **Google Gemini (`google-vertex` Clean, `google-gemini-app` Caution — both unchanged).** Added deep dossiers for both surfaces (`dossiers/google-vertex.json`, `dossiers/google-gemini-app.json`). Vertex AI drift: Service Specific Terms §18 bars training by default; Grounding with Google Search now retains 3 days of de-identified query logs (down from 30 days; Maps grounding remains 30 days); Gemini 4 models add durable at-rest implicit cache (no CMEK, skipped for approved-ZDR projects); Interactions API defaults to `store=true`; Advanced AI features (Claude Fable/Mythos, CVP Claude) log 30 days with review unless enrolled in Anthropic EFS; public subprocessor page names no Gemini/Vertex AI vendors. Gemini App: hub unchanged since 2026-12-04; explicitly clarified that paid Gemini API keys through a billing-enabled Cloud project are not trained on (unlike paid Gemini App plans and free AI Studio/API).
- **xAI / Grok (`xai-api` Clean, `xai-grok-consumer` Caution — both unchanged).** Added deep dossiers for both surfaces (`dossiers/xai-api.json`, `dossiers/xai-grok-consumer.json`). Entity renamed from X.AI LLC to SpaceX Super Intelligence LLC (Nevada LLC, Austin) with canonical legal URLs on `spacexsi.com`. Oct 27, 2026 Enterprise Terms move governing law from Tennessee to Texas, add `"subject to disclosures to Customer and Customer-controlled user settings"` to the training bar (paired with discretionary credits; $150/mo credits page removed), and expand retention exceptions to Documentation and self-service settings; Sep 22, 2026 DPA requires all Personal Data to use the ZDR-Enabled API; 24 subprocessors listed. Consumer side: Oct 27 rewrite renames entity, FAQ no-sale answer narrowed to `"as defined by applicable laws"`, and new X-Subscription Consumer Terms add `"third-party models"` to the training toggle plus a safety/evaluation carve-out.
- **DeepSeek (`deepseek-api` High Risk, `deepseek-consumer` High Risk — both unchanged).** Added deep dossiers for both surfaces (`dossiers/deepseek-api.json`, `dossiers/deepseek-consumer.json`). API drift: new China-scoped Open Platform Privacy Policy (`zh-CN` only, effective 2026-11-11) explicitly permits training on de-identified API inputs/outputs unless separately agreed in writing; unsigned Model Service Cooperation Agreement PDF has no DPA/ZDR; inference endpoints (Responses, Chat Completions, Messages) are documented as stateless and Files API adds configurable expiry (1h–30d), but on-disk Context Caching is default-on and the global Privacy Policy still keeps input Personal Data for the life of the account (stateless ≠ ZDR). Replaced dead `chat.deepseek.com/downloads/` Terms URLs with canonical `cdn.deepseek.com` URLs. Consumer live Privacy Policy adds third-party search API keyword sharing and violation-based retention.

Version 1.17.0 → 1.18.0.

---

## v1.17.0 — 2026-12-10

**Deep dossier layer + 4 pilot dossiers (`anthropic-api`, `anthropic-claude`, `zhipu-zai`, `inco-api`)**, **sibling-surface switcher**, and **Dec 2026 policy updates** after re-reading live primary documents across all four pilot surfaces. Architecture and Hybrid Option A archive spec recorded in [docs/plans/2026-12-10-deep-dossiers-and-archive.md](./docs/plans/2026-12-10-deep-dossiers-and-archive.md).

- **Deep provider dossiers & sibling-surface switcher (`/p/<id>`).** Added optional `dossiers/<id>.json` files validated by `scripts/lib/dossiers.mjs` against `dossier.schema.json` and merged into `/p/<id>` at build time: executive summary, jump navigation, tier/surface/setting matrix, contract-vs-docs gaps and conflicts, subprocessors and third-party model relays, policy change history with before/after quotes, corporate legal entity details, and tracked primary sources with fetcher methods. Added an automatic sibling-surface switcher bar across all 11 multi-surface families (22 pages) so commercial/API and consumer pages cross-link clearly. Pilot dossiers shipped for `anthropic-api`, `anthropic-claude`, `zhipu-zai`, and `inco-api`.
- **Private R2 Markdown archiver & weekly 2-version retention.** Added `worker/src/archive.js` and authenticated `/__ops/archive-markdown` (batch HTML→Markdown sidecar generation + direct external Markdown ingestion for JS-rendered pages) and `/__ops/prune` (keeps current + newest previous `.html`/`.md`/`.meta.json` sibling sets per URL, protects unreported event hashes, and expires stale URLs after 90 days), wired into a Sunday `05:37 UTC` schedule and manual dispatch in `.github/workflows/ops.yml` so the 10 ms watcher cron hot path stays untouched.
- **Anthropic (Claude.ai Consumer) — Caution, unchanged.** Re-verified 2026-12-10 against Consumer Terms (eff. 2025-10-08), Privacy Policy (eff. 2026-09-10), and help-center/Claude Code docs. Added Ultra ($200/mo) tier to consumer scope and documented the Consumer Terms §4 Feedback opt-out override (thumbs up/down re-enables training and 5-year retention even when opted out).
- **Z.ai (International) — Guarded → Caution.** Both Z.ai legal docs were replaced on 2026-12-05 (`chat.z.ai/legal-agreement/*` now renders 404; canonical `sourceUrl`/`privacyUrl` moved to `docs.z.ai/legal-agreement/*`). The embedded DPA removed the prior "processed in real-time … not saved on our servers" promise; API inputs/outputs may now be retained "solely as necessary" for service delivery, abuse/security, legal compliance, or troubleshooting with no fixed window (`retention.kind` `none` → `indefinite`), automatic implicit context caching (open beta) has no announced TTL, and ZDR now requires a separate written agreement (`zdr.status` `full` → `partial`, `zdr.access` `default` → `approval`). API training stays `off` by default (with a safety/abuse/troubleshooting carve-out), keeping the row out of High Risk.
- **Anthropic (API) — Clean, unchanged.** Re-verified against live Commercial Terms, DPA, Service Specific Terms §F, retention/residency docs, and Vanta subprocessors (22 vendors). Expanded to three data-handling tiers (Legacy ZDR, self-serve permanent HIPAA readiness, EFS ZDR beta); Covered Models (`Claude Fable 5.x`, `Mythos 5.x`) contractually override ZDR under SST §F and mandate 30-day retention (`zdr.status` `full` → `partial`); added 5-year feedback and 7-year classifier-score retention details.
- **Inco (API) — Caution, unchanged.** Re-verified after the 2026-12-07 Privacy Policy update (added HubSpot tracking on the marketing Site only, not Platform). Live catalog shrank from 10 to 8 IDs (2 relayed: `glm-5.3-flash` → Z.ai Singapore, `deepseek-v4.1-flash` → DeepSeek PRC). Logged live policy-vs-catalog conflict (Privacy §3.7/§7.7 still lists MiniMax as a relay provider while the Models UI marks both MiniMax IDs as Inco-served) and corrected the DPA Annex 5 subprocessor note (Clerk and Stripe named; compute/support confidential/on-request).

Version 1.16.1 → 1.17.0.

---

## v1.16.1 — 2026-12-04

**Catalog-drift corrections (4 rows)** after re-reading each provider's live primary documents, signed out, in the orb's Chrome. Google needed the hub's "Expand all" accordion; StreamLake renders through a JS document viewer. Research notes: [policies/catalog-drift--2026-12-04.md](./policies/catalog-drift--2026-12-04.md).

- **Google Gemini App — Caution, unchanged.** Temporary chats and History-off chats are "retained with your account for around two months", not 72 hours; the Privacy Hub now reads "Last updated: December 2, 2026". Retention detail and evidence updated; the 18-month default, 3/36-month options, 3-year human-review retention and training rules are unchanged.
- **Perplexity API — Guarded → Caution.** "Zero Data Retention is not default": ZDR is now an account-level configuration "under a written agreement", the Embeddings API is the exception, and "not every model supports ZDR". The "We do not retain data sent through the Chat Completions API" sentence is gone; retention now "var[ies] by API, model, and account configuration" (`retention.kind` `none` → `silent`, `zdr.access` `default` → `approval`, `zdr.status` `full` → `partial`). No-training (ToS §2.3.3) is unchanged, so it stays out of High Risk.
- **StreamLake — High Risk → Caution.** The 2026-11-27 ToS rewrite removed the clause that let StreamLake train on Content (§4.6.3(f)) and the email revocation line; the Privacy Policy reissued the same day never mentions training. Training is now `silent` (documents read, not addressed), not `off` — a removed permission is not a no-training commitment — following the GMICloud/AtlasCloud precedent for unaddressed training. The current ToS calls Content "non-proprietary and non-confidential", recorded in notes.
- **Zhipu BigModel — High Risk → Caution.** The 2026-11-27 Privacy Policy says BigModel "原则上不会将您的数据用于模型训练或优化" without separate consent, except as law requires or as necessary to provide the service (`opt-in`, contract opt-out). The User Agreement was reissued the same day and no longer carries the "maintain and optimize" or anonymised-training clauses, so it no longer conflicts; Service Agreement §4.5 is unchanged (that document has no update date; its page metadata reads 2026-10-14). Evidence quotes in this row are Chinese copy-paste only. Caution, not off, because the "necessary to provide this service" carve-out is undefined.

Version 1.16.0 → 1.16.1. No other rows changed.

---

## v1.16.0 — 2026-11-18

**New row: JarvisLabs (API)** — rated **Guarded**, added from its [Terms of Service](https://jarvislabs.ai/termsandservice) and the [Token Factory](https://jarvislabs.ai/products/token-factory) product page. JarvisLabs publishes one legal page: the Terms carry a "Privacy Policy, Information Collection, Storage and Use Policy" section and no standalone privacy policy exists (`/privacy`, `/privacypolicy` and `/policies/*` all 404; the sitemap lists only `/termsandservice`), so both the source and privacy URLs point there. Token Factory — the OpenAI-compatible API at `models.jarvislabs.net/v1`, whose catalog is auth-gated — states "We don’t store your prompts or completions, and we don’t train on them", that it keeps no copy of a request, and that cached input bills automatically with no cache-write fee; inference runs "on Jarvislabs GPUs in our India region", and both offices are in New Delhi. The binding Terms never address inference inputs or outputs and reserve the right to retain "all information provided for as long as the information is needed", so zero retention and no-training rest on product documentation rather than a contractual term — that gap, plus no published DPA, SOC 2, BAA or status page (`status.jarvislabs.ai` does not resolve), is why the row is Guarded rather than Clean. Retention for API content is explicit, not vague, so it is not Caution. Research note archived at [policies/jarvislabs-api--2026-11-18.md](./policies/jarvislabs-api--2026-11-18.md). 97 → 98 surfaces across 86 → 87 families.

---

## v1.15.0 — 2026-11-15

**New row: Inco (API)** — rated **Caution**, added from its [Terms of Service](https://inco.ai/legal/terms/) (effective 2026-10-15), [privacy policy](https://inco.ai/legal/privacy/) and [DPA](https://inco.ai/legal/dpa/). Training is off by default for every account and needs an opt-in setting, but the "Store & Improve" setting is on by default outside European accounts, so content logs are retained and used for routing, caching, benchmarking and internal serving models. Retention is unbounded for non-European accounts ("as long as necessary for the Improvement Purposes", reviewed yearly) and 30 days for European accounts; turning the setting off stops body retention beyond the request, so ZDR is self-serve but not the default. Under the default-on Passthrough setting, three of the ten catalog ids (the standard-tier GLM 5.3, GLM 5.3 Flash and DeepSeek V4.1 Flash) are relayed to Z.ai (Singapore) and DeepSeek (PRC). Inco's own inference runs in undisclosed North America/Europe/Asia-Pacific regions and never in the PRC, Taiwan or Hong Kong; HQ is Palo Alto, California; a public DPA with SCCs exists; SOC 2 and a BAA are not published. No public status page. Caution comes from the unbounded non-EU retention and the default-on relay path, not from training, which keeps the row out of High Risk. Research note archived at [policies/inco-api--2026-11-15.md](./policies/inco-api--2026-11-15.md). 96 → 97 surfaces across 85 → 86 families.

---

## v1.14.0 — 2026-09-30

**Provider brief pages.** Every row now has its own page at `/p/<id>` (e.g. [/p/deepseek-api](https://privacywatch.wyrdwerk.com/p/deepseek-api)), generated at build: a plain-English "At a glance" box from the structured fields, training / retention / ZDR / location details, compliance, incidents, and every evidence quote with its source link and retrieval date, plus links to the row's JSON in the API. The tracker's expanded rows link to them ("Full brief →"). `sitemap.xml` is now generated at build and lists the tracker, `/api-docs` and all 96 briefs.

---

## v1.13.0 — 2026-09-30

**Public API v1.** Read-only, no key, CORS-enabled:
- `GET /api/v1/providers` — filter by category, rating, surface type, training default, ZDR access, retention kind, region, max retention days, incident flag, or a list of ids (compare); `fields=full` for complete rows.
- `GET /api/v1/providers/{id}` — one row with evidence and incidents.
- `GET /api/v1/meta` and `GET /api/v1/openapi.json`.

Implemented as small Pages Functions that read the deployed `providers.json`, so the API and the dataset can't drift. Filters and summaries live in `scripts/lib/api.mjs` (10 new tests).

**API documentation.** `docs/API.md` and a readable page at [/api-docs](https://privacywatch.wyrdwerk.com/api-docs) (linked from the site footer): endpoints, filters, field glossary, errors, caching/CORS, licence. Versioning policy: fields may be added at any time; removals, renames or changed meanings are announced here at least 30 days ahead with the old field kept working, or shipped under `/api/v2`.

**Licensing.** Dataset under CC BY 4.0 (`LICENSE-DATA.md`; quoted policy text and logos excluded); code under MIT (`LICENSE`). `providers.json` meta now carries `license` and `licenseUrl`.

**Docs.** Regular documentation brought up to date with the v2 workflow and v1.13.0 state: README (structured fields + evidence, rating precedents, watcher/issue-#2 contribution flow), agent guide in `AGENTS.md`, status notes on the superseded source-coverage audit, the completed provider backlog and both plans, `policies/index.md` audit-report index, and stale fallback dates in `index.html`.

---

## v1.12.0 — 2026-09-30

**Final 5 inference rows re-verified** (Aion Labs, MARA, Nex AGI, ModelRun, Morph) with structured fields and verbatim evidence. **All 96 rows now carry structured fields and evidence.** No rating changes.

- Nex AGI — privacy policy now names storage in Shanghai, China.
- ModelRun (Modular) — ToS (2026-07-27) §3.5 extends Derivative Data to User Generated Content sent through the platform; SOC 2 Type 2 published; HIPAA PHI prohibited.
- Morph — 90-day retention on free, 30-day on paid, ZDR on enterprise; SOC 2 Type II; enterprise DPAs.
- Aion Labs — location undisclosed (flag ❓); retention until account deletion.

Watcher backlog: every change reported in issue #2 up to comment 5903207749 (2026-09-30T03:01Z) is covered by the v1.7.0–v1.11.0 re-verification.

**Watcher: issue #2 is now an inbox.** After posting a report comment, the watcher reopens issue #2 (best-effort PATCH with the existing Issues:write token). Maintainers close #2 once a research cycle has processed every comment; a closed issue means nothing is pending. Research PRs reference the last processed comment ("Processes #2 up to comment <id>").

---

## v1.11.0 — 2026-09-30

**Long-tail inference providers re-verified (52 rows)** with structured fields and verbatim evidence (coverage 91/96). Research ran in 12 Amp threads (low, medium, and a GLM-5.3 Flash retry); maintainer re-checked every rating change and all "training silent" conclusions against live pages.

Rating changes:
- Relace — **Caution → Clean.** A published ZDR policy (2026-09-21) excludes API platform content from training and retention.
- Venice — **Clean → Guarded.** Training is contractually off and ZDR is in the privacy policy, but Venice's own privacy page warns that Anonymous-mode frontier providers "see and likely save your prompt".
- Decart — **Clean → Guarded.** Training off by default, but no ZDR is documented; personal data is retained until deletion.
- SambaNova — **Clean → Guarded.** Cloud terms limit Customer Content use "solely to the extent necessary to provide the Service", but no ZDR or post-termination deletion period is documented.
- Meta Llama API — **Guarded → Caution.** Content is retained "as needed" with no ordinary maximum (vague retention); Discounted tier permits training.
- DekaLLM — **Guarded → Caution.** Temporary storage with a scheduled deletion whose duration is not published.

Correction to v1.10.0:
- Groq — training was recorded as `silent`; the GroqCloud Services Agreement says "Groq is not permitted to use Inputs or Outputs for training or fine-tuning any AI Model Services or other models, unless explicitly granted permission or instructed by Customer." Now `off`.

Held after review (research suggested a change, evidence didn't support it):
- Fish Audio stays **High Risk** — the live Terms still say Usage Data and Content "may be used to develop, train, or enhance artificial intelligence or machine learning models".
- StepFun stays **Caution** — the explicit training clause is scoped to Startup/early-access programs; the general grant is an any-purpose licence (Krea precedent). Location corrected to US servers.
- Baseten stays **Clean** with its incident flag (flags are additive).
- StreamLake's incident flag stays off — parent Kuaishou's Feb 2026 fine was content regulation, recorded in notes (Entity List precedent).

Notable corrections: US or "global" flags replaced with the regions each policy actually names (❓ where none are named) across ~30 rows; new or fixed source URLs for AI21, SambaNova, GMICloud, Relace, Runway, Sourceful, Chutes and Darkbloom; Deepgram adds EU/AU/IN endpoints; Tencent TokenHub ZDR in SG/DE/US; NextBit publishes an EU (Spain) endpoint with zero retention; Phala's DPA names US/India/France; Perceptron's Terms and Privacy Policy conflict on training.

Not yet covered: Aion Labs, MARA, Nex AGI, ModelRun and Morph (added in v1.12.0).

---

## v1.10.0 — 2026-09-30

**Major inference hosts re-verified (12 rows)** with structured fields and verbatim evidence (coverage 39/96). Research ran in Amp threads (two low, one medium); maintainer checked the Together and Cohere wording live.

Rating changes:
- Together AI — **Clean → Caution.** Current docs: "By default, Together stores the prompts you send and the responses models return, and may use them for product improvements." No automatic deletion period; admins can switch storage off (ZDR). Training sharing stays opt-in.
- Cohere — **Clean → Caution.** Enterprise Data Commitments: "You can opt out from your prompts and generations being used to train Cohere models in your dashboard settings" — i.e. training is on unless you opt out. Logged prompts auto-deleted after 30 days, with exceptions.
- DeepInfra — **Guarded → Clean.** Terms now commit to Zero Data Retention and no training on Customer Data; standard inference is memory-only (bulk/image exceptions disclosed; Google/Anthropic models follow those providers' policies).
- Cloudflare Workers AI — **Clean → Guarded.** Training off, but live docs no longer document ZDR or an inference retention period.

Corrections:
- Fireworks — Response API stores conversations 30 days by default (open-model inference remains ZDR by default); GLOBAL default plus regional options.
- Nebius — docs now say customer content is not used to train models; speculative-decoding retention is separate and stored in Finland; ZDR is a self-serve account setting.
- Groq — API data page doesn't explicitly address training (`silent`); abuse logs up to 30 days; ZDR via Data Controls.
- Mistral — API data is not used for training (separate from Vibe); 30-day retention; ZDR by request. Docs page 404'd, so `sourceDate` unchanged.
- Perplexity — Chat Completions is ZDR by default, but the Search API addendum allows retention and product use; US location isn't stated.
- SiliconFlow — the .com policy doesn't support the archived no-storage claim; retention unspecified.
- Amazon Bedrock — ZDR by default with a `data_retention_mode` API. Azure — modified abuse monitoring is an application, not an enterprise-only contract; the 30-day abuse-storage sentence is gone.

---

## v1.9.0 — 2026-09-30

**Crof AI removed (defunct).** Row, logo and mapping dropped; the archived policy snapshot stays in `policies/` for the record. 96 surfaces across 85 families.

**Coding tools re-verified (9 rows)** with structured fields and verbatim evidence (coverage 27/96). Research ran in Amp threads (low mode, Fast); maintainer spot-checked Cursor's data-use page and Wafer's policy URLs.

Rating changes:
- Wafer AI (Privacy tier) — **Clean → Caution**, Wafer AI (Standard) — **Guarded → Caution.** Wafer's privacy policy URL now returns 404 and its compliance portal page is an empty shell, so current terms can't be checked (the rubric's opaque-after-live-check case). Structured values come from the May 2026 archived policy; current docs confirm a per-request/account-level ZDR control. `sourceDate` unchanged.

Corrections:
- Cursor — Privacy Mode is available on Free and Pro (on by default for Enterprise), not only Teams/Enterprise. Processing is not US-only: infrastructure spans US, Europe and Singapore, with worldwide inference providers. ZDR has exceptions (abuse investigations, non-ZDR models, own API keys).
- OpenCode Go — model table now includes Contributor models that allow training and are not ZDR; retention 0–30 days depending on model. Previously cited US/EU/Singapore regions are no longer stated.
- OpenCode Zen — the unpaid-account improvement clause doesn't name model training (`silent`); the earlier Cloudflare R2 prompt-storage claim isn't supported by current pages.
- HyperAgent — subprocessors retain up to 30 days (a ceiling, not a floor); no ZDR offering documented; regions unspecified.
- Neuralwatt — anonymized semantic representations may be kept for caching with no stated period.
- CommandCode — hosted AI request content may be retained up to 30 days; no in-house training, but upstream no-training depends on the provider unless strict ZDR mode is used; SOC 2 still in progress.

---

## v1.8.0 — 2026-09-30

**Chinese providers re-verified against live sources (10 rows)** and given structured fields with verbatim evidence (coverage 18/97).

Rating changes:
- Moonshot Kimi App — **Caution → High Risk.** Privacy Policy v2 (effective 2026-08-31) names the Beijing entity and PRC-only storage; content is used for model training unless you ask customer service to stop (with identity verification). May 2025: named by a Chinese government notice among 35 apps collecting personal data unrelated to their function (incident flag added).
- Zhipu BigModel (China) — **Caution → High Risk.** Sep 2026 User Agreement allows use of service data unless otherwise agreed, anonymized data for training without consent, and a perpetual licence; China-only.

Corrections:
- DeepSeek API — the Open Platform Terms (effective 2026-04-29) are a Specific Agreement to the general Terms of Use, so the §4.3 training clause and its opt-out ("Improve the model for everyone" toggle, or privacy@deepseek.com) apply to the API. Retention is account lifetime, not indefinite. Incidents now itemized (7 confirmed).
- DeepSeek App — source URLs moved from the dead deepseek-en.com mirror to cdn.deepseek.com.
- MiniMax API — ToS §3 allows use of input and output "to provide, maintain, develop, and improve our Services" (was "silent"); US storage is stated, not inferred. Rating unchanged (improvement language, not explicit training).
- MiniMax Hailuo — operator is Nanonoble Pte. Ltd. (Singapore); earlier "anonymized", "30 days post-deletion" and "China/PIPL" claims were not supported by the policy.
- Moonshot Kimi API — ToS (Jul 2026) permits training unless agreed in writing, while the help FAQ says API data is never trained on: recorded as `conflicting`. Enterprise ZDR now offered directly. The Sep 2026 Anthropic routing allegation is recorded as unconfirmed.
- Alibaba Qwen — the ZDR page cited earlier now redirects to a page without a ZDR statement; Model Studio stores call data in-region with no stated duration. Rating kept at Guarded (training off, public DPA, SOC 2 Type 2).
- Xiaomi MiMo — international data hosted in the Netherlands and Singapore; international privacy policy URL; Service Agreement dated 2026-07-07.
- Zhipu Z.ai — individual-user retention is "as long as you have an account".

The US Entity List designation of Zhipu (Jan 2025) is noted in both Zhipu rows but is not treated as a privacy incident (export control, not a data event).

---

## v1.7.0 — 2026-09-30

**Structured fields (v2 pilot).** Optional machine-readable fields alongside the existing text: `training.default`/`optOut`, `retention.kind`/`days`, `zdr.access`, `location.regions`, `compliance` (DPA, SOC 2, HIPAA BAA), `incidents[]`, and `evidence[]` (URL + verbatim quote + retrieval date). Spec: [docs/plans/2026-09-30-schema-v2.md](docs/plans/2026-09-30-schema-v2.md). `npm run validate` enforces the vocabularies and evidence rules and reports coverage (8/97).

**US Frontier re-verified against live sources (8 rows).** Corrections:
- Anthropic Claude.ai — **Guarded → Caution.** Training is no longer opt-in only: the Privacy Policy (effective 2026-09-10) trains on Inputs/Outputs "unless you opt out"; safety-flagged chats are used regardless. Retention detail adds 2-year flagged-chat and 7-year safety-score retention.
- Anthropic API — storage is US, but inference may run globally by default (US-only inference at 1.1x). Anthropic is processor for Microsoft Foundry.
- OpenAI API — 10 residency regions + global default; the 10% uplift applies to data-residency endpoints, not ZDR. Incident flag added: Nov 2025 Mixpanel vendor breach (account profile data).
- OpenAI ChatGPT — incident flag added (Mar 2023 breach, Mar 2023 Italy ban, Dec 2024 Garante fine later annulled).
- Google Vertex — retention exceptions documented (90-day abuse flags, 3-day Search grounding, Interactions API storage); multi-region.
- Google Gemini App — retention is 18-month auto-delete by default (72h with Keep Activity off; 3 years if human-reviewed), not "until deleted"; location unspecified.
- xAI API — default endpoint may route between regions (US-only via `us.api.x.ai`); ZDR now self-serve.
- xAI Grok consumer — incident flag added (Irish DPC actions, Aug 2025 shared-chat indexing, Jan 2026 Indonesia/Malaysia blocks); location unspecified.

x.ai and openai.com/help.openai.com block automated fetches; Grok consumer and ChatGPT evidence uses the 2026-05-27 archived snapshots (dated accordingly) and those rows keep their earlier `sourceDate`.

---

## v1.6.1 — 2026-09-15

**Light mode default.** WyrdWerk cream/ink/teal palette is now the default theme. Dark mode remains available via the header toggle (`localStorage`).

**Rating legend.** Caution now includes opaque/silent public pages after a live check (GMICloud, AtlasCloud). That is not a finding that they train. Unverified is reserved for documents that exist but never mention API inputs/outputs (Ionstream).

**Full 97-surface audit.** Pass 3 corrected Unverified rows that had training/improvement language in **privacy policies or later ToS sections**, not only the first ToS page: CoreWeave → Caution (PP inputs/outputs + AI/ML), NVIDIA API Catalog → High Risk (§3.3(iv) User Content including AI models), io.net → High Risk (§9 non-confidential UGC), Modular → Caution (§4.2 perpetual Derivative Data), DigitalOcean/GMICloud/AtlasCloud → Caution (vague or silent). Ionstream remains Unverified. Notes: [policies/AUDIT_2026-09-15.md](policies/AUDIT_2026-09-15.md).

**Provider logos from Logo.dev.** Local 64px PNGs for all 86 families in `assets/logos/` (`npm run logos`). The site does not call img.logo.dev in the browser.

---

## v1.6.0 — 2026-09-13

**OpenRouter batches 4+5: 23 new providers.** Added Chutes, Venice, Mancer, NextBit, AkashML, Phala (Redpill), Inference.net, Novita AI, FriendliAI, Parasail, Open Inference, Ionstream, Darkbloom, Sail Research, Perceptron, Inceptron, DekaLLM (Cloudeka), StreamLake, Aion Labs, MARA, Nex AGI, ModelRun (Modular), and Morph — researched from primary terms-of-service and privacy documents with quotes. Highlights: Chutes, Venice, NextBit, AkashML, Novita AI, Inceptron, and MARA are training-off by default with documented zero-retention or transient-only processing (rated Clean); Parasail, Darkbloom, Sail Research, DekaLLM, and Morph are training-off with thinner retention documentation (Guarded); FriendliAI (free-tier training rights over Customer Materials), Perceptron (consumer-tier training), Inference.net (undocumented retention), and Open Inference (conflicting ToS opt-out vs privacy-policy no-training language) are Caution; StreamLake (training on Content with email-only opt-out) and Nex AGI (training on with open-ended retention, processed in China) are High Risk. Mancer, Phala (Redpill), Ionstream, Aion Labs, and ModelRun (Modular) leave the API data lifecycle undocumented and are rated Unverified. Incident recorded for StreamLake: parent Kuaishou's Feb 2026 ¥119.1M cyberspace-regulator fine — a corporate content-regulation penalty, not an API data breach. 74 → 97 surfaces across 63 → 86 families.

## v1.5.0 — 2026-09-13

**OpenRouter batches 2+3: 22 new providers.** Added Modal, Baseten, CoreWeave, DigitalOcean (GenAI), Crusoe (Managed Inference), io.net, GMICloud, AtlasCloud, NVIDIA (API Catalog), Reka AI, Thinking Machines (free research API), Inception Labs, Sakana AI, Poolside, Relace, Decart, Liquid AI, Runway, Krea, HeyGen, Fish Audio, and Sourceful — researched from primary terms and privacy documents with quotes. Highlights: Crusoe's OpenRouter Managed Inference ToS and Decart's Cogito API terms are training-off by default with no-disk-storage/no-retention defaults (rated Clean); Modal is training-off by default with customer-selectable processing regions (Guarded — a July 2026 customer-account compromise by an OpenAI-operated rogue agent affected one customer's public endpoint, not Modal's platform, so it stays below the incident flag). Thinking Machines' free research tier, Liquid AI, Runway, and Fish Audio grant training rights with no documented opt-out (High Risk). Reka AI and Sourceful are training-off only on paid tiers; Inception Labs, Sakana AI, Poolside, Relace, and HeyGen are training-on by default with opt-outs (Caution). Baseten, CoreWeave, DigitalOcean GenAI, io.net, GMICloud, AtlasCloud, NVIDIA API Catalog, and Krea leave training undocumented (Unverified). Confirmed incidents recorded for Baseten (GitHub PAT-takeover researcher disclosure), DigitalOcean (2021 billing-data breach), and io.net (April 2024 GPU metadata attack) — Modal's July 2026 rogue-agent event is documented in notes but stayed below the confirmed-incident bar. 52 → 74 surfaces across 41 → 63 families.

---

## v1.4.0 — 2026-09-13

**OpenRouter batch 1: 9 new inference providers.** Added StepFun, Baidu Qianfan, ByteDance Seed (BytePlus ModelArk), Tencent Cloud (TokenHub), Upstage (Solar), Meta (Model API), Deepgram, Voyage AI, and Black Forest Labs (FLUX) — researched from primary terms-of-service documents with quotes. Highlights: BytePlus ModelArk and Tencent TokenHub are training-off by default with documented ZDR conditions; Black Forest Labs' FLUX API terms grant training rights with no opt-out (rated High Risk); Deepgram and Voyage AI are training-on by default with self-serve opt-outs (rated Caution). StepFun's research notes record the joint CISA/NSA/FBI advisory AA26-251A alleging unauthorized distillation — an allegation, kept below the confirmed-incident bar. 43 → 52 surfaces across 41 families.

---

## v1.3.9 — 2026-06-28

**Inference expansion + logo standardization.** Added 10 new inference providers (Groq, Cohere, Mistral, Perplexity, Cloudflare, Amazon Bedrock, Azure, AI21, Cerebras, SambaNova). Updated 15 existing providers with canonical ToS URLs from OpenRouter's curated index. Replaced all 32 provider logos with official SVGs from models.dev CDN. README updated to reflect 43 tracked surfaces across 32 provider families.

---

## v1.3.9 — 2026-06-09

**Public README cleanup.** Removed internal Cloudflare/DNS/deploy runbooks from the public README; replaced with a brief deployment summary. Updated GitHub repository description to reflect 33 tracked surfaces.

---

## v1.3.8 — 2026-06-09

**Cloudflare project alignment.** Updated Wrangler, deploy script, and ops defaults to the `privacywatch` Pages project and `privacywatch.pages.dev` fallback hostname. Simplified README deployment notes now that the custom domain cutover is complete.

---

## v1.3.7 — 2026-06-09

**PrivacyWatch rename.** Rebranded user-facing copy, public dataset metadata, SEO tags, structured data, GitHub links, and production URL references from PolicyWatch to PrivacyWatch. Public canonical now targets `privacywatch.wyrdwerk.com` while internal Cloudflare Pages slugs remain unchanged for now.

---

## v1.3.6 — 2026-06-08

**Migrate to Cloudflare Git integration.** Removed GitHub Actions deploy workflows and repo token requirements. Production auto-deploy now via Cloudflare Pages dashboard Git linkage; README documents one-time Direct Upload cutover and dashboard-only redirect setup.

---

## v1.3.5 — 2026-06-08

**Deploy automation.** GitHub Actions auto-deploy on push to `main`, legacy redirect workflow, bulk redirect setup script, and README secrets/operations guide. Added `package-lock.json` for CI.

---

## v1.3.4 — 2026-06-08

**GitHub repository rename.** Repository moved to `WyrdWerk/policywatch`. Updated GitHub links in UI and `providers.json` maintainer field; removed remaining legacy product-name references from docs.

---

## v1.3.3 — 2026-06-08

**Custom domain canonical URLs.** Point SEO metadata, sitemap, and robots at `policywatch.wyrdwerk.com`. Added README custom-domain setup guide and `npm run deploy:legacy-redirect` for the pre-migration Pages hostname.

---

## v1.3.2 — 2026-06-08

**Pages project migration.** Created Cloudflare Pages project `policywatch` and pointed deploy/canonical URLs at `policywatch-8j7.pages.dev`. Bare `policywatch.pages.dev` is unavailable; legacy Pages hostname now redirects to the new deployment.

---

## v1.3.1 — 2026-06-08

**PolicyWatch branding.** User-facing product name set to PolicyWatch across UI, public data metadata, schema title, and internal policy docs.

---

## v1.3.0 — 2026-06-08

**Production recovery and release hygiene.** Restored wiped dashboard rendering, hardened frontend bootstrap, and tightened deploy output.

### Frontend fixes
- Fixed startup crash caused by missing `#footerDate` element blocking `init()` and `/providers.json` fetch
- Closed malformed toolbar markup (unclosed `.search-wrap`) that broke filter layout
- Added defensive data-load validation, explicit error state, and URL-param sanitization
- Escaped helper-rendered badge/ZDR fields; improved keyboard sort, search labeling, and dark-mode badge tokens
- Header/footer dates and hero count now sync from `providers.json` `meta` after load

### Release / deploy
- Added curated `dist/` build (`npm run build`) so production no longer publishes internal `policies/` archives
- Tightened cache headers for `/index.html` and `/providers.json` to avoid stale post-deploy content
- Aligned `meta.version`, `package.json`, and public copy to v1.3.0 / 33 tracked surfaces
- Standardized coding category label to "Coding Tools"

---

## v1.2.0 — 2026-06-07

**Audit-driven updates.** Verified all 33 entries against PolicyWatch NotebookLM (157 sources). 5 factual corrections applied; no rating changes.

### Policy updates
- **xAI / Grok — API:** ZDR label updated from "Enterprise Vault (functional)" to "Yes — ZDR-Enabled API" — May 12, 2026 Enterprise ToS formally names and defines the product. Deletion timeline: within 1 hour of inference or response delivery. Training prohibition now explicit in ToS.
- **Alibaba / Qwen — API:** Added caveat to location detail — May 29, 2026 Product ToS uses generic location language for Model Studio with no specific regional binding; specific endpoint guarantees remain in Qwen Cloud ZDR docs.
- **Nebius AI — API:** ZDR access method corrected — ToS specifies onboarding form or email (tokenfactory-support@nebius.com), not a self-serve UI toggle. Label updated from "self-serve, all tiers" to "onboarding form or email."

### Source gap fixes
- **Google Gemini App / AI Studio:** Source URL corrected from 404 (`ai.google.dev/gemini-api/docs/faq`) to Gemini Apps Privacy Hub (`support.google.com/gemini/answer/13594961`, last updated May 19, 2026). sourceDate updated to 2026-05-19.
- **SiliconFlow:** Source updated from Chinese-language privacy policy to English Terms of Service (`docs.siliconflow.com/en/legals/terms-of-service`) which explicitly restricts Interaction Data use. Training prohibition remains implicit only; Caution rating unchanged.

---

## v1.1.0 — 2026-06-01

**Schema refinements.** Separated API vs consumer surfaces into distinct entries. Rating system formalized with 5 tiers.

- **Dual-surface tracking**: Providers with separate API and consumer products (OpenAI, Anthropic, Google Gemini, xAI/Grok, Moonshot AI/Kimi, Zhipu AI/GLM, MiniMax, DeepSeek, Cursor, OpenCode, Wafer AI) split into distinct entries per surface
- **Rating system finalized**: 5-tier system formalized: Clean 🟢, Guarded 🟡, Caution 🟠, High Risk 🔴, Unverified ⚫
- **Incident flag 🚩 introduced**: Additive marker for confirmed security breaches, regulatory actions, or government bans

---

## v1.0.0 — 2026-05-27

**Initial release.** 22 provider families across 4 categories researched and documented (33 surfaces after dual-surface splits in v1.1).

### Providers added
- OpenAI (API + ChatGPT)
- Anthropic (API + Claude.ai)
- Google Gemini (Vertex AI / Paid API + Gemini App / AI Studio)
- xAI / Grok (API + Grok.com / X)
- Alibaba / Qwen (DashScope API)
- Moonshot AI / Kimi (API + Kimi App)
- Zhipu AI / GLM (BigModel China + Z.ai International)
- MiniMax (API + Hailuo AI)
- DeepSeek (API + Chat App)
- Xiaomi MiMo (Cloud API)
- Fireworks AI
- Together AI
- DeepInfra
- Nebius AI
- SiliconFlow
- Cursor (Privacy Mode ON + Privacy Mode OFF)
- OpenCode (Go tier + Zen free tier)
- HyperAgent
- Crof AI
- Wafer AI (Privacy tier + Standard)
- Neuralwatt
- CommandCode

### Research notes
- All data sourced from primary sources: official privacy policies, ToS, DPAs, API documentation
- Chinese providers assessed against PIPL (Personal Information Protection Law) framework
- DeepSeek rated High Risk 🔴🚩 based on: explicit China storage for all users, training on by default (API + consumer), January 2025 database breach (1M+ records), Korea PIPC corrective order (April 2025), government bans by NASA/DoD/Congress/Australia/Italy/Taiwan
- Alibaba/Qwen rated Guarded 🟡 as strongest Chinese provider — ZDR built-in baseline, training off, multi-region endpoints

---

*To add an entry: `[YYYY-MM-DD] ProviderName — description of policy change — source URL`*

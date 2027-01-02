# The Fine Print

_Formerly PrivacyWatch. Old `privacywatch.wyrdwerk.com` links redirect here._

**LLM data privacy, retention, and model training tracker.**

Who stores your prompts? Who trains on them? Researched from primary sources — privacy policies, ToS, DPAs, and API docs.

**156 product profiles across 122 names** (check each row's `sourceDate`).

**Live:** [thefineprint.dev](https://thefineprint.dev)

---

## What this tracks

For each provider surface, we research and document a human-readable summary (`label`/`detail`) plus machine-readable structured fields. Every structured value is backed by an `evidence[]` entry: a verbatim quote from the primary source, its URL, and the retrieval date. `silent` means we read the provider's documents and they don't address the field — a missing field means not researched yet.

| Field | Structured as | What it means |
|---|---|---|
| **Training use** | `training.default`, `training.optOut` | Is your data used to train or fine-tune models? (includes default on/off and how to opt out) |
| **Zero Data Retention (ZDR)** | `zdr.access` | Does a ZDR option exist, and what tier unlocks it? |
| **Retention duration** | `retention.kind`, `retention.days` | How long is your data stored? |
| **Content & IP rights** | `rights.*` (14 subfields) | Who owns inputs/outputs, content license scope and modifiers, opt-out effect on prior licenses, third-party sharing, and IP indemnity? |
| **Data location** | `location.regions` | Where is data processed and stored? (ISO country codes, `EU`, `GLOBAL`) |
| **Compliance** | `compliance.dpa/soc2/hipaaBaa` | DPA availability, SOC 2, HIPAA BAA |
| **Incidents** | `incidents[]` | Confirmed breaches, regulatory actions, government bans (with sources) |
| **Evidence** | `evidence[]` | Verbatim quote + source URL + retrieval date per field |
| **Rating** | `rating` | Overall assessment: Clean, Guarded, Caution, High Risk or Unverified |

Vocabularies are defined in [`scripts/lib/v2-fields.mjs`](./scripts/lib/v2-fields.mjs), mirrored in [`providers.schema.json`](./providers.schema.json), and enforced by `npm run validate`.

## Providers covered

**156 profiles across 122 names.** A product can have several profiles when its plans or deployment modes have different data practices. Categories describe function. Use the region filter for documented processing locations.

**Inference (88):** AI21 · Aion Labs · AkashML · Alibaba / Qwen · Amazon Bedrock · Anthropic · AtlasCloud · Azure · Baidu · Baseten · Black Forest Labs · Boundless · ByteDance · Cerebras · Chutes · Cloudflare · Cohere · CoralBricks · Crusoe · Darkbloom · Decart · DeepInfra · DeepSeek · Deepgram · DekaLLM (Cloudeka) · DigitalOcean · ElevenLabs · Fireworks AI · Fish Audio · FriendliAI · Google Gemini · Groq · HeyGen · Inceptron · Inco · Inference.net · JarvisLabs · Krea · Liquid AI · MARA · Mancer · Meta · MiniMax · Mistral · ModelRun (Modular) · Moonshot AI / Kimi · Morph · NVIDIA · Nebius AI · Neuralwatt · Nex AGI · NextBit · Novita AI · Open Inference · OpenAI · Parasail · Perceptron · Perplexity · Phala (Redpill) · Reka AI · Relace · Runway · Sail Research · Sakana AI · SambaNova · SiliconFlow · Sourceful · StepFun · StreamLake · Tencent Cloud · Thinking Machines · Together AI · Upstage · Venice · Voyage AI · Wafer AI · Xiaomi MiMo · Zhipu AI / GLM · Zro · xAI / Grok

**Apps & Agents (15):** Anthropic · Decart · DeepSeek · Executor · Google Gemini · HyperAgent · Meta · MiniMax · Moonshot AI / Kimi · OpenAI · OpenDesign · Perplexity · xAI / Grok

**Coding Tools (37):** Aider · Amp · Augment Code · Capy · Claude Code · Cline · CommandCode · Continue · Cursor · Devin · Factory · GitHub Copilot · Google Antigravity · Goose · Hoplite · Kilo · Kiro · Mistral Vibe Code · OpenAI Codex · OpenCode · OpenHands · Orca · Paseo · Pi · Reason Machines · Replicas · T3 Code · Zed

**Gateways (5):** Executor · OpenCode · OpenDesign · OpenRouter

**Compute (6):** CoreWeave · GMICloud · Ionstream · Modal · Thinking Machines · io.net

**Sandboxes (5):** Blaxel · Daytona · E2B · InstaBox · Sprites

(Crof AI was removed from the dataset in v1.9.0 as defunct; its snapshot stays in `policies/` for the record.)

**Site:** the home page is a directory of every provider family, grouped by category, with a one-line summary generated from the structured fields; [/compare](https://thefineprint.dev/compare) keeps the full table (including a sortable **Rights** column for content license scope, output ownership and license modifiers from Terms, plus a license-scope filter dropdown), where checkboxes select 2–6 profiles to open a shareable side-by-side comparison sheet at `/compare/custom` (also available directly with dropdown pickers, optional per-column plan rows, a frozen compact provider header row while scrolling, and a **Download image** menu that exports Landscape, Portrait or A4 comparison summary cards with scoped retention labels and a summary-only notice).

**Provider briefs:** every row has its own page at `/p/<id>` (e.g. [/p/openai-api](https://thefineprint.dev/p/openai-api)). Each dossier compares the relevant plans or features, explains limits in the policies and links to the sources behind the rating.

**One-pager cards:** every brief has a **Download image** button that saves a shareable card in one of three sizes: Portrait (1080 × 1350), Landscape (1200 × 630) or A4 (794 × 1123). Each card carries the rating, four plain-English tiles, the short version, contract warnings and the footer credit. The build writes the cards as SVG to `/cards/<id>-<shape>.svg`; the page draws that SVG on a canvas at 2x and downloads a PNG, falling back to the SVG when the browser cannot draw it. A dossier's optional `keyPoints` (3–4 bullets, 160 characters each) are the card's short version; without them the card uses the first two sentences of the overview.

**For agents:** [/llms.txt](https://thefineprint.dev/llms.txt) lists every surface with its rating and links to a Markdown copy of each brief at `/p/<id>.md`. Brief pages carry schema.org Dataset JSON-LD and `<link rel="alternate">` tags pointing at their Markdown and JSON forms. All of it is generated at build from `providers.json` and `dossiers/`; only the top of `llms.txt` is hand-written, in `llms-intro.md`.

**Link previews and focused comparison:** every HTML page sends Open Graph and Twitter `summary_large_image` tags with a versioned 1200 × 630 card. The directory card is picked from four count tiers at build time; `/compare/chatgpt-vs-api` has its own card and compares the existing ChatGPT and OpenAI API dossiers with switchable plans and dated sources.

Public dataset: [`providers.json`](./providers.json) · Schema: [`providers.schema.json`](./providers.schema.json) · API: [`/api/v1`](#api) · Licence: CC BY-SA 4.0

**Data sources:** Primary research from provider privacy policies, ToS, DPAs, and API docs — every structured value carries a verbatim evidence quote with its source URL and retrieval date. Cross-referenced with [OpenRouter](https://openrouter.ai)'s curated ToS index. A Cloudflare Worker watches every `sourceUrl` 3× a day and reports detected changes to [issue #2](https://github.com/thelaggingway/PrivacyWatch/issues/2) (see [Contributing data updates](#contributing-data-updates)). Brand marks are local PNGs in `assets/logos/`, refreshed from [Logo.dev](https://www.logo.dev/docs/logo-images/introduction) via `npm run logos` (publishable key, never shipped to the browser).

---

## API

Read-only JSON API, no key required. Responses are CORS-enabled and cached for an hour.

**Full reference:** [`docs/API.md`](./docs/API.md) · rendered page at [`/api-docs`](https://thefineprint.dev/api-docs) · OpenAPI spec at [`/api/v1/openapi.json`](https://thefineprint.dev/api/v1/openapi.json)

| Endpoint | Returns |
|---|---|
| `GET /api/v1/providers` | Summary rows; filter with `category`, `rating`, `surfaceType`, `training`, `zdr`, `retention`, `region`, `maxRetentionDays`, `incident`, `ids` (compare), `licenseScope`, `licenseTraining`, `inputOwnership`, `outputOwnership`, `optOutLicenseEffect`, `fields=full` |
| `GET /api/v1/providers/{id}` | One full row, including `evidence[]` (source URL + verbatim quote + retrieval date) and `incidents[]` |
| `GET /api/v1/meta` | Version, licence, counts, filter vocabularies, endpoint map |
| `GET /api/v1/openapi.json` | OpenAPI 3.1 spec |
| `GET /api/search?q=` | Semantic search over archived policy text |

Examples:

```
/api/v1/providers?training=off&zdr=default,self-serve&region=EU
/api/v1/providers?category=inference&maxRetentionDays=30
/api/v1/providers?ids=openai-api,anthropic-api,google-vertex&fields=full
```

Filter values: comma-separate or repeat a parameter for OR; different parameters combine with AND. `silent` means we read the provider's documents and they don't address the field.

---

## Rating system

| Rating | Meaning |
|---|---|
| 🟢 Clean | Training off by default, ZDR documented, clear policy |
| 🟡 Guarded | Generally safe with documented caveats |
| 🟠 Caution | Training on by default, vague retention, **or** published pages that stay silent/opaque after a live check (not evidence they train) |
| 🔴 High Risk | Training on with weak opt-out, confirmed breach or gov bans |
| ⚫ Unverified | We have a document but it never addresses API inputs/outputs at all — not a missing review, and not the same as Caution-for-opacity |

A 🚩 incident flag is additive — it marks confirmed security breaches, regulatory actions, or government bans on top of the base rating.

**Precedents** applied in the 2026-09-30 audit (recorded in CHANGELOG v1.7.0–v1.12.0):

- "Improve the Services" wording that never names model training → **Caution**, not High Risk.
- Export-control listings and parent-company content fines go in the row's notes, **not** the incident flag.
- The incident flag is additive: it never changes the base rating.
- No documented ZDR caps a row at **Guarded** at best.
- For `clientOnly` tools, assume ZDR is enabled on each model route. Count prompts, code, files and replies retained by the vendor or its processors. Local history on your own machine or server does not count. Report content-free metadata separately. Documented non-collection qualifies as content ZDR and rules out training on that content for that route. Distinguish that finding from a contractual promise. Check optional uploads, sync, traces and hosted features separately.
- China-mainland storage is recorded in `location` and weighed with training, retention and ZDR; on its own it does not make a row High Risk. China-mainland pages with vague retention and no ZDR rate **Caution** (e.g. `zhipu-bigmodel`, `seed-volcengine`, `tencent-cloud-cn`); those that also train by default with a weak opt-out rate High Risk (e.g. `minimax-code-cn`).
- Vague or unbounded retention → **Caution**.
- `silent` (we read the document and it doesn't say) is not the same as missing (not researched); ⚫ Unverified means the document never addresses API data at all.

---

## Contributing data updates

Provider data lives in [`providers.json`](./providers.json). Each row carries human-readable `label`/`detail` text plus structured fields (vocabularies in [`scripts/lib/v2-fields.mjs`](./scripts/lib/v2-fields.mjs), enforced by [`providers.schema.json`](./providers.schema.json) and `npm run validate`). When a policy changes:

1. **Research from primary sources only** — the provider's privacy policy, ToS, DPA, or API docs. Never infer from industry norms.
2. **Edit both layers**: update the relevant `label`/`detail` text *and* the structured fields (`training`, `retention`, `zdr`, `location`, `compliance`, `incidents`, `rights`).
3. **Add evidence**: an `evidence[]` entry per field you touched — source URL, **verbatim quote**, and retrieval date (`retrieved`). A quote may be omitted only when the value is `silent`. `silent` = we read the document and it doesn't address the field; a missing field = not researched yet. Never conflate the two.
4. **Update `sourceDate`** on the row to the verification date.
5. **Bump the version**: `meta.version` in `providers.json` *and* `version` in `package.json` (they must match — `npm run validate` checks), update `meta.lastUpdated`, and log the change in [`CHANGELOG.md`](./CHANGELOG.md).
6. **Run the checks**: `node --test tests/*.test.mjs`, `npm run validate` (prints structured-field coverage), `npm run build` — all must pass.
7. **Open a PR** that references the watcher report it processes: "Processes #2 up to comment `<id>`".

**Watcher / issue #2:** the watcher Worker checks every policy URL 3× a day and posts detected changes as comments on [issue #2](https://github.com/thelaggingway/PrivacyWatch/issues/2), which it reopens. Maintainers close #2 once a research cycle has processed every comment — a closed issue means nothing is pending.

Each row links to its official `sourceUrl` on the live dashboard.

---

## Deployment

The Fine Print is a static site hosted on Cloudflare Pages. Pushes to `main` trigger an automatic build (`npm ci && npm run build && npm run validate`) and deploy the `dist/` output. No secrets are stored in this repository.

---

## Caveats

- **Not legal advice.** This is a good-faith summary of public policy documents.
- **Policies change.** Always verify with primary sources before making compliance decisions.
- **"Unknown" ≠ safe.** ⚫ Unverified means the cited document never addresses API data — not that the provider is clean. 🟠 Caution on a silent/opaque host means we looked and they still don’t say; it is not a finding that they train.
- Research dates: all 156 rows in `providers.json` carry `sourceDate` values from `2026-12-10` to `2027-01-02`. Always check the per-row `sourceDate` and the `retrieved` dates in `evidence[]` before relying on a claim.

---

## License

- **Data** (`providers.json`, API responses, The Fine Print research notes): [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) — credit "The Fine Print by WyrdWerk" and share adaptations under the same licence. Quoted policy text and logos belong to their owners. See [`LICENSE-DATA.md`](./LICENSE-DATA.md).
- **Code**: [AGPL-3.0-only](./LICENSE).

---

Maintained by [WyrdWerk](https://wyrdwerk.com)

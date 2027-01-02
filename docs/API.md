# The Fine Print API

Read-only JSON API over The Fine Print dataset: 156 LLM provider surfaces with data privacy, retention, model-training, zero-data-retention, and content & IP rights fields, each backed by verbatim evidence quotes. No API key, no account, no writes.

- **Base URL:** `https://thefineprint.dev`
- **CORS:** `Access-Control-Allow-Origin: *` on all API responses
- **Caching:** `Cache-Control: public, max-age=3600, stale-while-revalidate=86400` (responses may be up to an hour stale)
- **Cost:** free. Be reasonable with request volume — there are no keys or rate-limit tiers; Cloudflare's default edge protection is the only guard.

This page is also rendered as a human-readable page at [`/api-docs`](https://thefineprint.dev/api-docs). A machine-readable OpenAPI 3.1 spec is served at [`/api/v1/openapi.json`](https://thefineprint.dev/api/v1/openapi.json).

## Quick start

```bash
# Providers that don't train on API data by default and offer self-serve ZDR
curl "https://thefineprint.dev/api/v1/providers?training=off&zdr=self-serve"

# One full provider row, including evidence quotes and incidents
curl "https://thefineprint.dev/api/v1/providers/anthropic-api"

# Dataset version, counts, and the exact filter vocabularies
curl "https://thefineprint.dev/api/v1/meta"
```

Every response is JSON. List endpoints wrap rows in `{ "meta": { version, lastUpdated, count, license }, "data": [...] }`.

## Endpoints

### `GET /api/v1/providers`

Summary rows for all 156 provider surfaces, filtered in memory. Use this for comparisons, dashboards, and "show me providers that…" queries.

**Parameters:** see the [filters table](#filters) below. All are optional.

**Example response** (`?training=off&zdr=default&rating=clean`, trimmed to 1 of 12 matches):

```json
{
  "meta": {
    "version": "1.46.1",
    "lastUpdated": "2027-01-02",
    "count": 12,
    "license": "CC-BY-SA-4.0"
  },
  "data": [
    {
      "id": "fireworks-ai",
      "name": "Fireworks AI",
      "surface": "API",
      "surfaceType": "api",
      "category": "inference",
      "rating": "clean",
      "incident": false,
      "training": "off",
      "trainingOptOut": "not-needed",
      "retention": "fixed",
      "retentionDays": 30,
      "zdr": "default",
      "regions": [
        "GLOBAL",
        "US",
        "CA",
        "EU"
      ],
      "sourceDate": "2026-12-29",
      "url": "/api/v1/providers/fireworks-ai"
    }
  ]
}
```

**Errors:**
- `400` — unknown filter value or unknown parameter. The response lists what is allowed: `{"error": "rating \"great\" is not valid; allowed: clean, guarded, caution, high-risk, unverified"}`
- `502` — `{"error": "dataset unavailable"}` (the deployed `providers.json` could not be read)

Add `fields=full` to get complete rows (the same shape as `/api/v1/providers/{id}`) instead of summaries, or `ids=a,b,c` to compare a few providers side by side.

### `GET /api/v1/providers/{id}`

One full provider row, including `evidence[]` (source URL + verbatim quote + retrieval date), `incidents[]`, and compliance fields. IDs are stable and lowercase, e.g. `openai-api`, `anthropic-api`, `deepseek-api`. Pass `?include=dossier` to embed the structured deep dossier under `data.dossier`.

**Example response** (`anthropic-api`, trimmed):

```json
{
  "meta": { "version": "1.13.0", "lastUpdated": "2026-09-30", "license": "CC-BY-SA-4.0" },
  "data": {
    "id": "anthropic-api", "name": "Anthropic", "surface": "API", "surfaceType": "api",
    "category": "inference", "legacyCategory": "us-frontier", "rating": "clean", "incident": false,
    "training": { "label": "Off by default", "default": "off", "optOut": "not-needed", "detail": "No training on commercial API data. Opt-in via feedback submission only." },
    "retention": { "label": "30 days auto-delete", "kind": "fixed", "days": 30, "detail": "Inputs/outputs auto-deleted within 30 days. ZDR = immediate post-response." },
    "zdr": { "label": "Yes — enterprise approval", "status": "full", "access": "approval", "detail": "ZDR available for enterprise API customers. Requires Anthropic account team + per-org enablement." },
    "location": { "label": "US storage; global inference", "regions": ["GLOBAL", "US"], "detail": "Data stored in the US. Inference may run in any geography by default; US-only inference available at 1.1x pricing." },
    "compliance": { "dpa": "public", "soc2": "type2", "hipaaBaa": "available" },
    "incidents": [],
    "evidence": [
      {
        "field": "training",
        "url": "https://privacy.claude.com/en/articles/7996868",
        "quote": "By default, we will not use your inputs or outputs from our commercial products (e.g. Claude for Work, Anthropic API, Claude Gov, etc.) to train our models.",
        "retrieved": "2026-09-30"
      }
    ],
    "sourceUrl": "https://www.anthropic.com/legal/commercial-terms",
    "sourceDate": "2026-09-30"
  }
}
```

**Errors:**
- `400` — invalid `include` value (only `dossier` is allowed)
- `404` — `{"error": "unknown provider id \"…\""}`. Valid IDs are listed by `/api/v1/providers` and `/providers.json`.
- `502` — `{"error": "dataset unavailable"}` or `{"error": "dossier unavailable"}`

### `GET /api/v1/providers/{id}/dossier`

The structured deep dossier for one provider surface: `summary`, `keyPoints`, `tierMatrix`, `contractGaps`, `subprocessors`, `corporate`, `policyChanges`, and `trackedSources`. Follows [`dossier.schema.json`](../dossier.schema.json).

**Errors:**
- `404` — unknown provider ID or no dossier available
- `502` — `{"error": "dataset unavailable"}` or `{"error": "dossier unavailable"}`

### `GET /api/v1/meta`

Dataset version, licence, counts by rating and category, the exact filter vocabularies, and an endpoint map. Use it to validate filter values client-side or to detect dataset updates.

**Example response** (trimmed):

```json
{
  "version": "1.46.1",
  "lastUpdated": "2027-01-02",
  "count": 156,
  "license": "CC-BY-SA-4.0",
  "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
  "attribution": "The Fine Print by WyrdWerk (https://thefineprint.dev)",
  "counts": {
    "rating": {
      "clean": 26,
      "caution": 75,
      "guarded": 42,
      "high-risk": 13
    },
    "category": {
      "inference": 88,
      "apps": 15,
      "coding": 37,
      "gateways": 5,
      "compute": 6,
      "sandboxes": 5
    }
  },
  "endpoints": {
    "list": "/api/v1/providers",
    "provider": "/api/v1/providers/{id}",
    "dossier": "/api/v1/providers/{id}/dossier",
    "meta": "/api/v1/meta",
    "openapi": "/api/v1/openapi.json",
    "search": "/api/search?q=",
    "dataset": "/providers.json"
  }
}
```

**Errors:** `502` — `{"error": "dataset unavailable"}`

### `GET /api/v1/openapi.json`

OpenAPI 3.1 spec for the API, with the dataset version injected as `info.version`. Machine-readable; import it into tooling or code generators.

### `GET /api/search?q=`

Semantic search over the archived policy corpus (privacy policies, ToS, DPAs behind the dataset). Returns the top matching text chunks with source URLs and provider IDs. Not a provider filter — it searches documents, not the structured fields.

**Parameters:** `q` (required, free text, max 512 chars), `k` (optional, results 1–25, default 8), `provider` (optional, comma-separated or repeated provider IDs to scope results). CORS-enabled (`Access-Control-Allow-Origin: *`).

**Example response** (`?q=zero+data+retention`, illustrative and trimmed):

```json
{
  "query": "zero data retention",
  "count": 42,
  "results": [
    {
      "providerIds": ["anthropic-api"],
      "url": "https://platform.claude.com/docs/en/manage-claude/api-and-data-retention",
      "score": 0.822,
      "snippet": "ZDR is enabled per organization; each new organization requires ZDR to be enabled separately by your account team…"
    }
  ]
}
```

**Errors:**
- `400` — `{"error": "missing q parameter"}`
- `502` — embedding or index errors: `{"error": "embedding failed"}` / `{"error": "internal error"}`

### `GET /llms.txt` and `GET /p/{id}.md`

Agent-readable pages, generated at build. [`/llms.txt`](https://llmstxt.org) gives a short guide to the ratings and training values, then lists every surface with its rating and a one-line summary, linking to `/p/{id}.md`: the Markdown copy of that surface's brief and deep dossier (tier matrix, contract gaps, subprocessors, policy changes, evidence quotes). Each HTML brief at `/p/{id}` links to both through `<link rel="alternate" type="text/markdown">` and `<link rel="describedby">`, and carries schema.org `Dataset` JSON-LD. Unknown paths return `404`.

### `GET /providers.json`

The full raw dataset — `meta` plus all 156 complete provider rows. Same data the API reads, served as a static file. Use it for bulk processing or offline analysis; use the API for filtered/point queries. CORS-enabled, cached for an hour.

## Filters

All filters are optional and combine with **AND**. Within one filter, comma-separated values or repeated parameters mean **OR**. The vocabularies come from [`scripts/lib/v2-fields.mjs`](../scripts/lib/v2-fields.mjs); `/api/v1/meta` returns the same lists at runtime.

| Parameter | Matches | Allowed values |
|---|---|---|
| `category` | `row.category` | `inference`, `apps`, `coding`, `gateways`, `compute`, `sandboxes`. Legacy filters `us-frontier` and `chinese` still select the original groups. Use `region` for processing locations. |
| `rating` | `row.rating` | `clean`, `guarded`, `caution`, `high-risk`, `unverified` |
| `surfaceType` | `row.surfaceType` | `api`, `consumer` |
| `training` | `training.default` | `off`, `on`, `permitted`, `opt-in`, `tier-dependent`, `silent`, `conflicting` |
| `zdr` | `zdr.access` | `default`, `self-serve`, `approval`, `enterprise`, `none`, `silent` |
| `retention` | `retention.kind` | `none`, `transient`, `fixed`, `until-deleted`, `indefinite`, `variable`, `silent` |
| `dpa` | `compliance.dpa` | `public`, `on-request`, `enterprise`, `none`, `silent` |
| `soc2` | `compliance.soc2` | `type1`, `type2`, `none`, `silent` |
| `hipaaBaa` | `compliance.hipaaBaa` | `available`, `enterprise`, `none`, `silent` |
| `clientOnly` | `row.clientOnly` | `true`, `false` |
| `q` | `id`, `name`, `surface`, `categoryLabel`, `aliases` | case-insensitive substring match |
| `region` | value appears in `location.regions` | ISO 3166-1 alpha-2 code (e.g. `US`, `DE`), `EU`, or `GLOBAL` |
| `maxRetentionDays` | `retention.kind` is `fixed` **and** `retention.days ≤ N` | non-negative integer. Only `fixed` retention can match; `silent`, `indefinite`, etc. never do |
| `incident` | `row.incident` | `true`, `false` |
| `licenseScope` | `rights.contentLicenseScope` | `service-only`, `service-and-improvement`, `business-purposes`, `any-purpose`, `tier-dependent`, `silent` |
| `licenseTraining` | `rights.contentLicenseTraining` | `expressly-permitted`, `excluded-from-license`, `not-named`, `tier-dependent`, `silent` |
| `inputOwnership` | `rights.inputOwnership` | `user-retains`, `provider-claims`, `tier-dependent`, `third-party-model-terms`, `silent` |
| `outputOwnership` | `rights.outputOwnership` | `user-owns`, `provider-owns`, `shared-or-nonexclusive`, `license-to-use-only`, `tier-dependent`, `third-party-model-terms`, `silent` |
| `optOutLicenseEffect` | `rights.optOutLicenseEffect` | `prospective-only`, `revokes-existing`, `not-stated`, `silent` |
| `ids` | `row.id` in the list | comma-separated provider IDs (use to compare rows side by side) |
| `fields` | response shape | `summary` (default), `full` |

Invalid values return `400` with the allowed list, so a client can self-correct from the error alone. Example:

```
GET /api/v1/providers?rating=great
→ 400 {"error": "rating \"great\" is not valid; allowed: clean, guarded, caution, high-risk, unverified"}
```

## Field glossary

### Summary row (`/api/v1/providers`)

| Field | Meaning |
|---|---|
| `id`, `name`, `surface`, `surfaceType` | Stable ID, display name, product surface ("API", "Consumer"…) and its type (`api`/`consumer`) |
| `category` | `inference`, `apps`, `coding`, `gateways`, `compute`, `sandboxes` |
| `rating` | Overall assessment — see [the rating system](../README.md#rating-system) |
| `incident` | `true` when a confirmed breach, regulatory action, or government ban is on record |
| `training` | `training.default`: what a new account gets |
| `trainingOptOut` | `training.optOut`: how to turn training off when it's on |
| `retention` / `retentionDays` | `retention.kind`; `retentionDays` is only set when kind is `fixed`, otherwise `null` |
| `zdr` | `zdr.access`: whether a zero-data-retention option exists and what unlocks it |
| `regions` | `location.regions` |
| `compliance` | `{ dpa, soc2, hipaaBaa }` object (or `null`) |
| `rights` | Compact `rights.*` values object (no `label`/`detail`), **omitted** when ToS rights were not researched (never `null`) |
| `sourceDate` | When this row was last verified against the primary source |
| `url`, `dossierUrl`, `briefUrl`, `markdownUrl` | Relative paths to the full JSON row, JSON dossier, HTML brief, and Markdown brief |

### Structured fields (full rows)

| Field | Values | Meaning |
|---|---|---|
| `training.default` | `off` · `on` · `permitted` · `opt-in` · `tier-dependent` · `silent` · `conflicting` | Training use for a new account by default. `on` = a document says training happens by default; `permitted` = the terms grant the right to train on (or "improve" with) your data but never say it happens by default; `tier-dependent` = free/paid/enterprise differ (details in `training.detail`); `conflicting` = the provider's own documents disagree |
| `training.optOut` | `setting` · `api-param` · `email` · `contract` · `not-needed` · `none` · `silent` | How to opt out. `not-needed` pairs with `training.default: off`; `none` = training is on and there is no opt-out |
| `retention.kind` | `none` · `transient` · `fixed` · `until-deleted` · `indefinite` · `variable` · `silent` | How long inputs/outputs are kept. `transient` = only to serve the request |
| `retention.days` | positive integer | Present only when `retention.kind` is `fixed` |
| `zdr.access` | `default` · `self-serve` · `approval` · `enterprise` · `none` · `silent` | Zero data retention option: `default` = on for everyone, `self-serve` = toggle in settings/console, `approval` = requires provider sign-off, `enterprise` = contract-gated, `none` = no ZDR |
| `location.regions` | ISO 3166-1 alpha-2 codes, `EU`, `GLOBAL`; `[]` = silent | Where data can be processed/stored. `GLOBAL` = provider states global processing. Empty array = read the docs, they don't say |
| `compliance.dpa` | `public` · `on-request` · `enterprise` · `none` · `silent` | Data processing addendum availability |
| `compliance.soc2` | `type1` · `type2` · `none` · `silent` | SOC 2 attestation level |
| `compliance.hipaaBaa` | `available` · `enterprise` · `none` · `silent` | HIPAA business associate agreement availability |
| `rights.inputOwnership` | `user-retains` · `provider-claims` · `tier-dependent` · `third-party-model-terms` · `silent` | Input/data ownership under Terms |
| `rights.outputOwnership` | `user-owns` · `provider-owns` · `shared-or-nonexclusive` · `license-to-use-only` · `tier-dependent` · `third-party-model-terms` · `silent` | Output ownership under Terms (see row quotes for qualifiers such as adopted outputs) |
| `rights.outputUniqueness` | `non-unique-disclaimed` · `silent` | Whether terms disclaim unique outputs |
| `rights.contentLicenseScope` | `service-only` · `service-and-improvement` · `business-purposes` · `any-purpose` · `tier-dependent` · `silent` | Breadth of the user-to-provider content license purpose |
| `rights.contentLicenseTraining` | `expressly-permitted` · `excluded-from-license` · `not-named` · `tier-dependent` · `silent` | Whether the license text names model training (license wording only; can differ from `training.default` practice tracking) |
| `rights.licenseModifiers` | `silent` or tag array | Tags from `perpetual`, `irrevocable`, `royalty-free`, `transferable`, `sublicensable`, `worldwide`, `non-exclusive`, `exclusive` |
| `rights.licenseTerminationSurvival` | `survives-termination` · `partially-survives` · `ends-on-termination` · `not-stated` · `silent` | Whether content license survives termination |
| `rights.optOutLicenseEffect` | `prospective-only` · `revokes-existing` · `not-stated` · `silent` | Whether training/content opt-out affects licenses already granted (`prospective-only` = prior licenses kept) |
| `rights.derivedDataRights` | `broad-or-perpetual-aggregate-use` · `restricted-or-service-only` · `silent` | Provider rights over derived, anonymized or aggregate data |
| `rights.waiversAndRights` | `silent` or tag array | Tags from `moral-rights`, `publicity-or-portrait-rights`, `prior-review-or-approval` |
| `rights.contentConfidentiality` | `treated-as-confidential` · `non-confidential-designated` · `feedback-excluded` · `silent` | Confidentiality status of user content in Terms |
| `rights.thirdPartyContentSharing` | `third-party-independent-use-or-training` · `advertising-or-marketing-partners` · `service-providers-only` · `tier-dependent` · `silent` | Third-party sharing scope |
| `rights.feedbackRights` | `broad-license` · `limited-or-no-rights` · `treated-like-user-content` · `silent` | Rights over submitted feedback/suggestions |
| `rights.ipIndemnity` | `provider-to-user` · `user-to-provider` · `mutual` · `tier-dependent` · `silent` | IP infringement indemnity direction |
| `incidents[]` | `{ date, type, confirmed, summary, sourceUrl }` | `type`: `breach`, `regulatory`, `ban`, `allegation`. `date` is `YYYY-MM` or `YYYY-MM-DD`. Only confirmed non-allegation entries set the row's `incident` flag |
| `evidence[]` | `{ field, url, quote, retrieved }` | The backing for a structured field: verbatim quote from the source URL, with the date we retrieved it. `field` is one of `training`, `retention`, `zdr`, `location`, `compliance`, `incidents`, `rights`. Quotes are omitted only for `silent` entries (an all-silent `rights` group carries source pointers with no quote) |

### "silent" vs missing

- **`silent`** — we read the provider's documents and they don't address this field. A finding of opacity, not an absence of research, and **not** evidence the provider trains or retains anything.
- **Missing** — not researched yet. Never conflate the two.

### Ratings

When `clientOnly: true` appears in a summary or full row, retention covers vendor copies of prompts, code, files and replies assuming upstream ZDR is enabled. Local history and content-free metrics do not count. Check the model provider separately. `zdr=silent` means no client-wide commitment is stated on those rows. `retention=variable` means periods differ by setting, plan or record type.

`rating` summarises the row: 🟢 **Clean** (training off by default, ZDR documented, clear policy), 🟡 **Guarded** (safe with documented caveats), 🟠 **Caution** (training on by default, vague retention, or docs that stay opaque after a live check), 🔴 **High Risk** (training on with weak opt-out, confirmed breach or government bans), ⚫ **Unverified** (the cited document never addresses API data at all). Full definitions with caveats: [README rating system](../README.md#rating-system). The 🚩 `incident` flag is additive on top of the base rating.

## Versioning policy

- **Fields may be added at any time.** Treat unknown new fields in responses as normal.
- **Removing or renaming a field, or changing what a value means, is announced in [CHANGELOG.md](../CHANGELOG.md) at least 30 days ahead, and the old field keeps working during that notice period.**
- Large or incompatible changes ship under `/api/v2` instead, leaving `/api/v1` working.

`meta.version` (also in every response's `meta`) is the dataset version; `/api/v1/meta`'s `lastUpdated` is the research date.

## Licence & attribution

- **Data** (`providers.json`, API responses, research notes): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — credit **"The Fine Print by WyrdWerk — https://thefineprint.dev"**. See [LICENSE-DATA.md](../LICENSE-DATA.md).
- **Quoted policy text and logos** belong to their respective owners and are excluded from the data licence.
- **Code** (including the API functions): [MIT](../LICENSE).

**Not legal advice.** This is a good-faith summary of public policy documents. Policies change — verify with primary sources (each row's `evidence[]` links them) before making compliance decisions.

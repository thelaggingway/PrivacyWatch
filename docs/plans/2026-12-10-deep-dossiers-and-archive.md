# Deep Provider Dossiers & Private R2 Markdown Archive

> **Status: Approved (Hybrid Option A), pilot implemented for 3 providers (`anthropic-api`, `zhipu-zai`, `inco-api`).**

## 1. Archive visibility model (Hybrid Option A)

PrivacyWatch keeps full historical legal documents in a **private Cloudflare R2 archive** and publishes **derived dossiers, short verbatim quotes, snapshot hashes/timestamps, and plain-English clause-level diffs** on `/p/<id>` and `/api/v1`.

- **Why not public full-text mirroring (Option B):** Republishing ~360+ full third-party legal pages increases copyright, anti-redistribution ToS, and takedown exposure, conflicts with `/api/v1`'s CC BY 4.0 license unless carved out per endpoint, requires adding an R2 binding to Cloudflare Pages (`wrangler.jsonc` currently binds D1 + AI only), and adds hundreds of duplicate third-party pages to the site's crawl surface.
- **Controlled researcher access:** Maintainers and vetted external researchers can request time-limited access (signed URLs or Cloudflare Access) to private R2 snapshots without exposing the bucket publicly.
- **Takedown runbook:** Maintain a clear contact address (`README.md` / site footer) and purge any contested excerpt promptly upon valid notice.

## 2. R2 key layout & 2-version retention

Preserve the watcher Worker's existing content-addressed HTML key (`worker/src/index.js`) unchanged so its 10 ms free cron CPU cap and 44/50 subrequest ceiling are unaffected:

```
snapshots/<urlHash>/<contentHash>.html       # written by watcher Worker
snapshots/<urlHash>/<contentHash>.md         # written by async/offline archiver
snapshots/<urlHash>/<contentHash>.meta.json  # url, retrievedAt, effectiveDate, fetchMethod, hash, bytes
```

- **Retention (current + previous):** A weekly maintenance job (outside `runCheck`) lists each `snapshots/<urlHash>/` prefix, groups sibling `.html`/`.md`/`.meta.json` objects by `<contentHash>`, keeps the active hash from KV `state.entries[url]` plus the single newest previous hash by `LastModified`, and deletes older sets (`DeleteObject` is free on R2). Removed URLs keep their 2 versions for 90 days before cleanup.
- **Storage footprint:** ~181–254 URLs × 2 versions × (~64 KiB HTML + ~64 KiB Markdown) ≈ 45–65 MB (~0.5% of R2's 10 GB-month free tier).

## 3. 4-tier Markdown fetch waterfall

Pilot testing across `anthropic-api`, `zhipu-zai`, and `inco-api` showed no single fetcher handles every legal site. Each tracked source records its working `fetchMethod`:

1. **`native-md`** — raw `.md` endpoints (e.g., Mintlify `docs.z.ai/...md`, Claude docs `platform.claude.com/...md`). Cleanest structure and tables.
2. **`keenable`** — Executor Keenable `fetch_page_content` for static/SSR legal pages (`anthropic.com/legal/*`, `inco.ai/legal/*`). Preserves links and GFM tables.
3. **`firecrawl`** — Executor Firecrawl `scrapeAndExtractFromUrl` (Markdown format) for JS SPAs and help centers (Vanta `trust.anthropic.com/subprocessors`, Intercom `privacy.claude.com`).
4. **`browser`** — `agent-browser` / RSC extraction when critical data sits behind interactive drawers or `<button>` cards (`platform.inco.ai/models`, dead JS 404 shells like `chat.z.ai/legal-agreement/*`).

## 4. Deep dossier layer (`dossiers/<id>.json`)

`providers.json` stays lean for the homepage tracker and `/api/v1`. Optional `dossiers/<id>.json` files (validated by `scripts/lib/dossiers.mjs` against `dossier.schema.json`) are merged into `/p/<id>` at build time by `scripts/build.mjs`:

- `summary`: executive takeaway of what matters most in the full terms.
- `corporate`: legal entity, jurisdiction, address, parent entity, governing law, dispute resolution, EU/UK rep, privacy contact.
- `sources[]`: every tracked primary URL with `role`, `fetchMethod`, `effectiveDate`, `retrieved`, and `status` (`active` | `dead` | `embedded`).
- `matrix[]`: tier, surface, feature, region, and setting combinations.
- `contractGaps[]`: contractual vs. documentation gaps, carve-outs, undefined terms, and live conflicts.
- `subprocessors` & `relays[]`: general subprocessors (`public` | `on-request` | `silent`) separated from per-model third-party inference relays.
- `changelog[]`: plain-English policy diffs compared against previous archived snapshots, with short verbatim quotes.

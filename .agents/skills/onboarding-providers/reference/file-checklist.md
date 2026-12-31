# File and Verification Checklist

Use this checklist for every provider onboarding or recheck release in The Fine Print (`thelaggingway/PrivacyWatch`).

## Core files for every new provider

| File | Required update |
| --- | --- |
| `providers.json` | Add full v2-structured row(s) with verbatim `evidence[]`; bump `meta.version` and `meta.lastUpdated`. |
| `package.json` | Bump `version` to match `providers.json` `meta.version` exactly (`npm run validate` enforces this). |
| `dossiers/{id}.json` | Create one deep dossier per new profile matching `dossier.schema.json` (3–4 `keyPoints` ≤160 chars each; all cited URLs present in `sources`). |
| `scripts/lib/training-review.json` | Add `"<id>": ["direct|limited|conflicting|unstated", "One-sentence reason."]` on a single line. |
| `scripts/lib/retention-review.json` | Same one-line tuple for retention evidence confidence. |
| `scripts/lib/zdr-review.json` | Same one-line tuple for ZDR evidence confidence. |
| `scripts/lib/location-review.json` | Same one-line tuple for location evidence confidence. |
| `scripts/lib/logos.mjs` | Add brand mapping `{ slug, domains, names }` for any new `name`. |
| `assets/logos/{slug}.png` | Save a clean 64×64 PNG (verify with `file` and visual inspection). |
| `og/cards/*.png` | Generated via `npm run og`; commit new `p-{id}-*.png` and updated `home-*.png` / `compare-*.png` / `api-*.png`, and commit deletion of stale cards removed by `render-og.mjs`. |
| `CHANGELOG.md` | Add `## vX.Y.Z — YYYY-MM-DD` summarizing each new profile, rating, and primary source links. |
| `README.md` | Update total profile count, unique provider-name count, category provider list, and `sourceDate` range. |
| `docs/API.md` & `api-docs.html` | Update dataset count, version, `lastUpdated`, and `counts.rating` / `counts.category` examples. |
| `tests/social.test.mjs` | Update `today.products` and `today.providers` assertions; if crossing a 50-product or 10-provider threshold, update `homeSeo()` expected title/description strings (`150+ AI products`, `120+ providers`, etc.). |

## Extra files when adding a new category

If introducing a new functional category (as `sandboxes` was added in v1.44.0):

1. `providers.schema.json` — add category key to `category.enum`.
2. `scripts/lib/site.mjs` — add display label to `CATEGORY_ORDER`.
3. `scripts/lib/api.mjs` — add category key to `ENUMS.category`.
4. `api/v1/openapi.json` — add category key to the `category` query parameter enum.
5. `compare.html` — add tab `<button data-cat="...">`, add key to `VALID_CATEGORIES`, and assign sort index in `CAT_ORDER`.
6. `docs/API.md` & `api-docs.html` — add category key to the filters table, field table, and example `counts.category`.
7. `tests/api.test.mjs` — add a regression test verifying `?category=<new-category>` returns the real rows.

## Logo acquisition recipe

Avoid running `node scripts/fetch-logos.mjs` across the whole catalog because Logo.dev rate limits (HTTP 429) can fail new marks and dirty existing PNGs. Fetch only the new marks:

```sh
curl -fsSL "https://www.google.com/s2/favicons?domain=<domain>&sz=128" -o "/tmp/<slug>_raw.png"
magick "/tmp/<slug>_raw.png" -resize 64x64^ -gravity center -extent 64x64 "assets/logos/<slug>.png"
file "assets/logos/<slug>.png"
```

If Logo.dev is available with `$LOGO_DEV_PUBLISHABLE_KEY`, `https://img.logo.dev/<domain>?token=$LOGO_DEV_PUBLISHABLE_KEY&size=64&format=png&fallback=404` also works directly per domain.

## Mandatory verification sequence

Run these in order before committing:

```sh
npm run validate
node --test tests/*.test.mjs
npm run build
CHROME=$(find /home/user/.agent-browser/browsers -name chrome -type f | head -n 1)
TMPDIR="$PWD/.amp/in/orb-backup" CHROME="$CHROME" npm run og
npm run build
git diff --check
```

Confirm in the final `npm run build` output:
- `structured: N/N rows complete`
- `dossiers: N/N deep dossiers valid`
- Zero `Link-preview cards not rendered for current data` warnings

## Local browser QA

`wrangler pages dev` fails in orbs without Cloudflare remote AI bindings. Serve `dist/` with `python3 -m http.server <port> --directory dist` (or a small Node static server) and capture 2x screenshots with `agent-browser`:

- `/compare.html?cat=<category>` (`--full` when checking multiple rows)
- At least one new `/p/{id}.html` brief page
- Inspect every screenshot with `view_media` before reporting completion; verify logos, ratings, tabs, breadcrumbs, and zero clipping or broken images.

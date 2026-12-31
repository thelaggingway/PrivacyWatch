# Research, Rating, and Evidence-Confidence Rules

Consolidated from `AGENTS.md` and the v1.41.0–v1.44.0 releases.

## Three-part inclusion test

Create a separate row in `providers.json` only when all three hold:

1. **Distinct product or deployment mode** (e.g., hosted gateway vs. local BYOK app, free vs. funded request path, personal vs. commercial plan).
2. **Distinct privacy treatment** in primary legal or product documentation (training, retention, ZDR, or data location differs materially).
3. **Sufficient primary-source evidence** without inventing assumptions.

Never transfer API guarantees to consumer/coding surfaces or vice versa. Preserve existing IDs when splitting or narrowing a row (e.g., `opencode-zen` kept its ID for API stability; `legacyCategory` preserves `?category=us-frontier` and `?category=chinese`).

## `clientOnly` and local-history ZDR rules (v1.42.0+)

For configurable local/BYOK coding tools and apps (such as Pi, Aider, Goose, OpenCode Agent, OpenDesign Local):

- Set `"clientOnly": true` on the row and rate the **client itself in isolation, assuming upstream ZDR is enabled**, with an explicit disclaimer in `notes`. Never invent a `provider-dependent` rating.
- **Local history on the user's own machine does not disqualify a tool from Clean / ZDR.** Only vendor-side or hosted retention of prompts, code, files, or replies counts against ZDR. Distinguish user-owned local storage and content-free telemetry from vendor content retention.

## Rating precedents

- **Never change or assign a rating without primary-source evidence.**
- **No documented ZDR caps a row at `guarded`** (even with explicit no-training, public DPA, and SOC 2 Type II).
- **Vague or unstated retention → `caution`.**
- **"Improve the Services" or broad business-operation license that never names model training → `caution`, not `high-risk`.**
- **Opaque after live check → `caution`** for opacity; **`unverified`** only when the cited document never addresses API/service data at all.
- **China-mainland storage alone is not `high-risk`**; weigh it with training, retention, and ZDR.
- **Incident flag (`incident: true`) is additive** and never alters the base rating. Only confirmed, non-allegation incidents (`confirmed: true` and `type !== "allegation"`) set `incident: true`. Export-control listings and parent-company content fines belong in `notes`, not `incidents`.
- **Future-effective clauses are not active today** (note their effective date without rating them as active yet).
- **Corporate jurisdiction:** Never assume US or Delaware jurisdiction if the reviewed primary sources do not state a state of incorporation, address, or governing law.

## Bloodrunner extraction and screening rules (Dec 29–30 sweeps)

- **Always run `tools.bloodrunner.overview` first** and verify `snapshot.status === "ready"` and empty `errors`.
- **HTTP 200 + non-empty text is not enough:** Manually inspect extracted body text to catch:
  - Chrome-only / empty-body captures (e.g., nav/footer chrome with zero policy text).
  - Soft-404s exceeding naive length thresholds (including localized error pages).
  - Login walls or "Request access" Trust Center shells.
- **Never infer `silent` from a failed, `403`, `challenge`, `sparse`, or `pdf_unreadable` fetch.** Fall back to Executor TinyFish Fetch or Context.dev, or record the gap honestly without overwriting prior valid captures.
- **Cross-engine length drops are not necessarily regressions:** `blood/markdown` includes link URLs and nav chrome that `chromium-fallback/expanded-innerText` strips. Compare hashes and lengths only under matching `engine` and `representation`.
- **Paginated Trust Center subprocessor tables** often contain all vendor rows in the rendered DOM even when the UI shows `1–10 of N`; inspect the full extracted table before concluding it is truncated.
- **Preserve historical quotes and changelog entries** during rechecks; never advance `retrieved` dates for URLs whose re-fetch failed.

## Evidence-confidence rules (`scripts/lib/*-review.json`)

Every active provider ID must have a two-element tuple `[status, reason]` in all four files (`training`, `retention`, `zdr`, `location`). Evidence-confidence labels describe how strongly primary text proves the claim and **never alter the privacy rating**.

- **`direct`:** Applicable primary text explicitly establishes the exact scoped claim, including its conditions and exceptions. **Invariant:** `direct` requires at least one verbatim quote in `providers.json` (`evidenceTopics` throws otherwise). Contractual precedence resolving an older guide qualifies as `direct`.
- **`limited`:** Primary text supports only part of the claim, omits defaults or exceptions, relies on marketing/FAQ rather than binding terms, or requires inference. State what is missing in the one-sentence reason. Examples:
  - Broad licenses or opt-out clauses that do not establish routine training defaults.
  - Personal-data retention or export windows that do not set an API/sandbox deletion deadline.
  - Corporate HQ, SCCs, or storage locations that do not establish compute/inference processing location.
  - Conditional ZDR (e.g., Blaxel in-memory ZDR only when never in standby; excluded logs/volumes).
- **`conflicting`:** Applicable primary sources remain inconsistent even after checking scope, effective dates, and precedence; cite both sides.
- **`unstated`:** Applicable documents were actually read and do not address the topic. Never use `unstated` after a failed fetch.
- **`unreviewed`:** Forbidden on active rows (`tests/site.test.mjs` fails if any active product is unreviewed).

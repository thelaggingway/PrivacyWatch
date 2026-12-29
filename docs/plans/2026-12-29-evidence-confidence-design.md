# Evidence confidence for The Fine Print

**Approved local rollout.** Keep the existing privacy rating. Next to each claim, show how well the published sources support it, what they cover and when someone checked them. This does not certify the provider’s behavior.

## What a reader sees

> **Fish Audio Enterprise · Caution**
>
> **Training with zero data retention enabled** · Direct evidence\
> Fish Audio bars training on customer materials for eligible requests while the setting is on. Earlier derivatives and features requiring retention are excluded.\
> [Customer Agreement §4.4](https://fish.audio/enterprise-terms/) · Reviewed 29 Dec 2026
>
> **Training on raw recordings without the setting** · Limited evidence\
> The agreement allows service improvement and model improvement from anonymized aggregates. The public user terms permit training. Neither tells us whether Fish Audio routinely trains on raw enterprise audio.\
> [Customer Agreement §§4.1–4.3](https://fish.audio/enterprise-terms/) · [User terms](https://fish.audio/terms/) · Reviewed 29 Dec 2026

On a brief, put a text label beside the claim. A keyboard-accessible **Why?** disclosure shows scope, short quotations, document type, dates, links and any unresolved question. Keep consequential exceptions visible even when collapsed. Use the same words in Markdown. Keep the directory and comparison ratings, colors, sorting and filters unchanged. Avoid another traffic light.

## How to assign a label

Review one claim at a time: surface, field, plan, setting, data type and relevant period. Separate permission from actual use, default behavior from an optional control, and prompt bodies from metadata. Do not average across claims.

| Label | Rule | Example |
|---|---|---|
| Direct evidence | Applicable primary text explicitly supports the precise claim, including its conditions. | Kimi’s enterprise guide states the enterprise no-training default. |
| Limited evidence | Only part of the claim is established or applying it requires inference. State what is missing. | StepFun permits training but does not establish the standard account default. |
| Conflicting evidence | Relevant sources still point to different answers after checking scope, effective dates and precedence. Cite both. | Cursor does not explain whether disabling Privacy Mode records the consent its terms require. |
| Not stated | Applicable documents were reviewed and do not address the question. List the reviewed sources. | An agreement gives a post-termination deadline but no ordinary prompt lifetime. |
| Not reviewed | No assessment exists for this claim. | An uncovered tier. Never infer silence from a failed fetch. |

Show source authority separately: **Contract**, **Privacy policy**, **Product docs** or **Marketing**. A product guide can directly document a setting without making it a contractual guarantee. A marketing claim alone cannot establish a binding commitment. A contract that explicitly allows training can be direct evidence of risk.

## What changes when a source changes

Reuse the existing evidence quotations and dossier sources. An optional assessment needs a field, short claim and scope, label, reason, source references and review date. Reference the exact quotation and URL rather than a mutable array position. Keep original retrieval and policy effective dates separate from the editorial review date.

Bloodrunner checks availability and text, not legal meaning. Keep the last reviewed finding and show **Needs recheck** with its date if a relevant clause changes, disappears or becomes inaccessible. A changed page hash alone queues comparison. A matching quote cannot resolve a conflict or validate its surrounding exceptions. A failed fetch cannot replace a good snapshot. Never expose private R2 contents, credentials or signed links.

## Follow one training question across three views

A developer choosing a product should see the answer first, then the boundary of that answer, then the original language. Keep the existing ink (#15151A), paper (#FBFAF7), secondary text (#3C3C44) and blue (#1D4E89), with the site's dark equivalents. Use Fraunces for section titles, Inter Tight for explanations and IBM Plex Mono for evidence captions. A blue caption always names the claim. It never changes the risk badge.

```text
Directory   Product | Answer | Rating · summary
                               Training: limited evidence · Raw audio
Compare     Training column → expand row → explanation → Read clauses
Dossier     02 Training evidence                         Reviewed date
            Scope · evidence label
            Finding and exception
            ▸ Read source clauses → document type, link, retrieval, quote
```

1. **Directory:** Keep the whole product row as one link. Show compact captions for training, retention, ZDR and location. Name both scopes when the answers differ. Keep siblings separate, including Cursor with Privacy Mode on.
2. **Compare:** Keep the original column headings visible below navigation and sortable while scrolling. Place each caption in the relevant column. Expanding the row links to each dossier topic. On phones keep the provider visible as readers swipe between policy columns.
3. **Deep dossier:** Put the section after At a glance and link it in Contents. Keep each conclusion readable without interaction, including exclusions for prior derivatives and ineligible requests. Open each claim independently with Enter, Space or a tap. Show both sides of conflicts together, including the type and date of each source. Mirror the expanded text in Markdown. Stack scope and label when space runs out.

The date refers to editorial review of the archived evidence. A future recheck flag requires a verified clause change or access failure. A new snapshot alone does not trigger it. No new filter, score, API field or automatic rating adjustment.

## Coverage and maintenance

All 111 products have a review for each of four questions. Fish Audio Enterprise, Kimi API and StepFun each split training into two claims. The 447 claims include 262 direct, 131 limited, 45 not stated and 9 conflicting findings as of December 29.

When changing a policy, check its matching `scripts/lib/*-review.json` entry and the scoped quotations in `scripts/lib/evidence.mjs`. Keep reasons tied to the exact product and account conditions. Check the primary text and any exceptions before changing a label. The general reviews display that field’s evidence from `providers.json`; where no clause exists, show document links without inventing a quotation.

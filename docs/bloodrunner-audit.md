# The Fine Print source audit · 29 December 2026

The live site matched PrivacyWatch 1.38.3 at audit time, before the rename to The Fine Print. The 1.41.0 audit builds on PR #63’s Aion Labs terms update and removal of Inception Labs. **Liquid AI moves from High Risk to Caution** because the December terms protect designated endpoints from training and storage. Other endpoints remain subject to the training licence. The other ratings stay the same.

Against PR #63, the audit changes 65 records and 70 dossiers across 111 active products. The archive covers 1,087 of 1,112 URL strings. All 549 December 29 provider quotes match directly or after formatting normalization. The figures below describe the original 112-product audit before the retirement.

## What the corrections cover

The local revision changes 66 provider records and 71 dossiers. **1,096 of 1,121 current URL strings** have usable extracts. All 112 surfaces have captures for their primary links and every provider evidence URL. The count includes links inside quotations and notes, so the 25 remaining strings do not represent 25 missing policies.

All 546 provider quotations dated December 29 matched their cited extracts directly or after formatting normalization. Across all dates, 1,086 matched exactly, 74 after formatting normalization and 28 only after ignoring punctuation, spacing, case or an appended translation. Treat those 28 as candidates for editorial review. A matching quotation does not establish that the provider follows its stated policy.

The three-day sweep keeps up to four distinct successful versions per URL in private compressed JSON outside Git. The archive starts with one capture each for 1,106 URLs, including ten outside the current inventory. The 30-day private R2 trial began December 29 with 16 verified files. Mirroring stops January 28, 2027 pending review. Stopping uploads does not delete stored copies.

A failed read does not replace a good copy. A different hash can reflect formatting or navigation changes. Compare the actual clauses before recording a policy change, and distinguish the date observed from the date the provider says it took effect.

## Three dossier quotations still need primary documents

The follow-up checked all 112 surfaces, 646 matrix entries and 707 contract-gap quotations. Of those quotes, 704 matched at least one linked source after loose text normalization. The two Microsoft DPA clauses on AI subprocessor notice and previews, and Relace’s historical SOC 2 claim, still need the originals. Do not infer current certification from a marketing FAQ. A clause match does not verify the accompanying interpretation or every matrix cell.

All dossiers now include a contact or request route and a vendor disclosure assessment. In 29 cases the reviewed sources do not identify a subprocessor list. Six surfaces have no explicit training statement, 24 have no stated retention rule in the structured field, and 22 have no documented zero-retention access route. These counts overlap.

## Two training conflicts remain after checking scope

These are editorial readings of public documents, not findings about actual model training. All five ratings remain Caution.

| Surface | Evidence and decision |
|---|---|
| Kimi API | [Terms §§4 and 6](https://platform.kimi.ai/docs/agreement/modeluse) allow a recipient to “exercise its rights and perform its obligations under this Agreement.” Confidentiality therefore does not cancel the content licence. The [guide](https://platform.kimi.ai/docs/guide/zero-data-retention) says “By default, the Kimi Open Platform does not use enterprise customer data to train models.” **Permitted** under general terms; the enterprise practice can coexist with that permission. |
| StepFun | [Terms §4.4](https://platform.stepfun.ai/docs/en/agreement/userservice) says “in certain programs” without saying exclusively. Section 8.1 could describe improvements from those programs alone. The broad §4.1 licence and explicit program permission support **permitted**, without establishing standard-account use. |
| Fish Audio Enterprise | [Customer Agreement §§4.1–4.4](https://fish.audio/enterprise-terms/) distinguishes customer materials from anonymized aggregates. The [user terms](https://fish.audio/terms/) allow training. Without ZDR the enterprise agreement does not prohibit it. **Permitted**; eligible ZDR requests have a specific prohibition. Confirm the scope of user terms for the deployment. |
| Cursor, Privacy Mode off | [Terms §1.3](https://cursor.com/terms-of-service) requires explicit agreement. The [Data Use page](https://cursor.com/data-use) says “If you choose to turn off” Privacy Mode. **Conflicting** until the consent step is established. Test whether the switch explicitly requests training consent or a separate prompt appears. |
| Open Inference | [Terms §8](https://www.openinference.ai/terms) offers an opt-out but also says “We process and store Customer Content in accordance with our Privacy Policy.” The [policy](https://www.openinference.ai/privacy) rules out training. **Conflicting**: the opt-out may be unused language or a separate practice. Ask which accounts it covers and where to exercise it. |

## How the 32 outstanding links were handled

Context.dev initially recovered seven of 38 documents. Firecrawl checked five difficult links. One additional Sourceful link brought the follow-up list to 32. The numbers below follow that list in URL order. Six new captures and existing first-party documents support narrower claims. Seven old URLs left the current inventory; others remain as historical references or quoted examples.

| # | Link or surface | Source to use and remaining limit |
|---|---|---|
| 1 | MiniMax Code sharing list | [Mobile SDK list](https://code.minimax.cn/doc/zh/third-party-list.html) names analytics and payment integrations, not prompt moderators. |
| 2, 5, 22 | Hoplite, Reka, Inference.net endpoints | Examples, not policies. Use [Hoplite docs](https://hoplite.sh/docs/factory), [Reka overview](https://docs.reka.ai/overview) and [Inference.net regional routing](https://inference.net/solutions/enterprise-zdr). |
| 3, 4 | Nex-AGI terms and user agreement | Neither route rendered terms. The [privacy policy](https://api.nex-agi.cn/privacy-policy) supports processing claims only. Obtain the sign-up agreement separately. |
| 6, 7, 9 | DeepSeek English API notice, sign-in and unofficial domain | Use the [Chinese platform policy](https://cdn.deepseek.com/policies/zh-CN/deepseek-open-platform-privacy-policy.html) and [official consumer policy](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html) separately. |
| 8 | Z.ai legacy chat terms | [Current terms](https://z-cdn.chatglm.cn/z-ai/static/Z.ai_Terms_of_Use.html) cover both services. Disconnecting an agent leaves existing sessions, memories and audit records subject to retention rules. |
| 10 | BigModel English notice | Use the [Chinese policy](https://docs.bigmodel.cn/cn/terms/privacy-policy). |
| 11 | DeepInfra GPU instances | [Files API](https://docs.deepinfra.com/batch/file-endpoints) says fine-tuning is unsupported. It cannot establish GPU disk deletion. Removed the unconditional deletion claim. |
| 12 | Morph self-hosting | [Introduction](https://docs.morphllm.com/introduction) confirms availability; use [terms](https://www.morphllm.com/privacy/tos) for obligations. No deployment instructions recovered. |
| 13, 24 | Alibaba mainland DPA and international vendor list | [Mainland notice](https://help.aliyun.com/zh/model-studio/privacy-notice) is not a DPA. The [international DPA](https://www.alibabacloud.com/help/en/legal/latest/fe2cxg) points customers to a signed-in list. |
| 14 | Ionstream DPA | [MSA](https://ionstream.ai/legal/master-services-agreement) and [vendors](https://ionstream.ai/legal/subprocessors) support Caution. Request the DPA and deletion schedule. |
| 15 | Decart Oasis | Product address in a [consumer terms](https://decart.ai/terms) quotation. No separate policy inferred. |
| 16 | Reason pricing | [Security](https://docs.reason.bot/docs/security) confirms Enterprise provider retention terms. [Plans](https://docs.reason.bot/docs/plans) covers legacy ads. The old pricing language is historical. |
| 17 | Relace old site | [Hosted API policy](https://relace.ai/legal/zero-data-retention-policy) does not verify the historical FAQ’s audit or private deployment claims. |
| 18 | Amp Trust Center | [Security Reference](https://ampcode.com/security) describes controls. Reports require access. |
| 19 | Cerebras subprocessor path | [Trust Center](https://trust.cerebras.ai/) exposes a tab. The four names are from the December 10 reading, not independently rechecked. |
| 20 | Parasail retired trust host | [Current trust page](https://www.parasail.io/trust) describes the examination; the report requires an NDA. |
| 21 | Sourceful document link | [Trust Center](https://trust.sourceful.com/) lists a gated PDF. No vendor names inferred. |
| 23 | io.net archive copy | The [original incident report](https://ionet.medium.com/25th-april-incident-report-176e5fb5c576) was readable. |
| 25 | GMI former GPU page | [Headquarters announcement](https://www.gmicloud.ai/en/blog/gmi-clouds-new-mountain-view-hq-is-open-for-business-and-pizza-nights) confirms Mountain View only. Office location does not establish processing region. |
| 26, 27 | Kimi API FAQs | [English](https://platform.kimi.ai/docs/guide/zero-data-retention) and [Chinese](https://platform.kimi.com/docs/guide/zero-data-retention) guides specify enterprise customers. Removed the broader FAQ quotation from current evidence. |
| 28 | Kimi mainland consumer agreement | [Mainland terms](https://www.kimi.com/user/agreement/modelUse?version=v2) §§5.3 and 12 cover feedback, training objections and disputes. |
| 29 | MARA old notice | [Current corporate policy](https://www.mara.com/legal/privacy-policy) is separate from [cloud terms](https://www.mara.com/legal/ai-policies). |
| 30 | Microsoft licensing page | [Download the DPA](https://www.microsoft.com/licensing/docs/view/Microsoft-Products-and-Services-Data-Protection-Addendum-DPA). The archived subprocessor PDF cannot verify the DOCX clauses. |
| 31, 32 | MiniMax API legacy pages | Rechecked [privacy](https://platform.minimax.io/protocol/privacy-policy) and [terms](https://platform.minimax.io/protocol/terms-of-service) on the platform host. Neither documents zero retention. |

## Which findings changed the briefs

The findings below describe the original audit against 1.38.3. The [changelog](../CHANGELOG.md) and individual dossiers record the corrections. Briefs with partial zero retention enabled by default now show the provider’s specific limits in the summary. For example, Cerebras treats synchronous inference and stored batch results differently.

| Surface | What the sources say now | What to change |
|---|---|---|
| [Alibaba Model Studio](https://www.alibabacloud.com/help/en/model-studio/data-retention-policy) | The [notice](https://www.alibabacloud.com/help/en/model-studio/privacy-notice) now points to a policy dated Dec 22. Default inference retention is “no more than 30 days” with legal and security exceptions. Stateful files and conversations persist until deleted. International enterprise customers can apply through an account manager for workspace zero data retention (ZDR) outside mainland China. | Replace “no retention period” and “no ZDR option.” Unsupported models **still run with default retention**. Supported requests can pass through an encrypted cache for up to 24 hours by default. Intercepted content can remain for up to two years. Keep QwenCloud and mainland terms separate. |
| [Liquid AI](https://www.liquid.ai/terms-conditions) | The Dec 23 terms exclude designated ZDR endpoints from the training licence and incorporate a public [DPA](https://www.liquid.ai/dpa) for account use. Sections 3.4–3.5 bar training and storage for covered requests, except temporary memory or legally required retention. The [API page](https://www.liquid.ai/api) advertises ZDR by default. | Remove “not documented” and “no DPA.” Show the endpoint qualification, rather than extending the API headline to all content. The licence outside ZDR and the [general privacy policy](https://www.liquid.ai/privacy-policy) still permit training. |
| [HeyGen](https://www.heygen.com/terms) | Dec 22 terms §3 expressly allow sublicensing eligible free-plan content for third parties’ own training. Eligibility depends on when terms bind, consent where required and DPA exclusions. The licence can survive closure or an upgrade. Paid-plan terms expressly allow an opt-out. | Separate free, paid and enterprise. The [security page](https://www.heygen.com/security) and [privacy notice](https://www.heygen.com/privacy) describe broader opt-outs. Do not promise that an email revokes prior downstream rights. |
| [Azure OpenAI](https://learn.microsoft.com/en-us/legal/cognitive-services/openai/data-privacy) | Microsoft now says “For models first made available on or after January 15, 2027, Modified Abuse Monitoring will no longer be available.” | Replace Nov 1, 2026 in the current summary and dossier. Existing approvals continue on earlier models. This is a model release cutoff, not a blanket end date. |
| [Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html) | [Abuse detection](https://docs.aws.amazon.com/bedrock/latest/userguide/abuse-detection.html) includes Claude Opus 5.6 and Cyber Verification Program traffic in the up-to-30-day rule unless approved for ZDR. Both GPT-6 Cyber and GPT-6.2 Cyber require retention. | Separate the Claude approval process from the eligible OpenAI preview opt-in. Keep application storage distinct from abuse review. The [service terms](https://aws.amazon.com/service-terms/) now qualify the rule by model. Revisit the dossier’s claimed conflict. |
| [DigitalOcean](https://docs.digitalocean.com/products/inference/details/data-privacy/) | Claude Opus 5.6 joins Fable 5/5.1/5.2 under mandatory 30-day retention. Batch is outside real-time ZDR. Policy-violation evidence can remain up to a year. | Distinguish batch evidence from ordinary 29–30-day result files. Include the abuse, security and legal exceptions to default handling. |
| [Inference.net](https://inference.net/zero-data-retention/) | Dec 23 policy limits the default to hosted, non-ad serverless traffic for new teams. Operational metadata can remain up to 12 months. Managed ZDR-verified routes differ from other third-party routes. [Terms §3.2](https://inference.net/terms-of-service/) require express written opt-in for training. | Update the blanket third-party exclusion and old licence conflict. Keep the ad-supported sampling warning and distinguish 30-day tracing from request content. |
| [AkashML](https://akashml.com/terms) | Dec 13 terms exclude community-hosted models from ZDR. The [privacy policy](https://akashml.com/privacy) now offers a DPA on request. The [community list](https://akashml.com/docs/platform/community-hosted-models) and [third-party list](https://akashml.com/third-party-inference) both said no models were currently served that way. | Describe the conditional exception without suggesting current routes use those hosts. Distinguish security logs (up to 90 days) from prompt retention. |
| [Aion Labs](https://www.aionlabs.ai/terms/) | The Dec 23 version is in force. For business customers processing other people’s personal data, the [DPA](https://www.aionlabs.ai/dpa/) “forms part of these Terms.” | Replace the preview language. The six-model count still matched; business customers can request the subprocessor list. |
| [Inception Mercury](https://docs.inceptionlabs.ai/support/wind-down) | The published availability window ended Dec 28. The notice says requests stop and customers lose access to submitted data. | Flag as past its announced end date and reconcile with the scheduled removal. Loss of access does not prove erasure. No authenticated request was made. |

## Other improvements supported by the documents

- [OpenAI API](https://developers.openai.com/api/docs/guides/your-data): replace universal “auto-deleted after 30 days” with the abuse-log default of **up to** 30 days, legal and safety exceptions, and separate application state. Stored Responses can last **at least** 30 days.
- [Baseten](https://www.baseten.co/zdr-policy/): [async](https://docs.baseten.co/inference/async) queues default to 10 minutes, configurable to 72 hours. Inputs also persist during execution. [Security logs](https://www.baseten.co/security-practices/) can last four years; those are not prompt bodies.
- [Fireworks](https://docs.fireworks.ai/guides/security_compliance/data_handling): stored responses can be evicted early. Capture the [separate cache limit and controls](https://docs.fireworks.ai/accounts/data-retention), including that enabling controls does not erase existing records.
- [Together](https://docs.together.ai/docs/administration/privacy): distinguish the time to complete deletion (up to 30 days) from automatic expiry. An outstanding balance blocks deletion.
- [Grok API](https://docs.grok.com/developers/faq/security): team admins must delete existing Files and Collections before enabling ZDR. Record the prerequisite alongside the response-header check.
- [Kimi consumer](https://www.kimi.com/user/agreement/en/userPrivacy?version=v2): the mainland policy now shows Dec 24 as its effective date. The identity-verified training opt-out remains. Both API help links returned search pages, so re-source those claims separately.
- [Deepgram](https://developers.deepgram.com/trust-security/your-data): the per-request opt-out still leaves usage metadata. The account-wide enforcement wording was not located. Check the [partnership document](https://developers.deepgram.com/docs/the-deepgram-model-improvement-partnership-program) for retention language.

## What the original audit establishes

The [source index](bloodrunner-audit.json) covers all 112 provider records and 112 dossiers at [the audited revision](https://github.com/thelaggingway/PrivacyWatch/commit/aaefef7b67044312c0a69d44fad34211148e612e). The live dataset matched byte for byte. Of the 112 HTML briefs, 112 Markdown briefs, directory, comparison table, ChatGPT comparison and llms.txt, 134 matched exactly and 94 matched after reversing Cloudflare email masking. This checks publication, not whether the underlying policies are true.

Bloodrunner attempted **1,111 unique URL strings**, preserving query strings and anchors, including links in prose, historical sources, incidents and API examples. All 203 watcher URLs passed the extraction screen. **1,069** pages passed overall. The other 42 included 13 HTTP errors, seven sparse results, two fetch errors, one challenge and 19 pages excluded on inspection. Sixteen distinct excluded links are marked active in dossiers across 15 surfaces. A sign-in screen, a download index and a dead policy are different problems. None proves silence. Five follow-up documents linked from source pages informed the findings above and are outside the denominator.

| Text check | Exact | Formatting normalized | Loose candidate | Not located | Source unavailable | No quote |
|---|---:|---:|---:|---:|---:|---:|
| Provider evidence | 746 | 106 | 49 | 113 | 11 | 56 |
| Dossier contract gaps | 535 | 72 | 25 | 62 | 6 | 16 |
| Dossier change history | 408 | 55 | 24 | 78 | 0 | 0 |

Provider evidence checks use the cited URL. Gap checks search either linked source; change history checks search all sources for that surface, so historical hits do not establish exact attribution. Formatting normalization accounts for Markdown, whitespace, Unicode and quote marks. Loose matches ignore case, spacing and punctuation. **46 surfaces** have at least one missing or unavailable provider quotation. Translation, collapsed sections, redirects and rewording can all prevent a match. Even exact matches can omit exceptions. The table is a screening result, not a verdict on every summary, incident or rating.

In the JSON, `surfaces[id].urls` and `activeUnavailable` index `pages` from zero. `matrixUnavailable` indexes dossier matrix rows. `evidence`, `gaps` and `changelog` follow the original arrays in order, with change quotes nested by entry. Use `screened` rather than the browser’s `quality` alone. Compare hashes only for matching engine, representation, main-only setting and hash version. The full-text export stays separate from the public dataset and the watcher's own snapshots.

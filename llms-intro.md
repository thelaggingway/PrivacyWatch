# The Fine Print

> The Fine Print (formerly PrivacyWatch, at privacywatch.wyrdwerk.com) tracks how LLM providers, inference APIs and AI coding tools handle your data: whether they train on prompts and outputs, how long they keep them, whether zero data retention (ZDR) is available, and where data is processed. Every structured value is backed by a verbatim quote from the provider's own privacy policy, terms, DPA or API docs. Data licence CC BY-SA 4.0.

Base URL: https://thefineprint.dev/

This file is generated at build. The sections below list every tracked surface with its rating and a one-line summary, linking to a Markdown dossier. A provider such as OpenAI can have several surfaces (for example its API and ChatGPT) that are rated separately, because their terms differ.

### How to read the ratings

- Clean: training off by default, ZDR documented, clear policy.
- Guarded: generally safe with documented caveats. No documented ZDR caps a surface at Guarded.
- Caution: training on by default, terms that allow training without saying it happens, vague or unbounded retention, or documents that stay opaque after a live check.
- High Risk: training on with a weak opt-out or other serious documented data-use risks.
- Client-only ratings assume upstream ZDR. Retention covers prompts, code, files and replies kept by the tool vendor or its processors. Local history and content-free usage metrics do not count as vendor content retention. Check the provider and optional hosted features separately.
- Unverified: the documents never address API data at all.
- "Incident on record" marks a confirmed security breach, regulatory action or government ban. It is additive and does not change the rating.
- Data stored in mainland China is recorded as a location and weighed with training, retention and ZDR; on its own it does not make a surface High Risk.

### Training values

- "No training by default" (`off`): a document says the provider does not train on your data unless you opt in.
- "Trains by default" (`on`): a document says training happens, or offers an opt-out from it.
- "Terms allow training" (`permitted`): the terms grant a right to use your data to train or improve the service but do not say it happens by default.
- "Training not stated" (`silent`): the documents were read and do not address training. This is different from "not researched".

### Using this data

- Prefer the JSON API or providers.json for filtering and comparison; use the Markdown dossiers for explanation and quotes.
- Check each surface's last-verified date; policies change. This is not legal advice.

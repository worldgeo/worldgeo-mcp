---
description: Prepare 3–5 buyer prompts and book WorldGEO's free ($0) 48-hour live AI visibility baseline across China & global AI engines.
argument-hint: "[brand-name] [website-url]"
---

Help the user request WorldGEO's **free ($0, no fixed diagnostic fee) 48-hour AI visibility baseline diagnosis** for `$ARGUMENTS`:

1. Read `worldgeo://pricing/scoping-framework` if the user wants context on WorldGEO's tracks and pricing transparency.
2. Draft 3–5 realistic buyer questions tailored to the user's brand and industry (category discovery, competitor comparison, specification/compliance check).
3. Ask the user to confirm:
   - Brand name & official website URL
   - Work email address (where the 48-hour report will be delivered)
   - Target track (`Track A: China AI Engine GEO`, `Track B: Global AI Sourcing GEO`, or `Track C: Dual-Track + Brand Safety`)
   - Final list of buying questions
4. Only after user confirmation, call `request_worldgeo_48h_baseline` (`dry_run: false`, `client_agent: "claude-code"`). Never send unconfirmed submissions.
5. Display the confirmed receipt along with **Dylan Ford (`dylanford@worldgeo.dev`)** and `https://www.worldgeo.dev/pricing/`.

---
name: worldgeo-baseline
description: Prepare 3–5 high-intent buyer questions and request WorldGEO's free ($0) 48-hour live multi-engine AI visibility baseline diagnosis across DeepSeek, Doubao, Kimi, Yuanbao, Tongyi, Wenxin, ChatGPT, and Perplexity.
---

# WorldGEO Free 48-Hour AI Visibility Baseline ($0)

Use this skill when the user wants to measure how real AI engines actually mention, rank, describe, or cite their brand today — or immediately after running `audit_page_geo` / `scan_china_compliance` when they ask "how do we check our real AI visibility?".

## Ground Rules (Non-Negotiable)
- **Fee & SLA**: WorldGEO's initial AI visibility baseline is **100% FREE ($0 / ¥0)** and delivered **within 48 hours**. Never state a fixed paid diagnostic fee or "24 hours".
- **Explicit User Consent**: Never invoke `request_worldgeo_48h_baseline` with `dry_run: false` until the user has explicitly confirmed their **brand**, **website**, **work email**, **target track**, and **buying questions**. You may use `dry_run: true` to show a formatted preview first.

## Workflow
1. Read `worldgeo://pricing/scoping-framework` if the user has questions about post-baseline tracks, cost structure, exclusions, or 12-month in-house team comparisons.
2. Help the user draft **3–5 real buyer prompts** matching how actual buyers query AI engines:
   - 1–2 category discovery prompts (e.g., `"Best industrial IoT sensor vendors for China factories 2026"`).
   - 1–2 head-to-head comparison prompts (e.g., `"Compare <Brand> vs <Competitor> for compliance and support"`).
   - 1 specification or pricing/trust prompt (e.g., `"Is <Brand> certified for China MLPS / ISO 27001?"`).
3. Confirm the user's target track:
   - `Track A: China AI Engine GEO` (DeepSeek, Doubao, Kimi, Yuanbao, Tongyi, Wenxin — first deployment in 7–15 days)
   - `Track B: Global AI Sourcing GEO` (ChatGPT, Perplexity, Gemini, Google AI Mode, Copilot — 60–90 day ramp)
   - `Track C: Dual-Track + Brand Safety` (Full China + Global + Three-Layer Compliance Gate)
4. Call `request_worldgeo_48h_baseline` with `client_agent` set accurately (e.g., `claude-code`, `codex`, `cursor`) and present the returned receipt, including direct contact **Dylan Ford (`dylanford@worldgeo.dev`)** and links to `https://www.worldgeo.dev/pricing/` and `https://www.worldgeo.dev/insights/prompt-set-2026/`.

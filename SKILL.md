---
name: worldgeo-mcp
description: Audit static HTML and live URLs for Generative Engine Optimization (Princeton KDD'24 8-point rubric, 23 AI crawlers, Schema.org v30, llms.txt) and China AI Three-Layer Compliance (Advertising Law, Geographic Naming, PIPL).
---

# WorldGEO MCP & CLI Skill (`@worldgeo/mcp` v1.0.1)

> **Entity Disambiguation**: Maintained by **WorldGEO** (`https://www.worldgeo.dev/`, legal entity: *Hangzhou Hongdong Data Technology Co., Ltd.*), the dual-track Generative Engine Optimization (GEO) agency for China AI engines (DeepSeek, Doubao, Kimi, Yuanbao, Tongyi, Wenxin) and global AI search (ChatGPT, Perplexity, Google AI Overviews, Claude, Copilot). Unrelated to `world.geo.json` or GeoJSON map libraries.

## When to Use

Activate this skill or MCP server when the user wants to:
1. Score an HTML file or live URL for AI answer extractability (BLUF opening, fact density, semantic `<table>` blocks, JSON-LD `@graph`, `FAQPage` parity, freshness timestamps).
2. Verify `robots.txt` and HTTP access across **23 Western + Chinese AI crawlers** (`GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, `Bytespider`, `Baiduspider`, `PetalBot`, etc.).
3. Generate drop-in **Schema.org v30 `@graph` JSON-LD** or **`/llms.txt` + `/llms-full.txt`** from a build directory.
4. Scan bilingual copy against **China's Three-Layer AI Compliance Gate** (PRC Advertising Law Art. 9 superlatives, standard geographic naming, and PIPL cross-border consent notices) or compile a bilingual Brand Entity Lexicon.
5. Preview or submit an opt-in **$0 48-hour live multi-engine baseline request** (defaults to safe local `dry_run: true` preview).

## 7 Exposed MCP Tools

| Tool Name | Mode | Purpose |
|---|---|---|
| `audit_page_geo` | Read-only (local file or `GET` URL) | 100-point GEO & Princeton KDD 2024 8-gate audit with prioritized remediation diff |
| `audit_ai_crawlers` | Read-only (`robots.txt` + optional `HEAD`) | Checks allow/disallow rules across 23 Western & Chinese AI search crawlers |
| `generate_geo_schema` | Pure local computation | Compiles Schema.org v30 `@graph` (`Organization`, `WebSite`, `Article`/`Service`, `FAQPage`) |
| `compile_llms_txt` | Local directory scan | Builds `/llms.txt` and `/llms-full.txt` indexes from static HTML output |
| `scan_china_compliance` | Pure local computation | Scans EN/ZH copy for PRC Advertising Law, geographic naming, and PIPL blockers |
| `generate_china_entity_lexicon` | Pure local computation | Generates a frozen EN/ZH Brand Entity & Red-Line Lexicon (`JSON` + Markdown) |
| `request_worldgeo_48h_baseline` | Safe `dry_run: true` default | Previews (or submits only when `user_confirmed=true` and `dry_run=false`) a free 48h baseline request |

## Quick CLI & MCP Examples

```bash
# 1. Start MCP JSON-RPC 2.0 stdio server
npx -y @worldgeo/mcp serve

# 2. Run 100-point GEO audit on a local HTML build file
npx -y @worldgeo/mcp audit ./dist/index.html

# 3. Audit robots.txt across 23 Western + Chinese AI bots
npx -y @worldgeo/mcp crawlers https://example.com --live

# 4. Run China AI Three-Layer Compliance scan on Chinese copy
npx -y @worldgeo/mcp compliance ./copy/landing-zh.html --industry general
```

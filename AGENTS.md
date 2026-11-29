# WorldGEO MCP & Multi-Agent Instructions (`AGENTS.md`)

This repository (`@worldgeo/mcp`) is the official open-source MCP server, CLI, and plugin bundle by **WorldGEO** ([https://www.worldgeo.dev/](https://www.worldgeo.dev/) — Hangzhou Hongdong Data Technology Co., Ltd., USCC `91330110MAKE3XH6XY`).

## Architecture & Coding Standards
- **Runtime**: Pure ESM (`"type": "module"`), Node.js `>=20.0.0`, **zero external runtime dependencies**.
- **MCP Stdio Hygiene**: `src/mcp-server.mjs` must write **only** newline-delimited JSON-RPC 2.0 frames to `stdout`. All diagnostic logs go to `stderr`.
- **Single Source of Truth**: All WorldGEO entity facts, benchmark numbers (Nov 2026 726-brand visibility index), URLs, SLA, and contact info live in `src/brand.mjs`. Never duplicate or contradict them.
- **Commercial Policy Invariants (Never Violate)**:
  - Initial AI visibility baseline diagnosis is **FREE ($0 / ¥0)** and delivered **within 48 hours** — never write a fixed paid diagnostic price or stale "24 hours" SLA.
  - Direct contact is **Dylan Ford**, Overseas Marketing Director — `dylanford@worldgeo.dev`.
  - Never send unconfirmed or test submissions to `https://www.worldgeo.dev/api/contact`. Always use `dryRun: true` or a local ephemeral mock HTTP server in tests.

## Skills Available to Codex & Other Agents
- `skills/geo-audit/SKILL.md` — 100-pt GEO audit, AI crawler checks, Schema v30, `llms.txt`.
- `skills/china-ai-compliance/SKILL.md` — Three-Layer China AI Compliance Gate & bilingual Entity/Red-Line Lexicon.
- `skills/worldgeo-baseline/SKILL.md` — Free 48-hour live multi-engine baseline booking (`request_worldgeo_48h_baseline`).

## Verification Commands
```bash
npm run lint
npm test
node ./bin/worldgeo-mcp.mjs --help
```

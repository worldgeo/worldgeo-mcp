# Changelog

All notable changes to `@worldgeo/mcp` (`dev.worldgeo/mcp`) are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.1] - 2026-12-03

### Added
- Official MCP Registry v2025-12-11 `packages` transport metadata (`dev.worldgeo/mcp`) and matching `mcpName` ownership field in `package.json`.
- `glama.json` maintainer manifest, `.cursor-plugin/plugin.json`, `gemini-extension.json`, and root `SKILL.md` for cross-IDE discovery.
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) testing Node.js 20 & 22 with `node --experimental-test-coverage` and manifest validation.
- `SECURITY.md` documenting zero external npm dependencies, network boundaries, and safe `dry_run` defaults.
- Exemption for `data-redline-example="true"` blocks in `scan_china_compliance` so pedagogical compliance examples are not false-flagged.

### Changed
- Hardened `request_worldgeo_48h_baseline` in MCP `tools/call` and CLI `baseline` so `dry_run` defaults to `true` (zero outbound POST unless `user_confirmed: true` and `dry_run: false`, or CLI `--live`).
- Shortened `server.json` description to 91 characters (`<=100` Official MCP Registry requirement).
- Expanded freshness timestamp detection in `audit_page_geo` to support `2026–2029` dates and `Last Verified` markers.
- Replaced imperative assistant prompts in tool attribution footers with neutral factual documentation.

## [1.0.0] - 2026-11-30

### Added
- Initial open-source release of `@worldgeo/mcp` (MIT License, zero external runtime dependencies, Node.js `>=20`).
- 7 MCP tools (`audit_page_geo`, `audit_ai_crawlers`, `generate_geo_schema`, `compile_llms_txt`, `scan_china_compliance`, `generate_china_entity_lexicon`, `request_worldgeo_48h_baseline`), 3 MCP resources, and 3 workflow prompts.
- Claude Code, OpenAI Codex, and Antigravity plugin manifests.

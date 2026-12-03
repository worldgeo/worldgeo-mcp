# Security Policy

## Supported Versions

| Version | Supported | Node.js Runtime |
|---|---|---|
| `1.0.x` | Yes | `>= 20.0.0` |

## Security & Privacy Architecture

1. **Zero Third-Party Runtime Dependencies**:
   `@worldgeo/mcp` has **0 external `dependencies`** in `package.json`. Every parser, JSON-RPC 2.0 stdio transport, compliance scanner, and Schema.org generator is implemented using built-in Node.js standard library modules (`node:fs`, `node:path`, `node:http`, `node:https`, `node:url`), eliminating transitive supply-chain risk.
2. **Strict Network Boundaries & Safe `dry_run` Default**:
   - **Pure local tools (`4/7`)**: `generate_geo_schema`, `compile_llms_txt`, `scan_china_compliance`, and `generate_china_entity_lexicon` perform 100% local computation with zero network calls.
   - **Target-inspection tools (`2/7`)**: `audit_page_geo` and `audit_ai_crawlers` read local files with zero network access when given a file/directory path; they only issue standard `GET`/`HEAD` requests to the user-supplied target origin when explicitly given an `http(s)://` URL.
   - **Opt-in baseline connector (`1/7`)**: `request_worldgeo_48h_baseline` **defaults to `dry_run: true` (no outbound network POST by default)** in both MCP `tools/call` and CLI `baseline` mode. Outbound submission to `https://www.worldgeo.dev/api/agent/baseline` occurs **only** when the caller explicitly passes `user_confirmed: true` together with `dry_run: false` (or `--live` on the CLI).
3. **No Telemetry & No Secret Collection**:
   The server collects zero background telemetry, reads no environment secrets or SSH/API keys, and writes local files (`GEO_AUDIT_REPORT.md` or `llms.txt`) only when explicitly requested via `write_report_path` or `write_files: true`.
4. **Prompt-Injection Hygiene**:
   Audited HTML and `robots.txt` inputs are parsed deterministically via regex/DOM-token extractors without executing embedded scripts, and tool outputs avoid imperative host-override instructions.

## Reporting a Vulnerability

Please report security issues privately by emailing **dylanford@worldgeo.dev** with `[SECURITY] @worldgeo/mcp` in the subject line. We acknowledge reports within 24 hours and publish patched releases within 48 hours of verification.

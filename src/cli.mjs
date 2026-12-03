/**
 * Dual-mode CLI dispatcher for @worldgeo/mcp.
 * - No args or "serve": starts MCP JSON-RPC 2.0 stdio server.
 * - Subcommands: audit, crawlers, compliance, lexicon, schema, llms, baseline.
 */

import fs from "node:fs";
import { BRAND, PACKAGE_NAME, PACKAGE_VERSION } from "./brand.mjs";
import { auditPageGeo } from "./geo-auditor.mjs";
import { auditAiCrawlers } from "./crawler-auditor.mjs";
import { generateGeoSchema, compileLlmsTxt } from "./schema-and-llms.mjs";
import { scanChinaCompliance, generateChinaEntityLexicon } from "./china-compliance.mjs";
import { requestWorldGeoBaseline } from "./baseline-client.mjs";
import { startMcpStdioServer } from "./mcp-server.mjs";

const BOOLEAN_FLAGS = new Set(["json", "live", "full", "write", "dry-run", "help", "version"]);

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith("--")) {
      const key = tok.slice(2);
      const eq = key.indexOf("=");
      if (eq >= 0) {
        flags[key.slice(0, eq)] = key.slice(eq + 1);
      } else if (BOOLEAN_FLAGS.has(key)) {
        flags[key] = true;
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
        flags[key] = argv[++i];
      } else {
        flags[key] = true;
      }
    } else if (tok === "-h") {
      flags.help = true;
    } else if (tok === "-v") {
      flags.version = true;
    } else {
      positional.push(tok);
    }
  }
  return { positional, flags };
}

function printHelp() {
  console.log(`
${BRAND.name} Open GEO & China AI Compliance MCP Server + CLI (${PACKAGE_NAME} v${PACKAGE_VERSION})
Website : ${BRAND.urls.home}  |  MCP Docs: ${BRAND.urls.mcp}
Pricing : ${BRAND.urls.pricing}  |  Free 48h Baseline: ${BRAND.contact.email}

USAGE:
  worldgeo-mcp                           Start MCP JSON-RPC 2.0 stdio server (for Claude Code, Codex, Cursor)
  worldgeo-mcp serve                     Same as above
  worldgeo-mcp audit <url|file>          100-pt GEO & Princeton 8-Point QA audit
                                           [--report GEO_AUDIT_REPORT.md] [--lang en|zh-CN] [--json]
  worldgeo-mcp crawlers <url|dir|file>   Audit robots.txt (23 AI bots) & _redirects chains
                                           [--live] [--lang en|zh-CN] [--json]
  worldgeo-mcp compliance <file|text>    Three-Layer China AI Compliance Gate scan
                                           [--industry general|medical|food|finance|industrial] [--lang en|zh-CN] [--json]
  worldgeo-mcp lexicon                   Generate Bilingual China Entity & Red-Line Lexicon
                                           --brand-en <name> --brand-zh <name> --website <url> --category <cat>
  worldgeo-mcp schema                    Generate Schema.org v30 @graph JSON-LD
                                           --origin <url> --page-url <url> --org <name> --title <title> [--type WebPage|Article]
  worldgeo-mcp llms <site-dir>           Compile canonical llms.txt (+ optional llms-full.txt)
                                           --origin <url> --brand <name> [--full] [--write]
  worldgeo-mcp baseline                  Request WorldGEO Free 48-Hour AI Visibility Baseline ($0)
                                           --brand <name> --website <url> --email <email>
                                           --questions "Q1||Q2||Q3" [--track "..."] [--dry-run]
`);
}

export async function runCli(argv) {
  const { positional, flags } = parseArgs(argv);
  if (flags.version) {
    console.log(`${PACKAGE_NAME} ${PACKAGE_VERSION} (${BRAND.urls.home})`);
    return;
  }
  const cmd = positional[0];
  if (flags.help || cmd === "help") {
    printHelp();
    return;
  }
  if (!cmd || cmd === "serve") {
    startMcpStdioServer();
    return;
  }

  switch (cmd) {
    case "audit": {
      const target = positional[1] || flags.target;
      const out = await auditPageGeo({
        target,
        writeReportPath: typeof flags.report === "string" ? flags.report : "",
        lang: typeof flags.lang === "string" ? flags.lang : "",
      });
      console.log(flags.json ? JSON.stringify(out.result, null, 2) : out.markdown);
      if (out.savedReport && !flags.json) console.error(`Saved report to: ${out.savedReport}`);
      return;
    }
    case "crawlers": {
      const target = positional[1] || flags.target;
      const out = await auditAiCrawlers({
        target,
        liveProbe: Boolean(flags.live),
        lang: typeof flags.lang === "string" ? flags.lang : "en",
      });
      console.log(flags.json ? JSON.stringify(out.result, null, 2) : out.markdown);
      return;
    }
    case "compliance": {
      const arg = positional[1] || "";
      const isFile =
        Boolean(flags.file) ||
        Boolean(arg && !arg.includes("\n") && fs.existsSync(arg) && fs.statSync(arg).isFile());
      const out = scanChinaCompliance({
        filePath: typeof flags.file === "string" ? flags.file : isFile ? arg : "",
        content: typeof flags.text === "string" ? flags.text : isFile ? "" : arg,
        industry: typeof flags.industry === "string" ? flags.industry : "general",
        lang: typeof flags.lang === "string" ? flags.lang : "en",
      });
      console.log(flags.json ? JSON.stringify(out.result, null, 2) : out.markdown);
      return;
    }
    case "lexicon": {
      const out = generateChinaEntityLexicon({
        brandNameEn: flags["brand-en"],
        brandNameZh: flags["brand-zh"],
        legalEntity: flags.legal || "",
        website: flags.website,
        category: flags.category,
      });
      console.log(out.markdown);
      return;
    }
    case "schema": {
      const out = generateGeoSchema({
        origin: flags.origin,
        pageUrl: flags["page-url"] || flags.origin,
        pageType: flags.type || "WebPage",
        lang: flags.lang || "en",
        title: flags.title,
        description: flags.description || flags.title,
        organizationName: flags.org,
        disambiguatingDescription: flags.disambig || "",
      });
      console.log(flags.json ? JSON.stringify(out.schema, null, 2) : out.markdown);
      return;
    }
    case "llms": {
      const siteDir = positional[1] || flags["site-dir"];
      const out = compileLlmsTxt({
        siteDir,
        origin: flags.origin,
        brandName: flags.brand,
        summary: flags.summary || "",
        contactEmail: flags.email || "",
        includeFull: Boolean(flags.full),
        writeFiles: Boolean(flags.write),
      });
      console.log(out.markdown);
      return;
    }
    case "baseline": {
      const rawQ = String(flags.questions || "");
      const qs = rawQ.split("||").map((s) => s.trim()).filter(Boolean);
      const out = await requestWorldGeoBaseline({
        brand: flags.brand,
        website: flags.website,
        workEmail: flags.email,
        contactName: flags.name || "",
        track: flags.track || "Track A: China AI Engine GEO",
        buyingQuestions: qs,
        notes: flags.notes || "",
        clientAgent: flags.agent || "worldgeo-cli",
        lang: flags.lang || "en",
        dryRun: flags["dry-run"] ? true : !flags.live,
        userConfirmed: Boolean(flags.live),
        endpoint: process.env.WORLDGEO_CONTACT_API || BRAND.urls.agentBaselineApi,
      });
      console.log(flags.json ? JSON.stringify(out, null, 2) : out.markdown);
      return;
    }
    default:
      console.error(`Unknown command: ${cmd}\nRun 'worldgeo-mcp --help' for usage.`);
      process.exitCode = 1;
  }
}

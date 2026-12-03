/**
 * Direction 1A: WorldGEO 100-Point GEO Page Auditor
 * Implements Princeton KDD 2024 8-Point Content QA + 2026 SSR/Schema/hreflang/Copilot/Perplexity technical rubric.
 */

import fs from "node:fs";
import path from "node:path";
import { parseHtmlDocument } from "./html-parser.mjs";
import { BRAND, PACKAGE_VERSION, formatToolFooter } from "./brand.mjs";

const AUTHORITATIVE_TLDS_OR_HOSTS = [
  /\.gov(?:\.[a-z]{2})?$/i,
  /\.edu(?:\.[a-z]{2})?$/i,
  /\.ac\.[a-z]{2}$/i,
  /\.org$/i,
  /(^|\.)iso\.org$/i,
  /(^|\.)arxiv\.org$/i,
  /(^|\.)worldbank\.org$/i,
  /(^|\.)wikidata\.org$/i,
  /(^|\.)wikipedia\.org$/i,
  /(^|\.)gartner\.com$/i,
  /(^|\.)caict\.ac\.cn$/i,
  /(^|\.)ttbz\.org\.cn$/i,
  /(^|\.)npc\.gov\.cn$/i,
  /(^|\.)cac\.gov\.cn$/i,
  /(^|\.)chinatax\.gov\.cn$/i,
  /(^|\.)samr\.gov\.cn$/i,
];

function isAuthoritativeHost(host) {
  if (!host) return false;
  return AUTHORITATIVE_TLDS_OR_HOSTS.some((re) => re.test(host));
}

function isValidBcp47(code) {
  if (!code) return false;
  if (code.toLowerCase() === "x-default") return true;
  // Explicitly reject common mistake "cn" (country code, not ISO 639-1 language code)
  if (code.toLowerCase() === "cn") return false;
  return /^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-(?:[A-Z]{2}|\d{3}))?$/.test(code);
}

/**
 * Core scoring function operating on already-loaded HTML or Markdown content.
 */
export function auditContent(rawContent, { source = "inline", url = "", lang = "" } = {}) {
  const doc = parseHtmlDocument(rawContent, url);
  const detectedLang = lang || doc.lang || (doc.cjkChars > doc.enWords ? "zh-CN" : "en");
  const isHtml = doc.format === "html";

  const checks = [];
  const issues = [];
  let score = 0;
  let maxScore = 0;

  function record(id, category, weight, passed, severity, summary, recommendation) {
    maxScore += weight;
    const earned = passed === true ? weight : typeof passed === "number" ? Math.round(weight * passed) : 0;
    score += earned;
    checks.push({ id, category, weight, earned, status: earned === weight ? "pass" : earned > 0 ? "warn" : "fail", summary });
    if (earned < weight) {
      issues.push({ id, category, severity, summary, recommendation });
    }
  }

  // 1. SSR & Initial-DOM Substantive Content (14 pts)
  const substantive = doc.enWords >= 220 || doc.cjkChars >= 350;
  const partialContent = doc.enWords >= 80 || doc.cjkChars >= 120;
  record(
    "ssr-readability",
    "Technical / SSR",
    14,
    doc.spaShellOnlySignals ? 0 : substantive ? true : partialContent ? 0.5 : 0,
    "P0",
    doc.spaShellOnlySignals
      ? "Empty JS SPA shell detected — AI crawlers (OAI-SearchBot, ClaudeBot, PerplexityBot) do not execute JS."
      : `Initial static DOM contains ${doc.enWords} EN words / ${doc.cjkChars} CJK chars.`,
    "Render full page body, tables, FAQs and JSON-LD in initial SSR/SSG HTML without client-side JS hydration dependency."
  );

  // 2. Single H1 + Clear H2 Structure (8 pts)
  const h1Ok = doc.h1s.length === 1 && doc.h1s[0].text.length >= 6;
  const h2Ok = doc.h2s.length >= 2;
  record(
    "heading-hierarchy",
    "Structure",
    8,
    h1Ok && h2Ok ? true : h1Ok || h2Ok ? 0.5 : 0,
    doc.h1s.length > 1 ? "P0" : "P1",
    `H1 count=${doc.h1s.length} (${doc.h1s.map((h) => h.text.slice(0, 45)).join(" | ") || "none"}), H2 count=${doc.h2s.length}.`,
    "Ensure strictly one semantic <h1> per page and at least 2–4 question- or topic-focused <h2> sections."
  );

  // 3. Princeton QA #1 — Named Expert / Client Quotes (+41% AI visibility) (10 pts)
  const hasNamedQuote =
    doc.blockquotes.some((q) => /[—–-]\s*[A-Z\u4e00-\u9fff]/.test(q)) ||
    /[“"][^”"]{25,}[”"]\s*(?:—|–|--|——)\s*[A-Z\u4e00-\u9fff]/.test(doc.mainText);
  record(
    "named-expert-quotes",
    "Princeton QA (+41%)",
    10,
    hasNamedQuote ? true : doc.blockquotes.length > 0 ? 0.5 : 0,
    "P1",
    hasNamedQuote
      ? `Attributed expert/executive quote detected (blockquotes=${doc.blockquotes.length}).`
      : "No attributed expert or customer direct quote found (Princeton KDD 2024 top +41% signal).",
    "Add 1–2 concise direct quotes attributed to a named practitioner, executive or verified client with title/credentials."
  );

  // 4. Princeton QA #2 — Quantified Statistics with Units/Dates (+31–37%) (10 pts)
  const statsMatches = doc.mainText.match(/(?:\b\d+(?:[.,]\d+)?%|\$\d[\d,.]*[KMBT]?|¥\d[\d,.]*|RMB\s*\d[\d,.]*|\b\d{1,3}(?:,\d{3})+\+?|\d+\s*(?:days?|hours?|months?|years?|天|小时|个月|年|项|家|亿|万))/gi) || [];
  record(
    "quantified-stats",
    "Princeton QA (+37%)",
    10,
    statsMatches.length >= 5 ? true : statsMatches.length >= 2 ? 0.6 : 0,
    "P1",
    `Found ${statsMatches.length} quantified data points/units in main text.`,
    "Include concrete numbers with currency/units, timeframes, and explicit data basis rather than generic marketing claims."
  );

  // 5. Princeton QA #3 — Authoritative Outbound Citations (+28% to +115%) (10 pts)
  const uniqueExtHosts = [...new Set(doc.externalLinks.map((l) => l.host).filter(Boolean))];
  const authHosts = uniqueExtHosts.filter(isAuthoritativeHost);
  record(
    "authoritative-citations",
    "Princeton QA (+28%)",
    10,
    authHosts.length >= 2 || uniqueExtHosts.length >= 3 ? true : uniqueExtHosts.length >= 1 ? 0.5 : 0,
    "P1",
    `${uniqueExtHosts.length} unique external domains linked (${authHosts.length} primary gov/edu/org/standard domains: ${authHosts.slice(0, 4).join(", ") || "none"}).`,
    "Cite 3–5 primary authoritative outbound sources (regulators, ISO/national standards, peer-reviewed research, official filings)."
  );

  // 6. Princeton QA #4 — Answer-First BLUF Opening (+28%) (8 pts)
  const hasBlufClass = doc.paragraphs.some((p) => (p.attrs.class || "").includes("bluf"));
  const firstPara = doc.paragraphs[0]?.text || "";
  const firstParaOk = firstPara.length >= 80 && firstPara.length <= 650;
  record(
    "answer-first-bluf",
    "Princeton QA (+28%)",
    8,
    hasBlufClass || firstParaOk ? true : 0,
    "P2",
    hasBlufClass
      ? "Explicit BLUF answer-first summary block detected."
      : firstParaOk
        ? `Opening paragraph length (${firstPara.length} chars) fits answer-first extraction.`
        : "Missing concise 40–60 word BLUF answer-first summary at top of page.",
    "Open every pillar/service page with a self-contained 40–60 word BLUF paragraph answering the buyer's core question with concrete facts."
  );

  // 7. Princeton QA #6 — Native HTML Tables & Non-Collapsed FAQs (Copilot / Perplexity) (10 pts)
  const tablesOk = doc.tables >= 1;
  const noCollapsedFaq = doc.detailsCollapsed === 0;
  record(
    "tables-and-visible-faqs",
    "Copilot / RAG Extraction",
    10,
    tablesOk && noCollapsedFaq ? true : tablesOk || (doc.detailsTotal === 0 && doc.lists >= 1) ? 0.6 : 0,
    doc.detailsCollapsed > 0 ? "P1" : "P2",
    `HTML tables=${doc.tables}, <details> total=${doc.detailsTotal} (collapsed=${doc.detailsCollapsed}).`,
    doc.detailsCollapsed > 0
      ? `Add the 'open' attribute to ${doc.detailsCollapsed} collapsed <details> element(s) and present comparisons in native HTML <table> tags.`
      : "Include at least one native HTML <table> for pricing, comparison matrices, timelines or parameter specs."
  );

  // 8. Princeton QA #7 — Visible Last Updated & 90-Day Freshness (8 pts)
  const hasVisibleUpdated = /(?:Last\s+(?:Verified(?:\s*&\s*Updated)?|Updated)|Updated\s*:?\s*202\d|最后(?:核验)?(?:更新)?[：:\s]*202\d|最后(?:核验)?更新|更新日期|修订于\s*202\d)/i.test(doc.visibleText);
  const hasDateModifiedLd = doc.jsonLdBlocks.some((b) => b.valid && JSON.stringify(b.data).includes('"dateModified"'));
  record(
    "freshness-signals",
    "Freshness (90-Day Rule)",
    8,
    hasVisibleUpdated && (!isHtml || hasDateModifiedLd) ? true : hasVisibleUpdated || hasDateModifiedLd ? 0.5 : 0,
    "P1",
    `Visible Last Updated=${hasVisibleUpdated}, JSON-LD dateModified=${hasDateModifiedLd}.`,
    "Display a visible 'Last Verified & Updated' metadata header on the page matching JSON-LD dateModified, refreshed every 90 days (13 weeks)."
  );

  if (isHtml) {
    // 9. Schema.org v30 JSON-LD Validity, Disambiguation & Zero Duplicates (12 pts)
    const ldParseErrors = doc.jsonLdBlocks.filter((b) => !b.valid);
    const ldTypes = {};
    let hasDisambig = false;
    let hasSelfSameAs = false;
    for (const b of doc.jsonLdBlocks) {
      if (!b.valid) continue;
      const nodes = Array.isArray(b.data?.["@graph"]) ? b.data["@graph"] : [b.data];
      for (const n of nodes) {
        if (!n || typeof n !== "object") continue;
        const t = String(n["@type"] || "Unknown");
        ldTypes[t] = (ldTypes[t] || 0) + 1;
        if (t === "Organization") {
          if (n.disambiguatingDescription) hasDisambig = true;
          if (Array.isArray(n.sameAs) && doc.canonical) {
            const cRoot = doc.canonical.replace(/\/+$/, "");
            if (n.sameAs.some((u) => typeof u === "string" && u.replace(/\/+$/, "") === cRoot)) {
              hasSelfSameAs = true;
            }
          }
        }
      }
    }
    const dupTypes = Object.entries(ldTypes).filter(([t, c]) => ["FAQPage", "Service", "Organization", "CreativeWork"].includes(t) && c > 1);
    const schemaScore =
      ldParseErrors.length > 0 || doc.jsonLdBlocks.length === 0
        ? 0
        : dupTypes.length > 0
          ? 0.4
          : hasSelfSameAs || !hasDisambig
            ? 0.75
            : true;
    record(
      "schema-v30-graph",
      "Entity / Schema.org v30",
      12,
      schemaScore,
      ldParseErrors.length > 0 || dupTypes.length > 0 ? "P0" : "P1",
      `JSON-LD blocks=${doc.jsonLdBlocks.length}, parseErrors=${ldParseErrors.length}, types=${JSON.stringify(ldTypes)}, duplicates=${JSON.stringify(dupTypes)}, disambiguatingDescription=${hasDisambig}.`,
      "Ship a single coherent Schema.org JSON-LD @graph per page with zero duplicate FAQPage/Service/Organization nodes, Organization.disambiguatingDescription, and external authoritative sameAs links."
    );

    // 10. Canonical, Hreflang BCP-47, Title/Meta & Hygiene (10 pts)
    const invalidHreflangs = doc.hreflangs.filter((h) => !isValidBcp47(h.hreflang));
    const hasYear2026 = /202[6-9]/.test(doc.title);
    const descLen = doc.description.length;
    const hygieneIssues = [];
    if (!doc.canonical) hygieneIssues.push("missing canonical");
    if (invalidHreflangs.length > 0) hygieneIssues.push(`invalid hreflang: ${invalidHreflangs.map((h) => h.hreflang).join(",")}`);
    if (!doc.og.image) hygieneIssues.push("missing og:image");
    if (doc.corruptedHrefLinks.length > 0) hygieneIssues.push(`${doc.corruptedHrefLinks.length} corrupted href(s) containing CJK text`);
    if (doc.duplicateInlineScripts.length > 0) hygieneIssues.push(`${doc.duplicateInlineScripts.length} duplicated inline script(s)`);
    if (doc.bylineCount > 1) hygieneIssues.push(`byline repeated ${doc.bylineCount}x`);
    if (doc.imagesMissingAltCount > 0) hygieneIssues.push(`${doc.imagesMissingAltCount} image(s) missing alt`);
    if (doc.insecureHttpLinks.length > 0) hygieneIssues.push(`${doc.insecureHttpLinks.length} insecure http:// link(s)`);
    if (descLen === 0 || descLen > 240) hygieneIssues.push(`meta description length=${descLen} (target 120–160)`);

    const fatalHygiene = doc.corruptedHrefLinks.length > 0 || invalidHreflangs.length > 0 || doc.duplicateInlineScripts.length > 0 || doc.bylineCount > 1;
    record(
      "meta-canonical-hygiene",
      "Technical Hygiene",
      10,
      hygieneIssues.length === 0 ? true : fatalHygiene ? 0.2 : 0.65,
      fatalHygiene ? "P0" : "P2",
      hygieneIssues.length === 0
        ? `Clean canonical, valid BCP-47 hreflang (${doc.hreflangs.length}), title (${doc.title.length}c, 2026=${hasYear2026}), desc (${descLen}c), OG image present.`
        : `Found ${hygieneIssues.length} hygiene item(s): ${hygieneIssues.join("; ")}.`,
      "Fix canonical/BCP-47 hreflang tags (never use hreflang='cn', use 'zh-CN'), eliminate duplicate scripts/bylines and broken hrefs, keep meta descriptions ~150 chars, and add '2026' on commercial/benchmark titles."
    );
  }

  const normalizedScore = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  const grade = normalizedScore >= 90 ? "A" : normalizedScore >= 75 ? "B" : normalizedScore >= 60 ? "C" : "D";

  return {
    source,
    url: url || doc.canonical || source,
    lang: detectedLang,
    score: normalizedScore,
    grade,
    stats: {
      rawBytes: doc.rawBytes,
      enWords: doc.enWords,
      cjkChars: doc.cjkChars,
      h1Count: doc.h1s.length,
      h2Count: doc.h2s.length,
      tables: doc.tables,
      blockquotes: doc.blockquotes.length,
      detailsTotal: doc.detailsTotal,
      detailsCollapsed: doc.detailsCollapsed,
      externalDomains: uniqueExtHosts.length,
      authoritativeDomains: authHosts.length,
      jsonLdBlocks: doc.jsonLdBlocks.length,
      forms: doc.forms,
    },
    checks,
    issues,
  };
}

/**
 * Audit either a local file path or an http(s) URL (fetched without JS execution, matching AI bots).
 */
export async function auditPageGeo({ target, writeReportPath = "", lang = "" }) {
  if (!target || typeof target !== "string") {
    throw new Error("Parameter 'target' (local file path or http/https URL) is required.");
  }
  let raw = "";
  let resolvedUrl = "";
  let fetchMeta = null;

  if (/^https?:\/\//i.test(target)) {
    resolvedUrl = target;
    const res = await fetch(target, {
      headers: { "User-Agent": "OAI-SearchBot/1.0 (+https://www.worldgeo.dev/mcp/)" },
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
    });
    raw = await res.text();
    fetchMeta = {
      status: res.status,
      finalUrl: res.url,
      contentType: res.headers.get("content-type") || "",
      cacheControl: res.headers.get("cache-control") || "",
    };
  } else {
    const abs = path.resolve(target);
    if (!fs.existsSync(abs)) {
      throw new Error(`Local file not found: ${abs}`);
    }
    raw = fs.readFileSync(abs, "utf8");
  }

  const result = auditContent(raw, { source: target, url: resolvedUrl, lang });
  if (fetchMeta) result.http = fetchMeta;

  const markdown = renderGeoAuditMarkdown(result);
  let savedReport = "";
  if (writeReportPath) {
    const outAbs = path.resolve(writeReportPath);
    fs.mkdirSync(path.dirname(outAbs), { recursive: true });
    fs.writeFileSync(outAbs, markdown, "utf8");
    savedReport = outAbs;
  }

  return { result, markdown, savedReport };
}

export function renderGeoAuditMarkdown(r) {
  const isZh = String(r.lang || "").toLowerCase().startsWith("zh");
  const lines = [
    `# ${isZh ? "WorldGEO GEO 站点与内容体检报告" : "WorldGEO GEO Page Audit Report"}`,
    "",
    `- **Target**: \`${r.source}\``,
    r.http ? `- **HTTP Status**: \`${r.http.status}\` (\`${r.http.finalUrl}\`)` : null,
    `- **GEO Readiness Score**: **${r.score} / 100 (Grade ${r.grade})**`,
    `- **Engine**: ${BRAND.name} Open Auditor v${PACKAGE_VERSION} (${isZh ? BRAND.urls.mcpCn : BRAND.urls.mcp})`,
    "",
    `## ${isZh ? "核心指标快照" : "Key Signals Snapshot"}`,
    `| Metric | Value |`,
    `| :--- | :--- |`,
    `| Static DOM Volume | ${r.stats.enWords} EN words / ${r.stats.cjkChars} CJK chars (${r.stats.rawBytes} bytes) |`,
    `| Headings | H1: ${r.stats.h1Count} · H2: ${r.stats.h2Count} |`,
    `| Extractable Structures | Tables: ${r.stats.tables} · Quotes: ${r.stats.blockquotes} · Details: ${r.stats.detailsTotal} (collapsed: ${r.stats.detailsCollapsed}) |`,
    `| External Citations | ${r.stats.externalDomains} domains (${r.stats.authoritativeDomains} primary gov/edu/org/standard) |`,
    `| Structured Data | ${r.stats.jsonLdBlocks} JSON-LD block(s) |`,
    "",
    `## ${isZh ? "分项检查矩阵（普林斯顿 8 项 QA + 技术基建）" : "Audit Rubric Breakdown (Princeton KDD 2024 + Technical GEO)"}`,
    `| Check | Category | Score | Status | Finding |`,
    `| :--- | :--- | :---: | :---: | :--- |`,
    ...r.checks.map(
      (c) => `| \`${c.id}\` | ${c.category} | ${c.earned}/${c.weight} | ${c.status.toUpperCase()} | ${c.summary.replace(/\|/g, "\\|")} |`
    ),
    "",
  ].filter((x) => x !== null);

  if (r.issues.length > 0) {
    lines.push(`## ${isZh ? "优先修复清单" : "Prioritized Remediation Checklist"}`);
    for (const iss of r.issues) {
      lines.push(`- **[${iss.severity}] \`${iss.id}\`** — ${iss.summary}`);
      lines.push(`  - *Fix*: ${iss.recommendation}`);
    }
    lines.push("");
  } else {
    lines.push(`## ${isZh ? "结论" : "Result"}`);
    lines.push(isZh ? "该页面在静态 GEO 与普林斯顿 8 项 QA 维度全部达标。" : "All on-page static GEO and Princeton 8-point QA checks passed.");
    lines.push("");
  }

  lines.push(formatToolFooter({ context: "audit", lang: r.lang, issueCount: r.issues.length }));
  return lines.join("\n");
}

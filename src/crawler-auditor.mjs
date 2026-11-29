/**
 * Direction 1B: AI Crawler, robots.txt, _redirects chain & live HTTP bot auditor.
 * Tracks 25+ global and Chinese AI search/training crawlers.
 */

import fs from "node:fs";
import path from "node:path";
import { BRAND, formatToolFooter } from "./brand.mjs";

export const AI_CRAWLERS = [
  // Global search & answer engines (CRITICAL)
  { ua: "OAI-SearchBot", vendor: "OpenAI (ChatGPT Search)", tier: "critical", note: "Powers live ChatGPT Search citations." },
  { ua: "ChatGPT-User", vendor: "OpenAI (ChatGPT Browse)", tier: "critical", note: "Fetches pages on demand during ChatGPT conversations." },
  { ua: "GPTBot", vendor: "OpenAI (Model Training)", tier: "high", note: "Feeds OpenAI pretraining/entity memory." },
  { ua: "PerplexityBot", vendor: "Perplexity AI", tier: "critical", note: "Primary Perplexity citation index crawler." },
  { ua: "Perplexity-User", vendor: "Perplexity On-Demand", tier: "high", note: "User-triggered page retrieval in Perplexity." },
  { ua: "ClaudeBot", vendor: "Anthropic Claude", tier: "critical", note: "Blocking Claude crawlers causes ~81% citation loss in Claude." },
  { ua: "Claude-SearchBot", vendor: "Anthropic Claude Search", tier: "critical", note: "Live search/grounding crawler for Claude." },
  { ua: "Googlebot", vendor: "Google / AI Overviews / AI Mode", tier: "critical", note: "Core index for Google AI Overviews and AI Mode." },
  { ua: "Google-Extended", vendor: "Google Gemini Grounding", tier: "high", note: "Controls Gemini model data eligibility." },
  { ua: "Bingbot", vendor: "Microsoft Bing / Copilot", tier: "critical", note: "100% of Microsoft Copilot grounding relies on Bing index." },
  // Chinese AI engines (CRITICAL for Track A China entry)
  { ua: "DeepSeekBot", vendor: "DeepSeek", tier: "critical-china", note: "China Track A core reasoning/search engine." },
  { ua: "Bytespider", vendor: "ByteDance (Doubao / 豆包)", tier: "critical-china", note: "Feeds Doubao & ByteDance retrieval index." },
  { ua: "MoonshotBot", vendor: "Moonshot AI (Kimi)", tier: "critical-china", note: "Feeds Kimi search & long-context grounding." },
  { ua: "Baiduspider", vendor: "Baidu (Wenxin / 文心)", tier: "critical-china", note: "Feeds Wenxin / Ernie & Baidu AI Search." },
  { ua: "Sogou web spider", vendor: "Tencent (Yuanbao / 元宝)", tier: "high-china", note: "Connected to Tencent/WeChat search ecosystem." },
  { ua: "YisouSpider", vendor: "Alibaba (Quark / Tongyi)", tier: "high-china", note: "Alibaba search & Tongyi ecosystem." },
  // Secondary / Ecosystem
  { ua: "Applebot", vendor: "Apple Intelligence / Siri", tier: "medium", note: "Apple Search & Siri answers." },
  { ua: "Applebot-Extended", vendor: "Apple AI Training", tier: "medium", note: "Apple foundation model inclusion." },
  { ua: "Amazonbot", vendor: "Amazon Rufus / Alexa", tier: "medium", note: "Amazon AI shopping answers." },
  { ua: "meta-externalagent", vendor: "Meta AI", tier: "medium", note: "Meta AI live web retrieval." },
  { ua: "DuckAssistBot", vendor: "DuckDuckGo AI Assist", tier: "medium", note: "Privacy-focused AI answers." },
  { ua: "GrokBot", vendor: "xAI Grok", tier: "medium", note: "Grok search grounding." },
  { ua: "CCBot", vendor: "Common Crawl", tier: "medium", note: "Feeds numerous open-weight LLMs." },
];

/**
 * Evaluate robots.txt rules for a given User-Agent on root path "/".
 * Implements RFC 9309 group matching (specific UA overrides '*', longest matching path wins; Allow beats Disallow on tie).
 */
export function evaluateRobotsForUa(robotsTxt, userAgent, testPath = "/") {
  const lines = String(robotsTxt || "").split(/\r?\n/);
  const groups = [];
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();

    if (field === "user-agent") {
      if (!current || current.rules.length > 0) {
        current = { uas: [], rules: [] };
        groups.push(current);
      }
      current.uas.push(val.toLowerCase());
    } else if ((field === "allow" || field === "disallow") && current) {
      current.rules.push({ type: field, path: val });
    }
  }

  const uaLow = userAgent.toLowerCase();
  const matchedSpecific = groups.filter((g) => g.uas.some((u) => u !== "*" && (uaLow === u || uaLow.startsWith(u))));
  const matched = matchedSpecific.length > 0 ? matchedSpecific : groups.filter((g) => g.uas.includes("*"));
  const explicit = matchedSpecific.length > 0;

  if (matched.length === 0) {
    return { allowed: true, explicit: false, matchedRule: "(implicit allow — no matching group)" };
  }

  let bestRule = null;
  for (const g of matched) {
    for (const r of g.rules) {
      if (r.type === "disallow" && r.path === "") {
        // Empty Disallow means allow all
        if (!bestRule || bestRule.len < 0) bestRule = { allowed: true, len: 0, text: "Disallow: (empty)" };
        continue;
      }
      if (testPath.startsWith(r.path)) {
        const len = r.path.length;
        const allowed = r.type === "allow";
        if (!bestRule || len > bestRule.len || (len === bestRule.len && allowed && !bestRule.allowed)) {
          bestRule = { allowed, len, text: `${r.type}: ${r.path}` };
        }
      }
    }
  }

  return {
    allowed: bestRule ? bestRule.allowed : true,
    explicit,
    matchedRule: bestRule ? bestRule.text : "(no path rule matched — default allow)",
  };
}

/**
 * Inspect _redirects file for redirect chains (301 -> 301 or missing trailing slash).
 */
export function auditRedirectsText(redirectsTxt) {
  const rules = new Map();
  const chains = [];
  for (const raw of String(redirectsTxt || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    rules.set(parts[0], { to: parts[1], code: parts[2] || "301" });
  }
  for (const [src, { to }] of rules.entries()) {
    if (rules.has(to)) {
      chains.push({ from: src, via: to, final: rules.get(to).to });
    }
  }
  return { totalRules: rules.size, chains };
}

export async function auditAiCrawlers({ target, liveProbe = false, lang = "en" }) {
  if (!target) throw new Error("Parameter 'target' (domain URL or local deploy directory/robots.txt) is required.");

  let robotsTxt = "";
  let hasSitemapDirective = false;
  let redirectsAudit = null;
  let liveProbes = [];
  let sourceLabel = target;

  if (/^https?:\/\//i.test(target)) {
    const base = new URL(target).origin;
    sourceLabel = `${base}/robots.txt`;
    const r = await fetch(sourceLabel, { signal: AbortSignal.timeout(15000) });
    robotsTxt = r.ok ? await r.text() : "";
    if (liveProbe) {
      for (const ua of ["OAI-SearchBot/1.0", "PerplexityBot/1.0", "ClaudeBot/1.0", "Bytespider"]) {
        try {
          const pr = await fetch(base + "/", {
            method: "HEAD",
            headers: { "User-Agent": ua },
            signal: AbortSignal.timeout(10000),
          });
          liveProbes.push({ ua, status: pr.status, ok: pr.status >= 200 && pr.status < 400 });
        } catch (err) {
          liveProbes.push({ ua, status: 0, ok: false, error: err.message });
        }
      }
    }
  } else {
    const abs = path.resolve(target);
    const robotsPath = fs.existsSync(abs) && fs.statSync(abs).isDirectory() ? path.join(abs, "robots.txt") : abs;
    if (!fs.existsSync(robotsPath)) {
      throw new Error(`robots.txt not found at: ${robotsPath}`);
    }
    sourceLabel = robotsPath;
    robotsTxt = fs.readFileSync(robotsPath, "utf8");
    const redirPath = path.join(path.dirname(robotsPath), "_redirects");
    if (fs.existsSync(redirPath)) {
      redirectsAudit = auditRedirectsText(fs.readFileSync(redirPath, "utf8"));
    }
  }

  hasSitemapDirective = /^sitemap:\s*https?:\/\//im.test(robotsTxt);

  const matrix = AI_CRAWLERS.map((bot) => {
    const res = evaluateRobotsForUa(robotsTxt, bot.ua, "/");
    return { ...bot, ...res };
  });

  const blockedCritical = matrix.filter((m) => !m.allowed && m.tier.startsWith("critical"));
  const blockedAny = matrix.filter((m) => !m.allowed);
  const explicitAllowed = matrix.filter((m) => m.allowed && m.explicit);

  const score = Math.max(
    0,
    100 -
      blockedCritical.length * 18 -
      (blockedAny.length - blockedCritical.length) * 5 -
      (hasSitemapDirective ? 0 : 10) -
      ((redirectsAudit?.chains.length || 0) > 0 ? 10 : 0)
  );

  const lines = [
    `# WorldGEO AI Crawler & Infrastructure Audit`,
    "",
    `- **Source**: \`${sourceLabel}\``,
    `- **Crawler Readiness Score**: **${score} / 100**`,
    `- **Summary**: ${matrix.length - blockedAny.length}/${matrix.length} AI crawlers allowed (${explicitAllowed.length} explicitly welcomed, **${blockedCritical.length} critical crawlers blocked**) · Sitemap directive: ${hasSitemapDirective ? "YES" : "MISSING"}`,
    redirectsAudit
      ? `- **Redirects Check**: ${redirectsAudit.totalRules} rules, ${redirectsAudit.chains.length} redirect chain(s)`
      : null,
    "",
    `| Crawler | Engine / Vendor | Priority | Access | Rule |`,
    `| :--- | :--- | :---: | :---: | :--- |`,
    ...matrix.map(
      (m) => `| \`${m.ua}\` | ${m.vendor} | ${m.tier} | ${m.allowed ? (m.explicit ? "ALLOW (explicit)" : "ALLOW (*)") : "**BLOCKED**"} | \`${m.matchedRule}\` |`
    ),
    "",
  ].filter((x) => x !== null);

  if (blockedCritical.length > 0) {
    lines.push("## Critical Fixes Required");
    for (const b of blockedCritical) {
      lines.push(`- **Unblock \`${b.ua}\`** (${b.vendor}): ${b.note}`);
    }
    lines.push("");
  }

  if (redirectsAudit && redirectsAudit.chains.length > 0) {
    lines.push("## Redirect Chains Detected in `_redirects`");
    for (const c of redirectsAudit.chains) {
      lines.push(`- \`${c.from}\` → \`${c.via}\` → \`${c.final}\` (flatten to single-hop 301)`);
    }
    lines.push("");
  }

  if (liveProbes.length > 0) {
    lines.push("## Live HTTP Bot Reachability");
    for (const p of liveProbes) {
      lines.push(`- \`${p.ua}\` → HTTP ${p.status} (${p.ok ? "OK" : p.error || "BLOCKED/ERROR"})`);
    }
    lines.push("");
  }

  lines.push(formatToolFooter({ context: "audit", lang, issueCount: blockedAny.length + (hasSitemapDirective ? 0 : 1) }));

  return {
    result: { source: sourceLabel, score, hasSitemapDirective, blockedCritical, blockedAny, matrix, redirectsAudit, liveProbes },
    markdown: lines.join("\n"),
  };
}

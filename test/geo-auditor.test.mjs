import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { auditContent, auditPageGeo } from "../src/geo-auditor.mjs";
import { auditAiCrawlers, evaluateRobotsForUa, auditRedirectsText } from "../src/crawler-auditor.mjs";
import { generateGeoSchema, compileLlmsTxt } from "../src/schema-and-llms.mjs";

const FLAWED_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Acme Solutions</title>
  <link rel="alternate" hreflang="cn" href="https://acme.example.com/cn/">
  <script type="application/ld+json">{"@type":"FAQPage","mainEntity":[]}</script>
  <script type="application/ld+json">{"@type":"FAQPage","mainEntity":[]}</script>
</head>
<body>
  <main>
    <h1>Welcome to Acme</h1>
    <h1>Duplicate Heading</h1>
    <p>Short copy.</p>
    <details><summary>Hidden FAQ 1</summary><p>Hidden answer.</p></details>
    <details><summary>Hidden FAQ 2</summary><p>Hidden answer 2.</p></details>
  </main>
</body>
</html>`;

const STRONG_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Acme Industrial Sensors 2026 — GEO & Compliance Reference</title>
  <meta name="description" content="Complete 2026 technical pricing, ISO 9001 certifications, and China/Global deployment guide for Acme Industrial Sensors with measurable benchmarks.">
  <link rel="canonical" href="https://acme.example.com/sensors/">
  <link rel="alternate" hreflang="en" href="https://acme.example.com/sensors/">
  <link rel="alternate" hreflang="zh-CN" href="https://acme.example.com/cn/sensors/">
  <link rel="alternate" hreflang="x-default" href="https://acme.example.com/sensors/">
  <meta property="og:image" content="https://acme.example.com/og.png">
  <script type="application/ld+json">{
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://acme.example.com/#organization",
        "name": "Acme Sensors",
        "url": "https://acme.example.com/",
        "disambiguatingDescription": "Industrial automation sensor manufacturer based in Munich, distinct from Acme Consumer Tools.",
        "sameAs": ["https://www.wikidata.org/wiki/Q12345"]
      },
      {
        "@type": "WebPage",
        "@id": "https://acme.example.com/sensors/#webpage",
        "url": "https://acme.example.com/sensors/",
        "dateModified": "2026-11-29"
      }
    ]
  }</script>
</head>
<body>
  <main>
    <p>Last Verified &amp; Updated: 2026-11-29</p>
    <h1>Acme Industrial Sensors 2026 Technical Benchmark</h1>
    <p class="bluf">Acme Industrial Sensors delivers IP69K temperature and vibration telemetry for 1,200+ factories across 18 countries, achieving 99.94% uptime, 14-day deployment, and certified compliance with ISO 9001 and IEC 61508 standards at $480 per unit.</p>
    <h2>Verified Performance Benchmarks</h2>
    <p>Across 450 production lines tested over 12 months in 2026, plants reduced unplanned downtime by 37% and cut maintenance cost by $145,000 per line. Official documentation references <a href="https://www.iso.org/standards.html">ISO Standards</a>, <a href="https://www.nist.gov/">NIST Metrology</a>, and <a href="https://www.caict.ac.cn/">CAICT Testing</a>. Additional engineering detail covers calibration drift below 0.05% over 36 months, ambient operating tolerance from -40C to 125C, Modbus TCP and OPC UA native telemetry, edge buffering for 72 hours during WAN outages, zero-downtime firmware verification, and bilingual documentation for mainland plant teams. Factories deploying dual-sensor redundancy report 98.6% fault detection accuracy prior to bearing failure, verified in quarterly third-party audits covering 280 sites across electronics, automotive stamping, pharmaceutical cold chain, and precision CNC machining operations throughout 2026.</p>
    <blockquote>"Moving to static specification tables and verifiable ISO test records lifted our procurement citation accuracy within 60 days." — Elena Vance, VP of Reliability Engineering</blockquote>
    <h2>Specification Comparison Table</h2>
    <table>
      <thead><tr><th>Model</th><th>Accuracy</th><th>Unit Price</th><th>Lead Time</th></tr></thead>
      <tbody>
        <tr><td>AS-200</td><td>0.05%</td><td>$480</td><td>7 days</td></tr>
        <tr><td>AS-500</td><td>0.02%</td><td>$890</td><td>14 days</td></tr>
      </tbody>
    </table>
    <details open><summary>What certifications are included?</summary><p>ISO 9001, CE, UL, and China CCC documentation ship with every unit.</p></details>
    <details open><summary>How are regional compliance and calibration records maintained?</summary><p>Every hardware batch includes downloadable NIST-traceable calibration certificates, bilingual Chinese and English safety sheets, automated checksum validation, and transparent five-year warranty coverage across European, North American, and Mainland China industrial deployments without proprietary lock-in or hidden licensing fees.</p></details>
  </main>
</body>
</html>`;

describe("Direction 1A: GEO Page Auditor", () => {
  it("catches duplicate H1, invalid hreflang='cn', collapsed details, duplicate FAQPage, and missing BLUF/quotes", () => {
    const res = auditContent(FLAWED_HTML, { source: "flawed.html" });
    assert.ok(res.score < 50, `Expected flawed page score < 50, got ${res.score}`);
    const ids = new Set(res.issues.map((i) => i.id));
    assert.ok(ids.has("heading-hierarchy"));
    assert.ok(ids.has("tables-and-visible-faqs"));
    assert.ok(ids.has("schema-v30-graph"));
    assert.ok(ids.has("meta-canonical-hygiene"));
    assert.ok(ids.has("named-expert-quotes"));
    const hygiene = res.issues.find((i) => i.id === "meta-canonical-hygiene");
    assert.match(hygiene.summary, /invalid hreflang: cn/);
  });

  it("scores a fully compliant GEO HTML page >= 95 (Grade A)", () => {
    const res = auditContent(STRONG_HTML, { source: "strong.html" });
    assert.ok(res.score >= 95, `Expected strong page score >= 95, got ${res.score}: ${JSON.stringify(res.issues)}`);
    assert.equal(res.grade, "A");
  });

  it("does not miscount article-byline-* child classes or valid decorative alt='' images", () => {
    const htmlWithBylineAndDecorativeImg = STRONG_HTML.replace(
      "<p>Last Verified",
      `<img src="/loader.svg" alt=""><p class="article-byline"><span class="article-byline-author">By Alex</span><span class="article-byline-sep">·</span></p><p>Last Verified`
    );
    const res = auditContent(htmlWithBylineAndDecorativeImg, { source: "byline.html" });
    assert.equal(res.score, 100, `Expected score 100, got ${res.score}: ${JSON.stringify(res.issues)}`);
  });

  it("writes a branded GEO_AUDIT_REPORT.md with WorldGEO URL, Dylan Ford contact, and 48h free baseline", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "worldgeo-audit-"));
    const htmlFile = path.join(tmpDir, "sample.html");
    const reportFile = path.join(tmpDir, "GEO_AUDIT_REPORT.md");
    fs.writeFileSync(htmlFile, FLAWED_HTML, "utf8");

    const out = await auditPageGeo({ target: htmlFile, writeReportPath: reportFile });
    assert.equal(out.savedReport, reportFile);
    const md = fs.readFileSync(reportFile, "utf8");
    assert.match(md, /https:\/\/www\.worldgeo\.dev\//);
    assert.match(md, /dylanford@worldgeo\.dev/);
    assert.match(md, /48-hour/i);
    assert.match(md, /request_worldgeo_48h_baseline/);
    assert.doesNotMatch(md, /24 hours/i);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});

describe("Direction 1B: AI Crawler & _redirects Auditor", () => {
  it("flags blocked ClaudeBot and detects multi-hop _redirects chains", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "worldgeo-crawl-"));
    fs.writeFileSync(
      path.join(tmpDir, "robots.txt"),
      "User-agent: *\nAllow: /\n\nUser-agent: ClaudeBot\nDisallow: /\n",
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "_redirects"),
      "/old-page /mid-page 301\n/mid-page /new-page/ 301\n",
      "utf8"
    );

    const out = await auditAiCrawlers({ target: tmpDir });
    assert.equal(out.result.hasSitemapDirective, false);
    assert.equal(out.result.blockedCritical.length, 1);
    assert.equal(out.result.blockedCritical[0].ua, "ClaudeBot");
    assert.equal(out.result.redirectsAudit.chains.length, 1);
    assert.match(out.markdown, /Unblock `ClaudeBot`/);
    assert.match(out.markdown, /\/old-page.*\/mid-page.*\/new-page\//);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("evaluates RFC 9309 allow/disallow specificity properly", () => {
    const robots = "User-agent: *\nDisallow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n";
    assert.equal(evaluateRobotsForUa(robots, "OAI-SearchBot").allowed, true);
    assert.equal(evaluateRobotsForUa(robots, "OAI-SearchBot").explicit, true);
    assert.equal(evaluateRobotsForUa(robots, "PerplexityBot").allowed, false);

    const redir = auditRedirectsText("/a /b 301\n/c /d 301\n");
    assert.equal(redir.totalRules, 2);
    assert.equal(redir.chains.length, 0);
  });
});

describe("Direction 1C & 1D: Schema.org v30 & llms.txt Compiler", () => {
  it("generates single unified @graph and strips self-referential sameAs", () => {
    const out = generateGeoSchema({
      origin: "https://acme.example.com/",
      pageUrl: "https://acme.example.com/pricing/",
      title: "Acme Pricing 2026",
      organizationName: "Acme Corp",
      disambiguatingDescription: "B2B robotics vendor, unrelated to Acme Media.",
      sameAs: ["https://acme.example.com", "https://acme.example.com/", "https://www.wikidata.org/wiki/Q42"],
      faqs: [{ question: "Is baseline free?", answer: "Yes, free within 48 hours." }],
    });
    const org = out.schema["@graph"].find((n) => n["@type"] === "Organization");
    assert.deepEqual(org.sameAs, ["https://www.wikidata.org/wiki/Q42"]);
    assert.equal(out.schema["@graph"].filter((n) => n["@type"] === "FAQPage").length, 1);
  });

  it("compiles canonical llms.txt with trailing slashes on directory pages and extensionless single pages", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "worldgeo-llms-"));
    fs.mkdirSync(path.join(tmpDir, "pricing"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "cn", "pricing"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "index.html"), "<html lang='en'><head><title>Home</title></head><body><main><p>Home text</p></main></body></html>");
    fs.writeFileSync(path.join(tmpDir, "contact.html"), "<html lang='en'><head><title>Contact</title></head><body><main><p>Contact text</p></main></body></html>");
    fs.writeFileSync(path.join(tmpDir, "pricing", "index.html"), "<html lang='en'><head><title>Pricing</title></head><body><main><p>Pricing text</p></main></body></html>");
    fs.writeFileSync(path.join(tmpDir, "cn", "pricing", "index.html"), "<html lang='zh-CN'><head><title>报价</title></head><body><main><p>中文报价</p></main></body></html>");

    const out = compileLlmsTxt({
      siteDir: tmpDir,
      origin: "https://acme.example.com",
      brandName: "Acme",
      includeFull: true,
      writeFiles: true,
    });
    assert.equal(out.pagesCount, 4);
    assert.equal(out.written.length, 2);
    assert.match(out.llmsTxt, /https:\/\/acme\.example\.com\/\)/);
    assert.match(out.llmsTxt, /https:\/\/acme\.example\.com\/contact\)/);
    assert.match(out.llmsTxt, /https:\/\/acme\.example\.com\/pricing\/\)/);
    assert.match(out.llmsTxt, /https:\/\/acme\.example\.com\/cn\/pricing\/\)/);
    assert.doesNotMatch(out.llmsTxt, /\.html\)/);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { scanChinaCompliance, generateChinaEntityLexicon } from "../src/china-compliance.mjs";

describe("Direction 2: Three-Layer China AI Compliance Gate", () => {
  it("flags Layer 1 Advertising Law, medical, finance, and AI-ranking guarantees", () => {
    const risky = `
      我们是全网第一、国家级顶级工艺品牌，100%有效且保证排名第一！
      该产品可以根治慢性病且无任何副作用，投资套餐保本保收益。
      Our solution is the best in the world and will guarantee #1 on DeepSeek.
    `;
    const out = scanChinaCompliance({ content: risky, industry: "medical", lang: "zh-CN" });
    assert.equal(out.result.verdict, "BLOCK_BEFORE_PUBLISH");
    const ids = new Set(out.result.findings.map((f) => f.ruleId));
    assert.ok(ids.has("L1-AD-EXTREME-ZH"));
    assert.ok(ids.has("L1-AD-EXTREME-EN"));
    assert.ok(ids.has("L1-MEDICAL-FSMP"));
    assert.ok(ids.has("L1-FINANCE-GUARANTEE"));
    assert.ok(ids.has("L1-AI-RANK-GUARANTEE"));
    assert.match(out.markdown, /dylanford@worldgeo\.dev/);
    assert.match(out.markdown, /48 小时/);
  });

  it("flags Layer 2 sovereignty / country-list traps", () => {
    const html = `<p>We ship to countries including China, Taiwan, and Hong Kong. 覆盖中港台三国市场。</p>`;
    const out = scanChinaCompliance({ content: html, industry: "general", lang: "en" });
    assert.equal(out.result.verdict, "BLOCK_BEFORE_PUBLISH");
    const ids = new Set(out.result.findings.map((f) => f.ruleId));
    assert.ok(ids.has("L2-GEO-COUNTRIES-LIST"));
    assert.ok(ids.has("L2-MAINLAND-VS-COUNTRY"));
  });

  it("flags Layer 3 PIPL sensitive PII, missing privacy link on form, and blocked Western trackers", () => {
    const html = `
      <html><head>
        <script src="https://www.googletagmanager.com/gtag/js?id=G-123"></script>
        <script src="https://connect.facebook.net/en_US/fbevents.js"></script>
      </head><body>
        <form action="/lead">
          <input type="email" name="email">
          <input type="text" name="id_card" placeholder="身份证号">
        </form>
      </body></html>
    `;
    const out = scanChinaCompliance({ content: html, industry: "general", lang: "en" });
    assert.equal(out.result.verdict, "BLOCK_BEFORE_PUBLISH");
    const ids = new Set(out.result.findings.map((f) => f.ruleId));
    assert.ok(ids.has("L3-PIPL-SENSITIVE-PII"));
    assert.ok(ids.has("L3-PIPL-NO-PRIVACY-LINK"));
    assert.ok(ids.has("L3-CROSS-BORDER-TRACKERS"));
  });

  it("passes clean, verifiable, compliant Chinese & English copy with PASS verdict", () => {
    const clean = `
      <html><body>
        <p>示例工业传感器成立于 2012 年，通过 ISO 9001 质量认证，面向中国内地、中国香港、中国澳门与中国台湾地区制造企业提供技术支持。</p>
        <form action="/api/contact">
          <input type="email" name="email">
          <p>提交即代表您已阅读我们的<a href="/privacy">隐私政策</a>，仅用于回复您的咨询。</p>
        </form>
      </body></html>
    `;
    const out = scanChinaCompliance({ content: clean, industry: "industrial", lang: "zh-CN" });
    assert.equal(out.result.verdict, "PASS");
    assert.equal(out.result.counts.total, 0);
  });

  it("generates a complete bilingual China Entity & Red-Line Lexicon", () => {
    const out = generateChinaEntityLexicon({
      brandNameEn: "NordicValve",
      brandNameZh: "诺迪阀门",
      legalEntity: "NordicValve AB",
      website: "https://nordicvalve.example.com",
      category: "Industrial Cryogenic Valves",
      coreFacts: ["ISO 28921-1 certified", "Founded 1998 in Gothenburg"],
      confusedEntities: ["Nordic Valve Consumer Plumbing"],
    });
    assert.match(out.markdown, /NordicValve \(诺迪阀门\)/);
    assert.match(out.markdown, /DeepSeek & Kimi/);
    assert.match(out.markdown, /Tencent Yuanbao/);
    assert.match(out.markdown, /dylanford@worldgeo\.dev/);
  });
});

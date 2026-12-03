/**
 * Direction 2: WorldGEO Three-Layer China AI Compliance Gate & Bilingual Entity Lexicon Generator
 *
 * Layer 1: PRC Advertising Law (Art. 9) absolute/extreme words & regulated vertical claims
 *          (medical/FSMP/NMPA, food/supplements, finance/returns, unsubstantiated industrial claims).
 * Layer 2: Geographic, sovereignty & administrative naming compliance (Hong Kong SAR, China;
 *          Macau SAR, China; Taiwan, China) & value-orientation sensitivity flags.
 * Layer 3: PIPL (Personal Information Protection Law) data collection, consent & cross-border hygiene.
 */

import fs from "node:fs";
import path from "node:path";
import { stripTags } from "./html-parser.mjs";
import { BRAND, PACKAGE_VERSION, formatToolFooter } from "./brand.mjs";

const RULES = [
  // ======================== LAYER 1: PRC ADVERTISING LAW ========================
  {
    id: "L1-AD-EXTREME-ZH",
    layer: "Layer 1: PRC Advertising Law (Art. 9)",
    severity: "HIGH",
    industries: ["all"],
    pattern: /(?:国家级|最高级|最佳|第一品牌|全网第一|行业第一|世界第一|全球第一|唯一指定|绝对领先|顶级工艺|极致疗效|永久有效|万能|100%有效|百分百有效|零风险|史上最强|独一无二)/g,
    reason: "PRC Advertising Law Art. 9 prohibits unsubstantiated absolute/superlative terms ('国家级', '最高级', '最佳', '第一', '绝对', '唯一', '100%有效').",
    rewrite: "Replace superlatives with verifiable, dated, source-attributed benchmarks (e.g., cite a specific third-party evaluation, standard number, or disclosed sample size).",
  },
  {
    id: "L1-AD-EXTREME-EN",
    layer: "Layer 1: PRC Advertising Law (Art. 9)",
    severity: "MEDIUM",
    industries: ["all"],
    pattern: /\b(?:best in the world|#1 guaranteed|world(?:'s)? best|number one guaranteed|100% guaranteed|100% effective|zero risk guaranteed|miracle cure|permanently cures)\b/gi,
    reason: "Absolute/superlative English marketing claims often violate PRC Advertising Law Art. 9 when localized or retrieved by Chinese AI engines.",
    rewrite: "State measurable parameters, test conditions, third-party certification numbers, or named customer outcomes instead of absolute claims.",
  },
  {
    id: "L1-MEDICAL-FSMP",
    layer: "Layer 1: Medical / NMPA / FSMP Red Line",
    severity: "HIGH",
    industries: ["medical", "food", "all"],
    pattern: /(?:包治百病|根治|彻底治愈|药到病除|替代药物|防癌抗癌|降血压|降血糖|无任何副作用|临床治愈率100%|guaranteed cure|cures cancer|replaces prescription medication)/gi,
    reason: "Non-drug products, medical devices, and FSMP cannot claim guaranteed cure, disease prevention, or 'zero side effects' under PRC Advertising Law Art. 16–18 & NMPA rules.",
    rewrite: "Restrict wording strictly to NMPA-approved indications/registration certificate scope and avoid curative promises on general consumer/FSMP copy.",
  },
  {
    id: "L1-FINANCE-GUARANTEE",
    layer: "Layer 1: Financial Return Guarantee Red Line",
    severity: "HIGH",
    industries: ["finance", "all"],
    pattern: /(?:保本保收益|稳赚不赔|无风险高回报|承诺年化收益|刚性兑付|guaranteed return|risk-free profit)/gi,
    reason: "PRC Advertising Law Art. 25 prohibits promising guaranteed principal/returns or 'risk-free' investment outcomes.",
    rewrite: "Disclose historical performance with explicit risk disclaimers ('Past performance does not guarantee future results').",
  },
  {
    id: "L1-AI-RANK-GUARANTEE",
    layer: "Layer 1: Unverifiable AI Ranking Promise",
    severity: "MEDIUM",
    industries: ["all"],
    pattern: /(?:保证排名第一|包进AI推荐第一位|100%被(?:DeepSeek|豆包|Kimi|ChatGPT)推荐|guarantee #1 (?:in|on) (?:ChatGPT|DeepSeek|Perplexity|AI))/gi,
    reason: "Probabilistic LLM answers cannot be contractually guaranteed for fixed #1 slots; such claims trigger anti-spam downgrades and compliance risk.",
    rewrite: "Commit to an auditable process: frozen prompt set, monthly 3-round blind runs, traceable screenshots, and compliance-gated rewrites.",
  },

  // ======================== LAYER 2: GEOGRAPHIC & SOVEREIGNTY ========================
  {
    id: "L2-GEO-COUNTRIES-LIST",
    layer: "Layer 2: Geographic & Sovereignty Naming",
    severity: "HIGH",
    industries: ["all"],
    pattern: /(?:countries?\s+(?:including|such as|like|:)\s*[^.\n]{0,120}\b(?:Taiwan|Hong Kong|Macau|Macao)\b|\b(?:China,\s*(?:Taiwan|Hong Kong|Macau)|(?:Taiwan|Hong Kong|Macau),\s*China)\b(?![^\n]{0,20}(?:SAR|Region|Province|特别行政区|地区|省)))/gi,
    reason: "Listing Hong Kong, Macau, or Taiwan as independent 'countries' alongside China triggers immediate brand-safety and regulatory blocks in China.",
    rewrite: "Use 'Countries / Regions' (国家/地区) as the header, and format consistently as 'Hong Kong SAR, China' (中国香港), 'Macau SAR, China' (中国澳门), and 'Taiwan, China' (中国台湾).",
  },
  {
    id: "L2-GEO-CN-SENSITIVE",
    layer: "Layer 2: Geographic & Sovereignty Naming",
    severity: "HIGH",
    industries: ["all"],
    pattern: /(?:中台两国|两岸两国|台湾国|香港国|西藏独立|南藏|South Tibet|Republic of Taiwan|country of Taiwan|independent country of Hong Kong)/gi,
    reason: "Direct sovereignty red-line violation — will result in Chinese AI engine exclusion and severe brand crisis.",
    rewrite: "Remove immediately and align all regional selectors, legal footers, and bilingual copy with standard PRC administrative terminology.",
  },
  {
    id: "L2-MAINLAND-VS-COUNTRY",
    layer: "Layer 2: Geographic & Sovereignty Naming",
    severity: "MEDIUM",
    industries: ["all"],
    pattern: /(?:中港台三国|中日韩台四国|China and Taiwan as separate countries)/gi,
    reason: "Grouping Mainland China with Hong Kong/Macau/Taiwan under '三国/四国' (three/four countries) violates China geographic compliance standards.",
    rewrite: "Use '两岸三地' / '中国内地及港澳台地区' / 'Greater China (Mainland China, Hong Kong SAR, Macau SAR, Taiwan, China)'.",
  },

  // ======================== LAYER 3: PIPL & DATA BOUNDARY ========================
  {
    id: "L3-PIPL-SENSITIVE-PII",
    layer: "Layer 3: PIPL Personal Data Minimization",
    severity: "HIGH",
    industries: ["all"],
    pattern: /(?:name=["'](?:id_card|idcard|shenfenzheng|passport_no|bank_card|social_security)["']|身份证号|护照号码|银行卡号)/gi,
    reason: "Collecting sensitive personal identifiers (ID card, passport, bank card) on marketing/lead web forms violates PIPL data minimization unless strictly necessary with separate explicit consent.",
    rewrite: "Limit lead forms to business contact fields (work email, company, inquiry) and clearly link your Privacy Policy with data-deletion instructions.",
  },
  {
    id: "L3-PIPL-NO-PRIVACY-LINK",
    layer: "Layer 3: PIPL Privacy & Consent Disclosure",
    severity: "MEDIUM",
    industries: ["all"],
    customCheck: (raw, plain) => {
      const hasForm = /<form\b/i.test(raw) || /type=["']email["']/i.test(raw);
      const hasPrivacy = /(?:privacy\s*policy|隐私政策|个人信息保护|data\s+deletion|数据删除)/i.test(raw + " " + plain);
      if (hasForm && !hasPrivacy) {
        return [{
          match: "<form> without privacy policy reference",
          line: 1,
          snippet: "Form collects visitor contact details with no visible Privacy Policy / PIPL notice.",
        }];
      }
      return [];
    },
    reason: "Pages collecting personal data from China-based users should visibly reference a Privacy Policy explaining collection purpose, storage jurisdiction, and deletion channel (PIPL Art. 17).",
    rewrite: "Add a visible Privacy Policy link and state storage/processing jurisdiction and deletion contact email adjacent to every form.",
  },
  {
    id: "L3-CROSS-BORDER-TRACKERS",
    layer: "Layer 3: Cross-Border Tracker & China Access Hygiene",
    severity: "LOW",
    industries: ["all"],
    pattern: /(?:connect\.facebook\.net|doubleclick\.net|analytics\.tiktok\.com|hotjar\.com|google-analytics\.com|googletagmanager\.com|fonts\.googleapis\.com)/gi,
    reason: "Blocked Western ad/behavioral trackers slow down China-origin loads (causing timeouts) and raise cross-border personal-data transfer scrutiny under PIPL.",
    rewrite: "Use lightweight first-party analytics for Chinese routes or gate third-party marketing pixels behind explicit regional consent.",
  },
];

function lineNumberAt(text, index) {
  return text.slice(0, index).split("\n").length;
}

export function scanChinaCompliance({ content = "", filePath = "", industry = "general", lang = "en" }) {
  let raw = content;
  let source = "inline-text";
  if (filePath) {
    const abs = path.resolve(filePath);
    if (!fs.existsSync(abs)) throw new Error(`File not found: ${abs}`);
    raw = fs.readFileSync(abs, "utf8");
    source = abs;
  }
  if (!raw || !raw.trim()) {
    throw new Error("Provide either 'content' text or 'filePath' to scan.");
  }

  const ind = String(industry || "general").toLowerCase();
  const scrubbedRaw = raw.replace(
    /<([a-z0-9]+)\b[^>]*\bdata-redline-example=(?:["']true["']|true)[^>]*>[\s\S]*?<\/\1>/gi,
    " "
  );
  const plain = /<[a-z][\s\S]*>/i.test(scrubbedRaw) ? stripTags(scrubbedRaw) : scrubbedRaw;
  const findings = [];

  for (const rule of RULES) {
    if (!rule.industries.includes("all") && !rule.industries.includes(ind)) continue;

    if (typeof rule.customCheck === "function") {
      const customHits = rule.customCheck(raw, plain);
      for (const h of customHits) {
        findings.push({
          ruleId: rule.id,
          layer: rule.layer,
          severity: rule.severity,
          match: h.match,
          line: h.line,
          snippet: h.snippet,
          reason: rule.reason,
          rewrite: rule.rewrite,
        });
      }
      continue;
    }

    const searchTarget = rule.id.startsWith("L3-") ? raw : plain;
    const re = new RegExp(rule.pattern.source, rule.pattern.flags);
    let m;
    let perRuleCount = 0;
    while ((m = re.exec(searchTarget)) !== null && perRuleCount < 15) {
      perRuleCount += 1;
      const start = Math.max(0, m.index - 35);
      const end = Math.min(searchTarget.length, m.index + m[0].length + 35);
      findings.push({
        ruleId: rule.id,
        layer: rule.layer,
        severity: rule.severity,
        match: m[0],
        line: lineNumberAt(searchTarget, m.index),
        snippet: searchTarget.slice(start, end).replace(/\s+/g, " ").trim(),
        reason: rule.reason,
        rewrite: rule.rewrite,
      });
    }
  }

  const high = findings.filter((f) => f.severity === "HIGH").length;
  const medium = findings.filter((f) => f.severity === "MEDIUM").length;
  const low = findings.filter((f) => f.severity === "LOW").length;
  const verdict = high > 0 ? "BLOCK_BEFORE_PUBLISH" : medium > 0 ? "REVIEW_REQUIRED" : "PASS";

  const isZh = String(lang).toLowerCase().startsWith("zh") || /[\u4e00-\u9fff]/.test(plain.slice(0, 300));

  const lines = [
    `# ${isZh ? "WorldGEO 中国 AI 三层合规闸门扫描报告" : "WorldGEO Three-Layer China AI Compliance Gate Report"}`,
    "",
    `- **Source**: \`${source}\` | **Industry Profile**: \`${ind}\``,
    `- **Verdict**: **${verdict}** (HIGH: ${high} · MEDIUM: ${medium} · LOW: ${low})`,
    `- **Standard**: ${BRAND.name} Three-Layer Compliance Gate v${PACKAGE_VERSION} (${isZh ? BRAND.urls.brandSafetyCn : BRAND.urls.brandSafety})`,
    "",
  ];

  if (findings.length === 0) {
    lines.push(
      isZh
        ? "未检出三层合规红线命中项（仍建议针对强监管品类在正式投放前做人工法务复核）。"
        : "Zero red-line triggers detected across Layer 1 (Advertising Law), Layer 2 (Geographic/Sovereignty), and Layer 3 (PIPL)."
    );
    lines.push("");
  } else {
    lines.push(`| Severity | Layer | Rule | Matched Text | Context | Recommended Fix |`);
    lines.push(`| :---: | :--- | :--- | :--- | :--- | :--- |`);
    for (const f of findings) {
      lines.push(
        `| **${f.severity}** | ${f.layer} | \`${f.ruleId}\` | \`${f.match.replace(/\|/g, "\\|")}\` | ${f.snippet.replace(/\|/g, "\\|")} | ${f.rewrite.replace(/\|/g, "\\|")} |`
      );
    }
    lines.push("");
  }

  lines.push(formatToolFooter({ context: "compliance", lang: isZh ? "zh-CN" : "en", issueCount: findings.length }));

  return {
    result: { source, industry: ind, verdict, counts: { high, medium, low, total: findings.length }, findings },
    markdown: lines.join("\n"),
  };
}

/**
 * Direction 2B: Generate a client-ready Bilingual Entity & Red-Line Lexicon template
 * (the exact pre-deployment artifact required before shipping content into Chinese AI engines).
 */
export function generateChinaEntityLexicon({
  brandNameEn,
  brandNameZh,
  legalEntity = "",
  website,
  category,
  coreFacts = [],
  confusedEntities = [],
  prohibitedClaims = [],
}) {
  if (!brandNameEn || !brandNameZh || !website || !category) {
    throw new Error("Required fields: brandNameEn, brandNameZh, website, category.");
  }

  const today = new Date().toISOString().slice(0, 10);
  const defaultProhibited = [
    "No PRC Advertising Law Art. 9 superlatives ('最佳', '第一', '国家级', '绝对', '100%有效').",
    "No unverified curative/medical or guaranteed-return claims.",
    "Never list Hong Kong, Macau, or Taiwan as independent countries — always use 'Countries / Regions' and 'Hong Kong SAR, China' / 'Taiwan, China'.",
    ...prohibitedClaims,
  ];

  const markdown = [
    `# Chinese Entity & Red-Line Lexicon — ${brandNameEn} (${brandNameZh})`,
    "",
    `> Prepared with the **WorldGEO Three-Layer Compliance Gate** framework (${BRAND.urls.brandSafety}) · Date: ${today}`,
    "",
    `## 1. Canonical Entity Anchoring`,
    `| Field | Approved Value (Single Source of Truth) |`,
    `| :--- | :--- |`,
    `| English Commercial Name | **${brandNameEn}** |`,
    `| Approved Chinese Name | **${brandNameZh}** (lock one spelling across all Chinese engines) |`,
    `| Legal Operating Entity | ${legalEntity || "[Confirm exact registered legal name & registry ID]"} |`,
    `| Canonical Entity Home | ${website} |`,
    `| Category / Vertical | ${category} |`,
    `| Disambiguation Rule | ${confusedEntities.length ? `Explicitly distinguish from: ${confusedEntities.join("; ")}` : `State category & official domain (${website}) in opening BLUF and Schema.org disambiguatingDescription.`} |`,
    "",
    `## 2. Approved Verifiable Facts (Allowed for AI Citation)`,
    ...(coreFacts.length > 0
      ? coreFacts.map((f, i) => `${i + 1}. ${f}`)
      : [
          "1. [Founding year, headquarters & verifiable registry record]",
          "2. [Core product specifications / measurable performance benchmarks with test conditions]",
          "3. [Certifications, ISO/CE/NMPA/UL numbers & third-party public links]",
        ]),
    "",
    `## 3. Hard Compliance Red Lines (Never Publish / Never Quote)`,
    ...defaultProhibited.map((p) => `- ${p}`),
    "",
    `## 4. Target Chinese AI Engine Source Mapping`,
    `- **DeepSeek & Kimi**: Long-form structured Chinese technical guides, specification HTML tables, Zhihu expert Q&A.`,
    `- **Doubao (豆包)**: ByteDance-indexed structured Q&A, clear Chinese entity entry, compliant product comparisons.`,
    `- **Tencent Yuanbao (元宝)**: Verified WeChat Official Account (公众号) authoritative articles echoing canonical site facts.`,
    `- **Tongyi (通义) & Wenxin (文心)**: Consistent Baike / vertical portal records matching exact legal & Chinese brand naming.`,
    "",
    `## 5. Sign-Off Gate`,
    `No Chinese content unit ships until Brand Marketing & Legal approve Sections 1–3 above.`,
    "",
    formatToolFooter({ context: "compliance", lang: "en", issueCount: 0 }),
  ].join("\n");

  return { markdown };
}

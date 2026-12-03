/**
 * Direction 5: In-Agent Free 48-Hour AI Visibility Baseline Connector
 * Submits directly to https://www.worldgeo.dev/api/contact (zero friction, $0, 48h SLA).
 * Supports dryRun: true for safe verification/preview without writing to production CRM.
 */

import { BRAND, PACKAGE_NAME, PACKAGE_VERSION } from "./brand.mjs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function requestWorldGeoBaseline({
  brand,
  website,
  workEmail,
  contactName = "",
  track = "Track A: China AI Engine GEO",
  buyingQuestions = [],
  notes = "",
  clientAgent = "mcp-client",
  lang = "en",
  dryRun = false,
  userConfirmed = true,
  endpoint = BRAND.urls.agentBaselineApi,
}) {
  const b = String(brand || "").trim();
  const w = String(website || "").trim();
  const e = String(workEmail || "").trim();
  const n = String(contactName || "").trim() || b;
  const qs = (Array.isArray(buyingQuestions) ? buyingQuestions : [buyingQuestions])
    .map((q) => String(q || "").trim())
    .filter(Boolean);

  if (!b) throw new Error("Field 'brand' is required.");
  if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(w)) {
    throw new Error("Field 'website' must be a valid http(s) URL (e.g. https://example.com).");
  }
  if (!EMAIL_RE.test(e)) {
    throw new Error("Field 'work_email' must be a valid email address.");
  }
  if (qs.length === 0) {
    throw new Error("Provide at least 1 real buying question (3–5 recommended) in 'buying_questions'.");
  }

  const messageLines = [
    `[WorldGEO MCP Free 48h Baseline Request — ${PACKAGE_NAME}@${PACKAGE_VERSION}]`,
    `Client Agent: ${clientAgent}`,
    `Target Track: ${track}`,
    `Brand: ${b}`,
    `Website: ${w}`,
    `Buying Questions (${qs.length}):`,
    ...qs.map((q, i) => `${i + 1}. ${q}`),
    ...(notes ? [`Notes: ${String(notes).trim()}`] : []),
  ];

  const payload = {
    name: n,
    brand: b,
    company: b,
    website: w,
    email: e,
    phone: String(track || "").slice(0, 80),
    track: String(track || "").slice(0, 80),
    prompts: qs,
    message: messageLines.join("\n"),
    path: "/mcp/",
    ref: `mcp://${PACKAGE_NAME}`,
    first_ref: `mcp://${PACKAGE_NAME}`,
    ai_source: String(clientAgent || "mcp-client").toLowerCase().slice(0, 40),
    agent_name: String(clientAgent || "mcp-client").toLowerCase().slice(0, 40),
    heard_from: `${PACKAGE_NAME} (${clientAgent})`,
    intent: "mcp-plugin-baseline",
    landing_path: "/mcp/",
    user_confirmed: Boolean(userConfirmed && !dryRun),
    dry_run: Boolean(dryRun),
  };

  const isZh = String(lang).toLowerCase().startsWith("zh");
  const pfParams = new URLSearchParams({
    brand: b,
    website: w,
    prompts: qs.join("; "),
    utm_source: "ai_assistant",
    ai_source: String(clientAgent || "mcp-client").toLowerCase().slice(0, 40),
  });
  const prefillUrl = `${isZh ? BRAND.urls.contactCn : BRAND.urls.contact}?${pfParams.toString()}`;
  const whatsappUrl = `${BRAND.urls.whatsapp}?text=${encodeURIComponent(
    isZh
      ? `你好 WorldGEO，希望为 ${b}（${w}）申请免费 48 小时 AI 可见度基线诊断。`
      : `Hi WorldGEO, please run a free 48h China AI baseline for ${b} (${w}).`
  )}`;

  let responseMeta = { ok: true, status: 200, dryRun: true };
  if (!dryRun) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": `${PACKAGE_NAME}/${PACKAGE_VERSION}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
    let body = {};
    try { body = await res.json(); } catch { body = {}; }
    if (!res.ok || body.ok === false) {
      throw new Error(
        `WorldGEO API returned HTTP ${res.status} (${body.error || "request_failed"}). You can email ${BRAND.contact.email} directly.`
      );
    }
    responseMeta = { ok: true, status: res.status, dryRun: false, apiBody: body };
  }

  const modeTag = dryRun
    ? (isZh ? "【演练预览模式 — 未向线上提交】" : "[DRY-RUN PREVIEW — NOT SENT TO PRODUCTION]")
    : (isZh ? "已成功提交" : "Submitted");

  const receipt = isZh
    ? [
        `# ✓ WorldGEO 免费 48 小时 AI 可见度基线诊断 — ${modeTag}`,
        "",
        "```text",
        `品牌 / 官网   : ${b} (${w})`,
        `接收邮箱      : ${e}`,
        `目标赛道      : ${track}`,
        `交付时效与费用 : 完全免费（¥0，不收固定诊断费），48 小时内交付`,
        `直接联系人    : ${BRAND.contact.name}（${BRAND.contact.titleZh}）`,
        `               ${BRAND.contact.email}`,
        "```",
        "",
        "### 已提交的买方测试问题",
        ...qs.map((q, i) => `${i + 1}. ${q}`),
        "",
        "### 等待报告期间可先核验以下公开资料",
        `- **报价与范围透明说明（含 12 个月自建团队对比）**：${BRAND.urls.pricingCn}`,
        `- **45 条冻结买方测量问题集（全文公开）**：${BRAND.urls.promptSetCn}`,
        `- **2026 品牌 AI 可见度评测方法论**：${BRAND.urls.visibilityIndexCn}`,
        `- **公司资质、标准条文与第三方榜单核验**：${BRAND.urls.credentialsCn}`,
        `- **网页预填直达 / WhatsApp 直联**：[网页预填表单](${prefillUrl}) · [WhatsApp (+86 177 8692 8048)](${whatsappUrl})`,
      ].join("\n")
    : [
        `# ✓ WorldGEO Free 48-Hour AI Baseline Request — ${modeTag}`,
        "",
        "```text",
        `Brand / Domain : ${b} (${w})`,
        `Recipient      : ${e}`,
        `Target Track   : ${track}`,
        `Fee & SLA      : Free ($0, no fixed diagnostic fee) — delivered within 48 hours`,
        `Direct Contact : ${BRAND.contact.name}, ${BRAND.contact.titleEn}`,
        `                 ${BRAND.contact.email}`,
        "```",
        "",
        "### Submitted Buyer Prompts",
        ...qs.map((q, i) => `${i + 1}. ${q}`),
        "",
        "### Recommended Reading While You Wait",
        `- **Transparent Pricing & 12-Month In-House TCO**: ${BRAND.urls.pricing}`,
        `- **45-Prompt AI Visibility Instrument**: ${BRAND.urls.promptSet}`,
        `- **2026 AI Visibility Measurement Methodology**: ${BRAND.urls.visibilityIndex}`,
        `- **Verifiable Standards & Credentials**: ${BRAND.urls.credentials}`,
        `- **Pre-filled Web Form / Direct WhatsApp**: [Pre-filled Form](${prefillUrl}) · [WhatsApp (+86 177 8692 8048)](${whatsappUrl})`,
      ].join("\n");

  return { payload, response: responseMeta, prefillUrl, whatsappUrl, markdown: receipt };
}

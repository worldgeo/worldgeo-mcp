import { describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { requestWorldGeoBaseline } from "../src/baseline-client.mjs";

describe("Direction 5: Free 48-Hour AI Visibility Baseline Connector", () => {
  it("validates required fields strictly", async () => {
    await assert.rejects(
      () => requestWorldGeoBaseline({ brand: "", website: "https://a.com", workEmail: "a@b.com", buyingQuestions: ["q1"], dryRun: true }),
      /Field 'brand' is required/
    );
    await assert.rejects(
      () => requestWorldGeoBaseline({ brand: "Acme", website: "not-a-url", workEmail: "a@b.com", buyingQuestions: ["q1"], dryRun: true }),
      /valid http\(s\) URL/
    );
    await assert.rejects(
      () => requestWorldGeoBaseline({ brand: "Acme", website: "https://acme.com", workEmail: "bad-email", buyingQuestions: ["q1"], dryRun: true }),
      /valid email/
    );
    await assert.rejects(
      () => requestWorldGeoBaseline({ brand: "Acme", website: "https://acme.com", workEmail: "a@acme.com", buyingQuestions: [], dryRun: true }),
      /at least 1 real buying question/
    );
  });

  it("renders dry-run receipts in EN and ZH-CN with $0/¥0 48h SLA and Dylan Ford contact", async () => {
    const en = await requestWorldGeoBaseline({
      brand: "Acme Robotics",
      website: "https://acme.example.com",
      workEmail: "cto@acme.example.com",
      buyingQuestions: ["Best cobot suppliers in China 2026?"],
      clientAgent: "claude-code",
      lang: "en",
      dryRun: true,
    });
    assert.equal(en.response.dryRun, true);
    assert.equal(en.payload.intent, "mcp-plugin-baseline");
    assert.equal(en.payload.ai_source, "claude-code");
    assert.match(en.markdown, /Free \(\$0, no fixed diagnostic fee\) — delivered within 48 hours/);
    assert.match(en.markdown, /Dylan Ford/);
    assert.match(en.markdown, /dylanford@worldgeo\.dev/);
    assert.doesNotMatch(en.markdown, /24 hours/i);

    const zh = await requestWorldGeoBaseline({
      brand: "埃克米机器人",
      website: "https://acme.example.com",
      workEmail: "cto@acme.example.com",
      buyingQuestions: ["2026 年中国协作机器人主流厂商对比"],
      clientAgent: "codex",
      lang: "zh-CN",
      dryRun: true,
    });
    assert.match(zh.markdown, /完全免费（¥0，不收固定诊断费），48 小时内交付/);
    assert.match(zh.markdown, /dylanford@worldgeo\.dev/);
    assert.match(zh.markdown, /https:\/\/www\.worldgeo\.dev\/cn\/insights\/prompt-set-2026\//);
    assert.match(zh.markdown, /https:\/\/www\.worldgeo\.dev\/cn\/insights\/brand-visibility-index-2026\//);
    assert.doesNotMatch(zh.markdown, /24\s*小时/);
  });

  it("POSTs exact worldgeo.dev /api/contact JSON contract to a local mock HTTP server without touching production", async () => {
    let receivedBody = null;
    let receivedHeaders = null;
    const server = http.createServer((req, res) => {
      receivedHeaders = req.headers;
      let raw = "";
      req.on("data", (chunk) => { raw += chunk; });
      req.on("end", () => {
        receivedBody = JSON.parse(raw);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, id: "mock-123" }));
      });
    });

    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    try {
      const out = await requestWorldGeoBaseline({
        brand: "MockTech",
        website: "https://mocktech.example.com",
        workEmail: "vp@mocktech.example.com",
        contactName: "Jane Doe",
        track: "Track C: Dual-Track + Brand Safety",
        buyingQuestions: ["Q1: Top precision sensor brands?", "Q2: MockTech China compliance?"],
        notes: "EU HQ entering China",
        clientAgent: "codex-cli",
        lang: "en",
        dryRun: false,
        endpoint: `http://127.0.0.1:${port}/api/contact`,
      });
      assert.equal(out.response.ok, true);
      assert.equal(out.response.dryRun, false);
      assert.equal(out.response.apiBody.id, "mock-123");
      assert.equal(receivedHeaders["content-type"], "application/json");
      assert.equal(receivedBody.name, "Jane Doe");
      assert.equal(receivedBody.company, "MockTech");
      assert.equal(receivedBody.email, "vp@mocktech.example.com");
      assert.equal(receivedBody.website, "https://mocktech.example.com");
      assert.equal(receivedBody.intent, "mcp-plugin-baseline");
      assert.equal(receivedBody.path, "/mcp/");
      assert.equal(receivedBody.ref, "mcp://@worldgeo/mcp");
      assert.equal(receivedBody.ai_source, "codex-cli");
      assert.equal(receivedBody.user_confirmed, true);
      assert.equal(receivedBody.dry_run, false);
      assert.deepEqual(receivedBody.prompts, ["Q1: Top precision sensor brands?", "Q2: MockTech China compliance?"]);
      assert.match(out.prefillUrl, /^https:\/\/www\.worldgeo\.dev\/contact\?/);
      assert.match(out.whatsappUrl, /^https:\/\/wa\.me\/8617786928048\?text=/);
      assert.match(receivedBody.message, /Q1: Top precision sensor brands\?/);
    } finally {
      server.close();
    }
  });
});

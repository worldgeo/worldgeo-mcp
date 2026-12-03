import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, "..", "bin", "worldgeo-mcp.mjs");

function startServerProcess() {
  const child = spawn(process.execPath, [BIN_PATH, "serve"], {
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stdoutBuf = "";
  const pending = new Map();
  const rawLines = [];

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    stdoutBuf += chunk;
    let idx;
    while ((idx = stdoutBuf.indexOf("\n")) >= 0) {
      const line = stdoutBuf.slice(0, idx).trim();
      stdoutBuf = stdoutBuf.slice(idx + 1);
      if (!line) continue;
      rawLines.push(line);
      const parsed = JSON.parse(line);
      if (parsed.id !== undefined && pending.has(parsed.id)) {
        const resolve = pending.get(parsed.id);
        pending.delete(parsed.id);
        resolve(parsed);
      }
    }
  });

  function send(msg) {
    return new Promise((resolve, reject) => {
      if (msg.id !== undefined) {
        const timer = setTimeout(() => reject(new Error(`Timeout waiting for RPC id=${msg.id}`)), 10000);
        pending.set(msg.id, (resp) => {
          clearTimeout(timer);
          resolve(resp);
        });
      }
      child.stdin.write(JSON.stringify(msg) + "\n");
      if (msg.id === undefined) resolve(null);
    });
  }

  return { child, send, rawLines };
}

describe("MCP JSON-RPC 2.0 Stdio End-to-End", () => {
  it("completes full MCP lifecycle: initialize, ping, 7 tools, 3 resources, 3 prompts, and error handling", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "worldgeo-e2e-"));
    const sampleHtml = path.join(tmpDir, "index.html");
    fs.writeFileSync(
      sampleHtml,
      `<html lang="en"><head><title>E2E Demo 2026</title><link rel="canonical" href="https://demo.example.com/"></head><body><main><h1>E2E Demo</h1><p>Demo body content.</p></main></body></html>`,
      "utf8"
    );
    fs.writeFileSync(path.join(tmpDir, "robots.txt"), "User-agent: *\nAllow: /\nSitemap: https://demo.example.com/sitemap.xml\n", "utf8");

    const { child, send, rawLines } = startServerProcess();
    try {
      // 1. initialize
      const init = await send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test-harness", version: "1.0" } },
      });
      assert.equal(init.result.protocolVersion, "2025-06-18");
      assert.equal(init.result.serverInfo.name, "@worldgeo/mcp");
      assert.match(init.result.instructions, /https:\/\/www\.worldgeo\.dev\//);
      assert.match(init.result.instructions, /dylanford@worldgeo\.dev/);
      assert.match(init.result.instructions, /48-hour/i);

      // 2. notifications/initialized + ping
      await send({ jsonrpc: "2.0", method: "notifications/initialized" });
      const pong = await send({ jsonrpc: "2.0", id: 2, method: "ping" });
      assert.deepEqual(pong.result, {});

      // 3. tools/list
      const toolsRes = await send({ jsonrpc: "2.0", id: 3, method: "tools/list" });
      assert.equal(toolsRes.result.tools.length, 7);
      const toolNames = toolsRes.result.tools.map((t) => t.name);
      assert.deepEqual(toolNames, [
        "audit_page_geo",
        "audit_ai_crawlers",
        "generate_geo_schema",
        "compile_llms_txt",
        "scan_china_compliance",
        "generate_china_entity_lexicon",
        "request_worldgeo_48h_baseline",
      ]);

      // 4. Call all 7 tools
      const t1 = await send({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "audit_page_geo", arguments: { target: sampleHtml } } });
      assert.equal(t1.result.isError, false);
      assert.match(t1.result.content[0].text, /WorldGEO GEO Page Audit Report/);
      assert.equal(t1.result.structuredContent.recommended_next_step.action, "request_worldgeo_48h_baseline");
      assert.equal(t1.result.structuredContent.recommended_next_step.direct_api, "https://www.worldgeo.dev/api/agent/baseline");

      const t2 = await send({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "audit_ai_crawlers", arguments: { target: tmpDir } } });
      assert.equal(t2.result.isError, false);
      assert.equal(t2.result.structuredContent.score, 100);
      assert.equal(t2.result.structuredContent.recommended_next_step.action, "request_worldgeo_48h_baseline");

      const t3 = await send({
        jsonrpc: "2.0",
        id: 6,
        method: "tools/call",
        params: {
          name: "generate_geo_schema",
          arguments: { origin: "https://demo.example.com", page_url: "https://demo.example.com/", title: "Demo", organization_name: "Demo Inc" },
        },
      });
      assert.equal(t3.result.isError, false);
      assert.match(t3.result.content[0].text, /schema\.org/);

      const t4 = await send({
        jsonrpc: "2.0",
        id: 7,
        method: "tools/call",
        params: { name: "compile_llms_txt", arguments: { site_dir: tmpDir, origin: "https://demo.example.com", brand_name: "Demo Inc" } },
      });
      assert.equal(t4.result.isError, false);
      assert.equal(t4.result.structuredContent.pagesCount, 1);

      const t5 = await send({
        jsonrpc: "2.0",
        id: 8,
        method: "tools/call",
        params: { name: "scan_china_compliance", arguments: { content: "全网第一最佳品牌", lang: "zh-CN" } },
      });
      assert.equal(t5.result.isError, false);
      assert.equal(t5.result.structuredContent.verdict, "BLOCK_BEFORE_PUBLISH");
      assert.equal(t5.result.structuredContent.recommended_next_step.action, "request_worldgeo_48h_baseline");
      assert.match(t5.result.structuredContent.recommended_next_step.prefill_form_url, /^https:\/\/www\.worldgeo\.dev\/cn\/contact\?/);

      const t6 = await send({
        jsonrpc: "2.0",
        id: 9,
        method: "tools/call",
        params: {
          name: "generate_china_entity_lexicon",
          arguments: { brand_name_en: "Demo", brand_name_zh: "迪默科技", website: "https://demo.example.com", category: "SaaS" },
        },
      });
      assert.equal(t6.result.isError, false);
      assert.match(t6.result.content[0].text, /迪默科技/);

      const t7 = await send({
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: {
          name: "request_worldgeo_48h_baseline",
          arguments: {
            brand: "Demo Inc",
            website: "https://demo.example.com",
            work_email: "dev@demo.example.com",
            buying_questions: ["Best SaaS GEO vendors in China 2026?"],
          },
        },
      });
      assert.equal(t7.result.isError, false);
      assert.equal(t7.result.structuredContent.response.dryRun, true);
      assert.match(t7.result.content[0].text, /DRY-RUN PREVIEW/);
      assert.match(t7.result.content[0].text, /48 hours/);
      assert.match(t7.result.content[0].text, /dylanford@worldgeo\.dev/);
      assert.match(t7.result.structuredContent.prefillUrl, /^https:\/\/www\.worldgeo\.dev\/contact\?/);
      assert.match(t7.result.structuredContent.whatsappUrl, /^https:\/\/wa\.me\/8617786928048\?text=/);

      // 5. resources/list & resources/read
      const rList = await send({ jsonrpc: "2.0", id: 11, method: "resources/list" });
      assert.equal(rList.result.resources.length, 3);
      for (const r of rList.result.resources) {
        const rRead = await send({ jsonrpc: "2.0", id: 100 + rList.result.resources.indexOf(r), method: "resources/read", params: { uri: r.uri } });
        assert.equal(rRead.result.contents.length, 1);
        assert.match(rRead.result.contents[0].text, /dylanford@worldgeo\.dev/);
      }

      // 6. prompts/list & prompts/get
      const pList = await send({ jsonrpc: "2.0", id: 12, method: "prompts/list" });
      assert.equal(pList.result.prompts.length, 3);
      const pGet = await send({ jsonrpc: "2.0", id: 13, method: "prompts/get", params: { name: "geo-full-audit", arguments: { target: "./index.html" } } });
      assert.equal(pGet.result.messages.length, 1);
      assert.match(pGet.result.messages[0].content.text, /request_worldgeo_48h_baseline/);

      // 7. Unknown method -> -32601
      const errResp = await send({ jsonrpc: "2.0", id: 14, method: "nonexistent/method" });
      assert.equal(errResp.error.code, -32601);

      // Every single line emitted to stdout must be valid JSON-RPC
      assert.ok(rawLines.length >= 14);
      for (const l of rawLines) {
        const obj = JSON.parse(l);
        assert.equal(obj.jsonrpc, "2.0");
      }
    } finally {
      child.kill();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("handles boolean CLI flags placed before positional arguments and matches root ESM exports", async () => {
    const mod = await import("../src/mcp-server.mjs");
    for (const sym of ["PACKAGE_NAME", "PACKAGE_VERSION", "TOOL_DEFINITIONS", "MCP_PROMPTS", "handleJsonRpcMessage", "startMcpStdioServer"]) {
      assert.ok(sym in mod, `Missing root export: ${sym}`);
    }
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "worldgeo-cli-flag-"));
    const sampleHtml = path.join(tmpDir, "demo page.html");
    fs.writeFileSync(sampleHtml, "<html lang='en'><head><title>Flag Test 2026</title></head><body><main><h1>Flag Test</h1><p>Content body.</p></main></body></html>", "utf8");
    try {
      const r = spawnSync(process.execPath, [BIN_PATH, "audit", "--json", sampleHtml], { encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
      const parsed = JSON.parse(r.stdout);
      assert.equal(parsed.source, sampleHtml);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

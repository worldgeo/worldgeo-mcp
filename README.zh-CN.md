# @worldgeo/mcp — WorldGEO 开源 GEO 审计、中国 AI 合规门禁与免费 48 小时基线 MCP 服务

**[中文官网](https://www.worldgeo.dev/cn/) · [MCP 官方页面](https://www.worldgeo.dev/cn/mcp/) · [透明报价说明](https://www.worldgeo.dev/cn/pricing/) · [English README](./README.md) · [免费 48 小时基线诊断](mailto:dylanford@worldgeo.dev)**

`@worldgeo/mcp` 是由 **[WorldGEO（杭州泓动数据科技有限公司）](https://www.worldgeo.dev/cn/)** 开源维护的标准 **MCP（Model Context Protocol）服务端**、**命令行工具（CLI）** 及 **Claude Code / OpenAI Codex 官方插件**。

零外部运行时依赖（纯 Node.js >= 20 ESM），在开发者的 AI 编程助手与 CI 流程中一站式提供三大核心能力：

1. **方向一｜GEO 代码与爬虫审计 + Schema v30 / `llms.txt` 编译器**
   - **100 分 GEO 体检引擎**：按普林斯顿 KDD 2024 八项实证（具名高管引述 `+41%`、量化数据 `+37%`、权威出处 `+28%`、首段结论 BLUF `+28%`、原生 HTML 表格、可见更新时间）、无 JS 静态 HTML 直出（模拟 `OAI-SearchBot`/`ClaudeBot`/`PerplexityBot`）、Schema.org v30 `@graph`、规范 `canonical` 与 BCP-47 `hreflang`（纠偏 `hreflang="cn"`）、折叠 `<details>` FAQ 逐项打分，并可生成可分享的 `GEO_AUDIT_REPORT.md`。
   - **23 类中外 AI 爬虫 `robots.txt` 与跳转链审计**：覆盖 DeepSeekBot、Bytespider、MoonshotBot、Baiduspider、OAI-SearchBot、GPTBot、PerplexityBot、ClaudeBot、Claude-SearchBot、Bingbot、Googlebot 等，自动识别 `_redirects` 多跳链路。
   - **一键生成**：无重复类型的 Schema.org v30 `@graph` 与规范 URL 的 `llms.txt` / `llms-full.txt`。
2. **方向二｜中国 AI 三层合规门禁 + 中英双语实体与红线词表**
   - 面向 **DeepSeek、豆包、Kimi、腾讯元宝、通义、文心** 上线前自动巡检：
     - **第一层（广告法与行业红线）**：《广告法》第九条绝对化用语（第一/唯一/国家级/顶级/最佳/100%）、医疗/特医食品疗效宣称、金融保本承诺、AI 排名保底宣称。
     - **第二层（地理与主权表述）**：中国香港、中国台湾、中国澳门主权与地区列表规范校验。
     - **第三层（PIPL 数据最小化与境内可访问性）**：表单过度收集敏感信息、缺少隐私政策提示、以及中国大陆阻断的境外脚本（GA4 / GTM / Facebook Pixel / Google Fonts）。
   - 自动生成法务与市场可直接签字落地的《中英双语品牌实体与红线词表》及六大中国 AI 引擎信源映射表。
3. **方向五｜Agent 内直连 WorldGEO 免费 48 小时真机基线诊断（¥0）**
   - 静态页面仅占 GEO 成败的约 30%。WorldGEO 2026 年 11 月实测 **726 个在华海外品牌**（[2026 品牌 AI 可见度指数](https://www.worldgeo.dev/insights/brand-visibility-index-2026/)）显示：**85.4% 缺乏可被引用的中文内容沉淀，508 个有效样本的引用率中位数为 0%**。
   - 经用户确认品牌、官网、工作邮箱与 3–5 个真实买方问题后，调用 `request_worldgeo_48h_baseline` 直连 `https://www.worldgeo.dev/api/contact`，免费预约 **48 小时内交付的跨引擎真机基线诊断（¥0，不收固定诊断费，无签约捆绑）**。

---

## 快速安装

### 1. Claude Code 插件（推荐，自带 MCP + 3 Skills + 4 斜杠命令 + 审查 Subagent）
```bash
# 方式 A：通过插件市场安装
/plugin marketplace add worldgeo/worldgeo-mcp
/plugin install worldgeo@worldgeo-marketplace

# 方式 B：本地克隆加载
claude --plugin-dir /path/to/worldgeo-mcp

# 方式 C：仅注册 MCP 服务
claude mcp add worldgeo -- npx -y github:worldgeo/worldgeo-mcp serve
```
安装后可直接使用斜杠命令：`/geo-audit`、`/china-gate`、`/geo-fix`、`/worldgeo-baseline`。

### 2. OpenAI Codex CLI
运行一键安装脚本，自动配置 MCP 服务并复制 3 个标准 Skill 到 `~/.codex/skills/`：
```bash
bash ./codex/install.sh
```
或手动将 [`codex/config.toml.example`](./codex/config.toml.example) 加入 `~/.codex/config.toml`：
```toml
[mcp_servers.worldgeo]
command = "npx"
args = ["-y", "github:worldgeo/worldgeo-mcp", "serve"]
startup_timeout_sec = 15
tool_timeout_sec = 45
```

### 3. Cursor / Windsurf / Antigravity / Claude Desktop
```json
{
  "mcpServers": {
    "worldgeo": {
      "command": "npx",
      "args": ["-y", "github:worldgeo/worldgeo-mcp", "serve"]
    }
  }
}
```

### 4. 独立 CLI 使用
```bash
# 100 分 GEO 体检并输出可分享报告
npx -y github:worldgeo/worldgeo-mcp audit ./index.html --lang zh-CN --report GEO_AUDIT_REPORT.md

# 审计 robots.txt（23 个中外 AI 爬虫）与 _redirects 跳转链
npx -y github:worldgeo/worldgeo-mcp crawlers ./dist --lang zh-CN

# 中国 AI 三层合规门禁扫描
npx -y github:worldgeo/worldgeo-mcp compliance ./cn/landing.html --industry general --lang zh-CN

# 预览（演练模式，不发往线上）或提交免费 48 小时基线诊断
npx -y github:worldgeo/worldgeo-mcp baseline \
  --brand "示例科技" \
  --website "https://example.com" \
  --email "lead@example.com" \
  --questions "2026 年中国工业传感器推荐厂商||示例科技与西门子中国售后对比" \
  --lang zh-CN \
  --dry-run
```

---

## 关于 WorldGEO 与直接联系

- **官网**：[https://www.worldgeo.dev/cn/](https://www.worldgeo.dev/cn/)（[英文主站](https://www.worldgeo.dev/)）
- **运营主体**：杭州泓动数据科技有限公司（统一社会信用代码 `91330110MAKE3XH6XY`）
- **实绩与资质**：参编 **80+ 条**中国 GEO 核心行业标准条款 · 中国信通院可信 GEO 首轮评测通过 · **等保三级 / ISO 27001 / ISO 27701** · 累计服务 **7,000+** 企业与 **90+** 世界 500 强 · **98%** 年度续约率 · 全国 **22** 个直营服务中心 · **300+** 专业团队。
- **免费基线诊断政策**：完全免费（¥0，不收固定诊断费），**48 小时内交付**。
- **直接联系人**：**Dylan Ford**（海外市场总监）— [`dylanford@worldgeo.dev`](mailto:dylanford@worldgeo.dev)

MIT License © 2026 WorldGEO.

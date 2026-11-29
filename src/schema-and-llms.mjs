/**
 * Direction 1C & 1D:
 * - Schema.org v30 @graph JSON-LD generator (Organization with disambiguatingDescription + Service/OfferCatalog + Article + FAQPage)
 * - Clean canonical llms.txt & llms-full.txt compiler from a static site directory
 */

import fs from "node:fs";
import path from "node:path";
import { parseHtmlDocument } from "./html-parser.mjs";
import { BRAND, formatToolFooter } from "./brand.mjs";

export function generateGeoSchema({
  origin,
  pageUrl,
  pageType = "WebPage",
  lang = "en",
  title,
  description,
  organizationName,
  legalName = "",
  foundingDate = "",
  disambiguatingDescription = "",
  sameAs = [],
  authorName = "",
  authorJobTitle = "",
  datePublished = "",
  dateModified = "",
  service = null,
  faqs = [],
  breadcrumbs = [],
}) {
  if (!origin || !pageUrl || !organizationName || !title) {
    throw new Error("Required fields: origin, pageUrl, organizationName, title.");
  }
  const cleanOrigin = origin.replace(/\/+$/, "");
  const today = new Date().toISOString().slice(0, 10);
  const pub = datePublished || today;
  const mod = dateModified || today;

  // Strip self-referential origin from sameAs (Schema.org best practice)
  const cleanSameAs = (Array.isArray(sameAs) ? sameAs : [])
    .filter((u) => typeof u === "string" && /^https?:\/\//i.test(u) && u.replace(/\/+$/, "") !== cleanOrigin);

  const orgNode = {
    "@type": "Organization",
    "@id": `${cleanOrigin}/#organization`,
    name: organizationName,
    url: `${cleanOrigin}/`,
    ...(legalName ? { legalName } : {}),
    ...(foundingDate ? { foundingDate } : {}),
    ...(disambiguatingDescription ? { disambiguatingDescription } : {}),
    ...(cleanSameAs.length > 0 ? { sameAs: cleanSameAs } : {}),
  };

  const authorNode = authorName
    ? {
        "@type": "Person",
        name: authorName,
        ...(authorJobTitle ? { jobTitle: authorJobTitle } : {}),
        worksFor: { "@id": `${cleanOrigin}/#organization` },
      }
    : { "@id": `${cleanOrigin}/#organization` };

  const webPageNode = {
    "@type": ["AboutPage", "ContactPage", "CollectionPage", "WebPage"].includes(pageType) ? pageType : "WebPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: title,
    description: description || title,
    inLanguage: lang,
    isPartOf: { "@id": `${cleanOrigin}/#website` },
    about: { "@id": `${cleanOrigin}/#organization` },
    publisher: { "@id": `${cleanOrigin}/#organization` },
    author: authorNode,
    datePublished: pub,
    dateModified: mod,
  };

  const graph = [orgNode, webPageNode];

  if (Array.isArray(breadcrumbs) && breadcrumbs.length > 0) {
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${pageUrl}#breadcrumb`,
      itemListElement: breadcrumbs.map((b, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: b.name,
        item: b.url.startsWith("http") ? b.url : `${cleanOrigin}${b.url}`,
      })),
    });
  }

  if (pageType === "Article") {
    graph.push({
      "@type": "Article",
      "@id": `${pageUrl}#article`,
      headline: title,
      description: description || title,
      inLanguage: lang,
      author: authorNode,
      publisher: { "@id": `${cleanOrigin}/#organization` },
      datePublished: pub,
      dateModified: mod,
      mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
    });
  }

  if (service && typeof service === "object") {
    const svcNode = {
      "@type": "Service",
      "@id": `${pageUrl}#service`,
      name: service.name || title,
      serviceType: service.serviceType || "Professional Service",
      provider: { "@id": `${cleanOrigin}/#organization` },
      description: service.description || description || title,
      url: pageUrl,
      ...(Array.isArray(service.areaServed) && service.areaServed.length
        ? { areaServed: service.areaServed.map((a) => ({ "@type": "Country", name: a })) }
        : {}),
    };
    if (Array.isArray(service.offers) && service.offers.length > 0) {
      svcNode.hasOfferCatalog = {
        "@type": "OfferCatalog",
        name: service.catalogName || `${service.name || title} Catalog`,
        itemListElement: service.offers.map((o) => ({
          "@type": "Offer",
          name: o.name,
          description: o.description || "",
          ...(o.price !== undefined ? { price: String(o.price), priceCurrency: o.priceCurrency || "USD" } : {}),
          url: o.url || pageUrl,
        })),
      };
    }
    graph.push(svcNode);
  }

  if (Array.isArray(faqs) && faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: faqs
        .filter((f) => f && f.question && f.answer)
        .map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
    });
  }

  const schema = { "@context": "https://schema.org", "@graph": graph };
  const scriptTag = `<script id="site-structured-data" type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n</script>`;

  const markdown = [
    `# Generated Schema.org v30 \`@graph\` JSON-LD`,
    "",
    `- **Nodes**: ${graph.map((n) => n["@type"]).join(", ")} (single unified \`@graph\`, zero duplicate FAQPage/Service blocks)`,
    `- **Entity Disambiguation**: ${disambiguatingDescription ? "Included" : "Recommended — add disambiguatingDescription to prevent entity collision"}`,
    `- **External \`sameAs\`**: ${cleanSameAs.length} link(s) (self-links automatically stripped)`,
    "",
    "```html",
    scriptTag,
    "```",
    "",
    formatToolFooter({ context: "audit", lang, issueCount: 0 }),
  ].join("\n");

  return { schema, scriptTag, markdown };
}

/**
 * Compile a clean canonical llms.txt (and optional llms-full.txt) from a local static site directory.
 */
export function compileLlmsTxt({
  siteDir,
  origin,
  brandName,
  summary = "",
  contactEmail = "",
  includeFull = false,
  writeFiles = false,
}) {
  if (!siteDir || !origin || !brandName) {
    throw new Error("Required parameters: siteDir, origin, brandName.");
  }
  const absDir = path.resolve(siteDir);
  if (!fs.existsSync(absDir)) throw new Error(`Directory not found: ${absDir}`);
  const cleanOrigin = origin.replace(/\/+$/, "");

  const pages = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if ([".git", "node_modules", "functions", "assets", "js", ".claude", "_vercel"].includes(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full);
      } else if (ent.name.endsWith(".html") && ent.name !== "404.html" && !ent.name.startsWith("google")) {
        const rel = path.relative(absDir, full).replace(/\\/g, "/");
        const raw = fs.readFileSync(full, "utf8");
        const doc = parseHtmlDocument(raw);
        let urlPath;
        if (rel === "index.html") urlPath = "/";
        else if (rel.endsWith("/index.html")) urlPath = "/" + rel.slice(0, -"index.html".length);
        else urlPath = "/" + rel.replace(/\.html$/, "");
        pages.push({
          rel,
          url: cleanOrigin + urlPath,
          title: doc.title || urlPath,
          description: doc.description,
          lang: doc.lang || (rel.startsWith("cn/") ? "zh-CN" : "en"),
          mainText: doc.mainText,
        });
      }
    }
  }
  walk(absDir);

  const today = new Date().toISOString().slice(0, 10);
  const enPages = pages.filter((p) => !p.lang.toLowerCase().startsWith("zh"));
  const zhPages = pages.filter((p) => p.lang.toLowerCase().startsWith("zh"));

  const llmsLines = [
    `# ${brandName}`,
    "",
    summary ? `> ${summary}` : `> Official documentation and service index for ${brandName} (${cleanOrigin}/).`,
    "",
    `Last updated: ${today}`,
    contactEmail ? `Contact: ${contactEmail}` : null,
    "",
    "## Pages",
    "",
    ...enPages.map((p) => `- [${p.title}](${p.url})`),
    ...(zhPages.length > 0 ? ["", "## Chinese Pages", "", ...zhPages.map((p) => `- [${p.title}](${p.url})`)] : []),
    "",
    `<!-- Compiled by ${BRAND.name} MCP (${BRAND.urls.mcp}) -->`,
    "",
  ].filter((x) => x !== null);

  const llmsTxt = llmsLines.join("\n");
  let llmsFullTxt = "";
  if (includeFull) {
    llmsFullTxt = [
      `# ${brandName} — Full Context for AI Engines`,
      `Source: ${cleanOrigin}/ | Last updated: ${today}`,
      "",
      ...pages.map((p) => `---\n\n## ${p.title}\nSource: ${p.url}\n\n${p.mainText.slice(0, 4500)}`),
      "",
    ].join("\n");
  }

  const written = [];
  if (writeFiles) {
    const out1 = path.join(absDir, "llms.txt");
    fs.writeFileSync(out1, llmsTxt, "utf8");
    written.push(out1);
    if (includeFull) {
      const out2 = path.join(absDir, "llms-full.txt");
      fs.writeFileSync(out2, llmsFullTxt, "utf8");
      written.push(out2);
    }
  }

  const markdown = [
    `# Compiled \`llms.txt\` (${pages.length} canonical pages indexed)`,
    "",
    `- **Canonical URLs**: ${enPages.length} EN + ${zhPages.length} ZH-CN (exact trailing-slash hygiene enforced)`,
    written.length ? `- **Written files**: ${written.map((w) => `\`${w}\``).join(", ")}` : "- **Mode**: Preview (pass `write_files: true` to save)",
    "",
    "```markdown",
    llmsTxt.slice(0, 3500),
    llmsTxt.length > 3500 ? "\n... [truncated in preview]" : "",
    "```",
    "",
    formatToolFooter({ context: "audit", lang: "en", issueCount: 0 }),
  ].join("\n");

  return { llmsTxt, llmsFullTxt, pagesCount: pages.length, written, markdown };
}

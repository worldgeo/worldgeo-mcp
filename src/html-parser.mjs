/**
 * Zero-dependency HTML & Markdown structural parser designed for GEO & Compliance auditing.
 * Preserves SSR reality (does NOT execute client-side JS, matching GPTBot/OAI-SearchBot/ClaudeBot/PerplexityBot).
 */

const ENTITY_MAP = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  middot: "·",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  bull: "•",
  copy: "©",
};

export function decodeHtmlEntities(str) {
  if (!str) return "";
  return String(str)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return _; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)); } catch { return _; }
    })
    .replace(/&([a-z]+);/gi, (m, name) => ENTITY_MAP[name.toLowerCase()] ?? m);
}

export function parseAttributes(attrStr) {
  const attrs = {};
  if (!attrStr) return attrs;
  const re = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(attrStr)) !== null) {
    const key = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? "";
    attrs[key] = decodeHtmlEntities(val);
  }
  return attrs;
}

export function stripTags(html) {
  return decodeHtmlEntities(
    String(html || "")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parse an HTML document into structured signals relevant to GEO auditing.
 */
export function parseHtmlDocument(rawHtml, pageUrl = "") {
  const html = String(rawHtml || "");
  const isHtml = /<!doctype\s+html|<html\b|<head\b|<body\b|<h1\b|<p\b/i.test(html);

  if (!isHtml) {
    return parseMarkdownDocument(html, pageUrl);
  }

  const htmlTagMatch = html.match(/<html\b([^>]*)>/i);
  const htmlAttrs = htmlTagMatch ? parseAttributes(htmlTagMatch[1]) : {};
  const lang = htmlAttrs.lang || "";

  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1]).replace(/\s+/g, " ").trim() : "";

  // Meta tags
  const metas = [];
  for (const m of html.matchAll(/<meta\b([^>]*)>/gi)) {
    metas.push(parseAttributes(m[1]));
  }
  const getMeta = (key, by = "name") => {
    const hit = metas.find((a) => (a[by] || "").toLowerCase() === key.toLowerCase());
    return hit ? hit.content || "" : "";
  };

  const description = getMeta("description", "name");
  const robotsMeta = getMeta("robots", "name");
  const ogTitle = getMeta("og:title", "property");
  const ogDescription = getMeta("og:description", "property");
  const ogImage = getMeta("og:image", "property");
  const ogUrl = getMeta("og:url", "property");

  // Link tags
  let canonical = "";
  const hreflangs = [];
  const assetVersioned = [];
  for (const m of html.matchAll(/<link\b([^>]*)>/gi)) {
    const a = parseAttributes(m[1]);
    const rel = (a.rel || "").toLowerCase().split(/\s+/);
    if (rel.includes("canonical") && a.href) canonical = a.href;
    if (rel.includes("alternate") && a.hreflang) {
      hreflangs.push({ hreflang: a.hreflang, href: a.href || "" });
    }
    if (a.href && a.href.includes("?v=")) {
      assetVersioned.push(a.href);
    }
  }

  // Scripts (JSON-LD vs inline vs external)
  const jsonLdBlocks = [];
  const inlineScripts = [];
  const externalScripts = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const a = parseAttributes(m[1]);
    const type = (a.type || "").toLowerCase();
    const body = (m[2] || "").trim();
    if (type === "application/ld+json") {
      try {
        jsonLdBlocks.push({ valid: true, data: JSON.parse(body), rawLength: body.length });
      } catch (err) {
        jsonLdBlocks.push({ valid: false, error: err.message, rawLength: body.length });
      }
    } else if (a.src) {
      externalScripts.push(a.src);
    } else if (body) {
      inlineScripts.push(body);
    }
  }

  // Extract body for content analysis
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : html;
  const contentWithoutChrome = bodyHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, " ");

  const visibleText = stripTags(bodyHtml);
  const mainText = stripTags(contentWithoutChrome);

  // Headings
  const extractTags = (tag) =>
    [...bodyHtml.matchAll(new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, "gi"))].map((m) => ({
      attrs: parseAttributes(m[1]),
      text: stripTags(m[2]),
    }));

  const h1s = extractTags("h1");
  const h2s = extractTags("h2");
  const h3s = extractTags("h3");
  const tables = [...bodyHtml.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)].length;
  const blockquotes = [...bodyHtml.matchAll(/<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/gi)].map((m) => stripTags(m[0]));
  const lists = [...bodyHtml.matchAll(/<(?:ul|ol)\b[^>]*>/gi)].length;
  const forms = [...bodyHtml.matchAll(/<form\b[^>]*>/gi)].length;

  // <details> open vs collapsed check (critical for Copilot/Bing)
  let detailsTotal = 0;
  let detailsCollapsed = 0;
  for (const m of bodyHtml.matchAll(/<details\b([^>]*)>/gi)) {
    detailsTotal += 1;
    const a = parseAttributes(m[1]);
    if (!("open" in a)) detailsCollapsed += 1;
  }

  // First substantial paragraph(s) for BLUF check
  const paragraphs = [...contentWithoutChrome.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi)]
    .map((m) => ({ attrs: parseAttributes(m[1]), text: stripTags(m[2]) }))
    .filter((p) => p.text.length >= 40);

  // Images alt check (WCAG: decorative alt="" is valid; flag only when alt attribute is omitted)
  const images = [...bodyHtml.matchAll(/<img\b([^>]*)>/gi)].map((m) => parseAttributes(m[1]));
  const imagesMissingAlt = images.filter((img) => {
    const ariaHidden = img["aria-hidden"] === "true";
    return !ariaHidden && !("alt" in img);
  });

  // Links analysis
  let pageHost = "";
  try {
    if (pageUrl) pageHost = new URL(pageUrl).hostname.toLowerCase();
  } catch { /* ignore */ }
  if (!pageHost && canonical) {
    try { pageHost = new URL(canonical).hostname.toLowerCase(); } catch { /* ignore */ }
  }

  const links = [];
  for (const m of bodyHtml.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const a = parseAttributes(m[1]);
    const href = (a.href || "").trim();
    if (!href) continue;
    links.push({ href, text: stripTags(m[2]) });
  }

  const externalLinks = [];
  const internalLinks = [];
  const insecureHttpLinks = [];
  const corruptedHrefLinks = [];

  for (const l of links) {
    if (/[\u4e00-\u9fff，。]/.test(l.href) && /^https?:\/\//i.test(l.href)) {
      corruptedHrefLinks.push(l.href);
    }
    if (/^http:\/\//i.test(l.href)) {
      insecureHttpLinks.push(l.href);
    }
    if (/^https?:\/\//i.test(l.href)) {
      let host = "";
      try { host = new URL(l.href).hostname.toLowerCase(); } catch { /* ignore */ }
      if (pageHost && host === pageHost) {
        internalLinks.push(l.href);
      } else {
        externalLinks.push({ href: l.href, host, text: l.text });
      }
    } else if (l.href.startsWith("/") && !l.href.startsWith("//")) {
      internalLinks.push(l.href);
    }
  }

  // Word/char counts
  const cjkChars = (mainText.match(/[\u4e00-\u9fff]/g) || []).length;
  const enWords = (mainText.match(/[A-Za-z]{2,}/g) || []).length;

  // Duplicate inline scripts & duplicate bylines check
  const inlineScriptCounts = new Map();
  for (const sc of inlineScripts) {
    const key = sc.slice(0, 120);
    inlineScriptCounts.set(key, (inlineScriptCounts.get(key) || 0) + 1);
  }
  const duplicateInlineScripts = [...inlineScriptCounts.entries()].filter(([, c]) => c > 1);

  const bylineMatches = [...bodyHtml.matchAll(/class=["'](?:[^"']*\s)?article-byline(?:\s[^"']*)?["']/gi)].length;
  const spaShellOnlySignals =
    /<div\s+id="(?:root|app|__next)"\s*>\s*<\/div>/i.test(bodyHtml) && mainText.length < 300;

  return {
    format: "html",
    rawBytes: Buffer.byteLength(html, "utf8"),
    lang,
    title,
    description,
    robotsMeta,
    canonical,
    hreflangs,
    og: { title: ogTitle, description: ogDescription, image: ogImage, url: ogUrl },
    jsonLdBlocks,
    externalScripts,
    inlineScriptsCount: inlineScripts.length,
    duplicateInlineScripts,
    bylineCount: bylineMatches,
    h1s,
    h2s,
    h3s,
    tables,
    blockquotes,
    lists,
    forms,
    detailsTotal,
    detailsCollapsed,
    paragraphs,
    imagesCount: images.length,
    imagesMissingAltCount: imagesMissingAlt.length,
    externalLinks,
    internalLinks,
    insecureHttpLinks,
    corruptedHrefLinks,
    visibleText,
    mainText,
    cjkChars,
    enWords,
    spaShellOnlySignals,
  };
}

function parseMarkdownDocument(md, pageUrl = "") {
  const text = String(md || "");
  const h1s = [...text.matchAll(/^#\s+(.+)$/gm)].map((m) => ({ attrs: {}, text: m[1].trim() }));
  const h2s = [...text.matchAll(/^##\s+(.+)$/gm)].map((m) => ({ attrs: {}, text: m[1].trim() }));
  const h3s = [...text.matchAll(/^###\s+(.+)$/gm)].map((m) => ({ attrs: {}, text: m[1].trim() }));
  const tables = (text.match(/^\|.+\|\s*\n\|[\s:-]+\|/gm) || []).length;
  const blockquotes = [...text.matchAll(/^>\s+(.+)$/gm)].map((m) => m[1].trim());
  const externalLinks = [...text.matchAll(/https?:\/\/[^\s)>"']+/g)].map((m) => {
    let host = "";
    try { host = new URL(m[0]).hostname.toLowerCase(); } catch { /* ignore */ }
    return { href: m[0], host, text: "" };
  });
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/[#>*`|_-]/g, " ").replace(/\s+/g, " ").trim())
    .filter((p) => p.length >= 40)
    .map((t) => ({ attrs: {}, text: t }));
  const cjkChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const enWords = (text.match(/[A-Za-z]{2,}/g) || []).length;

  return {
    format: "markdown",
    rawBytes: Buffer.byteLength(text, "utf8"),
    lang: cjkChars > enWords ? "zh-CN" : "en",
    title: h1s[0]?.text || "",
    description: paragraphs[0]?.text.slice(0, 160) || "",
    robotsMeta: "",
    canonical: pageUrl,
    hreflangs: [],
    og: { title: "", description: "", image: "", url: "" },
    jsonLdBlocks: [],
    externalScripts: [],
    inlineScriptsCount: 0,
    duplicateInlineScripts: [],
    bylineCount: 0,
    h1s,
    h2s,
    h3s,
    tables,
    blockquotes,
    lists: (text.match(/^\s*[-*+]\s+/gm) || []).length > 0 ? 1 : 0,
    forms: 0,
    detailsTotal: 0,
    detailsCollapsed: 0,
    paragraphs,
    imagesCount: 0,
    imagesMissingAltCount: 0,
    externalLinks,
    internalLinks: [],
    insecureHttpLinks: externalLinks.filter((l) => l.href.startsWith("http://")).map((l) => l.href),
    corruptedHrefLinks: [],
    visibleText: text,
    mainText: text,
    cjkChars,
    enWords,
    spaShellOnlySignals: false,
  };
}

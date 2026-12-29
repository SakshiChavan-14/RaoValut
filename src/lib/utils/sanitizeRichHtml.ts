const ALLOWED_TAGS = new Set([
  "h1",
  "h2",
  "h3",
  "p",
  "br",
  "div",
  "span",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "ul",
  "ol",
  "li",
  "blockquote",
  "hr",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]);

const SKIP_CONTENT_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
]);

const TEXT_ALIGN_TAGS = new Set([
  "h1",
  "h2",
  "h3",
  "p",
  "div",
  "blockquote",
  "li",
  "td",
  "th",
]);

const COLOR_STYLE_TAGS = new Set([
  "span",
  "p",
  "div",
  "h1",
  "h2",
  "h3",
  "li",
  "blockquote",
  "td",
  "th",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
]);

const SAFE_ALIGN_RE = /^(left|center|right|justify)$/i;
const SAFE_COLOR_RE =
  /^(#[0-9a-f]{3}|#[0-9a-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)|transparent)$/i;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildSafeStyleString(el: Element, effectiveTag: string): string | null {
  const declarations = new Map<string, string>();
  const rawStyle = el.getAttribute("style");

  if (rawStyle) {
    for (const entry of rawStyle.split(";")) {
      const colonIdx = entry.indexOf(":");
      if (colonIdx === -1) continue;
      const prop = entry.slice(0, colonIdx).trim().toLowerCase();
      const val = entry.slice(colonIdx + 1).trim();
      if (!val) continue;

      if (
        prop === "text-align" &&
        TEXT_ALIGN_TAGS.has(effectiveTag) &&
        SAFE_ALIGN_RE.test(val)
      ) {
        declarations.set("text-align", val.toLowerCase());
      } else if (
        (prop === "color" || prop === "background-color") &&
        COLOR_STYLE_TAGS.has(effectiveTag) &&
        SAFE_COLOR_RE.test(val)
      ) {
        declarations.set(prop, val);
      }
    }
  }

  // Normalize legacy align="..." attribute from execCommand("justify*")
  const alignAttr = el.getAttribute("align")?.trim();
  if (
    alignAttr &&
    TEXT_ALIGN_TAGS.has(effectiveTag) &&
    SAFE_ALIGN_RE.test(alignAttr) &&
    !declarations.has("text-align")
  ) {
    declarations.set("text-align", alignAttr.toLowerCase());
  }

  // Normalize legacy <font color="..."> mapped to <span>
  if (el.tagName.toLowerCase() === "font") {
    const fontColor = el.getAttribute("color")?.trim();
    if (fontColor && SAFE_COLOR_RE.test(fontColor) && !declarations.has("color")) {
      declarations.set("color", fontColor);
    }
  }

  if (declarations.size === 0) return null;
  return Array.from(declarations.entries())
    .map(([k, v]) => `${k}: ${v}`)
    .join("; ");
}

/**
 * Converts legacy plain-text proforma notes into safe HTML paragraphs if needed.
 */
export function ensureProformaHtml(content: string, mimeType?: string): string {
  const trimmed = content.trim();
  if (!trimmed) return "";

  const looksLikeHtml =
    mimeType === "text/html" ||
    /<(h1|h2|h3|p|div|span|br|strong|b|em|i|u|s|strike|ul|ol|li|blockquote|hr|table)\b/i.test(
      trimmed
    );

  if (looksLikeHtml) {
    return sanitizeRichHtml(trimmed);
  }

  return trimmed
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `<p>${escapeHtml(line)}</p>` : "<p><br></p>"))
    .join("");
}

function stripDangerousBlocks(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed\b[^>]*>/gi, "");
}

/**
 * Sanitizes rich-text HTML to a strict Word-like tag and style allowlist, stripping
 * scripts, styles, inline event handlers, and unsafe attributes or CSS rules.
 */
export function sanitizeRichHtml(dirtyHtml: string): string {
  if (!dirtyHtml.trim()) return "";

  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return stripDangerousBlocks(dirtyHtml).replace(/<[^>]*>/g, "").trim();
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(dirtyHtml, "text/html");

  function cleanNode(node: Node): Node | null {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent ?? "");
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as Element;
    const rawTag = el.tagName.toLowerCase();

    if (SKIP_CONTENT_TAGS.has(rawTag)) {
      return null;
    }

    if (rawTag === "hr" || rawTag === "br") {
      return document.createElement(rawTag);
    }

    const effectiveTag = rawTag === "font" ? "span" : rawTag;

    const fragment = document.createDocumentFragment();
    for (const child of Array.from(el.childNodes)) {
      const cleanedChild = cleanNode(child);
      if (cleanedChild) {
        fragment.appendChild(cleanedChild);
      }
    }

    if (!ALLOWED_TAGS.has(effectiveTag)) {
      return fragment;
    }

    const safeEl = document.createElement(effectiveTag);
    if (effectiveTag === "td" || effectiveTag === "th") {
      const colspan = el.getAttribute("colspan");
      const rowspan = el.getAttribute("rowspan");
      if (colspan && /^\d+$/.test(colspan)) {
        safeEl.setAttribute("colspan", colspan);
      }
      if (rowspan && /^\d+$/.test(rowspan)) {
        safeEl.setAttribute("rowspan", rowspan);
      }
    }

    const safeStyle = buildSafeStyleString(el, effectiveTag);
    if (safeStyle) {
      safeEl.setAttribute("style", safeStyle);
    }

    safeEl.appendChild(fragment);
    return safeEl;
  }

  const container = document.createElement("div");
  for (const child of Array.from(doc.body.childNodes)) {
    const cleaned = cleanNode(child);
    if (cleaned) {
      container.appendChild(cleaned);
    }
  }

  return container.innerHTML;
}

/**
 * Extracts readable plain text from sanitized rich HTML for empty-content checks.
 */
export function extractPlainTextFromHtml(html: string): string {
  if (!html) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\u00a0/g, " ").trim();
}

/**
 * Extracts structured multi-line plain text (preserving headings, paragraphs,
 * quotes, dividers, list items, and table columns) for Clipboard Copy and .txt exports.
 */
export function extractFormattedPlainText(html: string): string {
  if (!html) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return stripDangerousBlocks(html)
      .replace(/<hr\s*\/?>/gi, "\n---\n")
      .replace(/<\/(h1|h2|h3|p|div|li|blockquote|tr)>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(td|th)>/gi, "\t")
      .replace(/<[^>]*>/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  const doc = new DOMParser().parseFromString(html, "text/html");
  const lines: string[] = [];

  function collectInline(node: Node): string {
    if (node.nodeType === 3) {
      return (node.textContent ?? "").replace(/\u00a0/g, " ");
    }
    if (node.nodeType !== 1) return "";
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (tag === "br") return "\n";
    return Array.from(el.childNodes).map(collectInline).join("");
  }

  function walkBlock(node: Node) {
    if (node.nodeType === 3) {
      const text = (node.textContent ?? "").replace(/\u00a0/g, " ").trim();
      if (text) lines.push(text);
      return;
    }
    if (node.nodeType !== 1) return;

    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (tag === "hr") {
      lines.push("---");
      return;
    }

    if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "p") {
      const text = collectInline(el).trim();
      if (text) lines.push(text);
      return;
    }

    if (tag === "blockquote") {
      const text = collectInline(el).trim();
      if (text) {
        lines.push(
          text
            .split("\n")
            .map((l) => `> ${l}`)
            .join("\n")
        );
      }
      return;
    }

    if (tag === "ul" || tag === "ol") {
      let idx = 1;
      for (const child of Array.from(el.children)) {
        if (child.tagName.toLowerCase() === "li") {
          const prefix = tag === "ol" ? `${idx}. ` : "• ";
          const text = collectInline(child).trim();
          if (text) lines.push(`${prefix}${text}`);
          idx += 1;
        }
      }
      return;
    }

    if (tag === "table") {
      for (const row of Array.from(el.querySelectorAll("tr"))) {
        const cells = Array.from(row.children)
          .filter((c) => {
            const ct = c.tagName.toLowerCase();
            return ct === "th" || ct === "td";
          })
          .map((c) => collectInline(c).trim());
        if (cells.some(Boolean)) {
          lines.push(cells.join("\t"));
        }
      }
      return;
    }

    if (tag === "div") {
      const hasBlockChild = Array.from(el.children).some((c) =>
        /^(h1|h2|h3|p|div|ul|ol|blockquote|hr|table)$/.test(
          c.tagName.toLowerCase()
        )
      );
      if (hasBlockChild) {
        for (const child of Array.from(el.childNodes)) {
          walkBlock(child);
        }
      } else {
        const text = collectInline(el).trim();
        if (text) lines.push(text);
      }
      return;
    }

    for (const child of Array.from(el.childNodes)) {
      walkBlock(child);
    }
  }

  for (const child of Array.from(doc.body.childNodes)) {
    walkBlock(child);
  }

  return lines.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
}

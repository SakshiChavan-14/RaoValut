import mammoth from "mammoth";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from "docx";
import {
  extractFormattedPlainText,
  sanitizeRichHtml,
} from "@/lib/utils/sanitizeRichHtml";

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function isDocxRecord(record: {
  mimeType: string;
  title: string;
}): boolean {
  const mime = record.mimeType.toLowerCase();
  if (mime === "text/html" || mime === "text/plain") {
    return false;
  }
  return mime === DOCX_MIME || record.title.toLowerCase().endsWith(".docx");
}

export function isEditableRecord(record: {
  kind: string;
  mimeType: string;
  title: string;
}): boolean {
  const mime = record.mimeType.toLowerCase();
  return (
    record.kind === "proforma" ||
    isDocxRecord(record) ||
    mime === "text/html" ||
    mime === "text/plain"
  );
}

/**
 * Converts a decrypted .docx ArrayBuffer into sanitized HTML locally in the browser.
 */
export async function convertDocxBufferToHtml(
  arrayBuffer: ArrayBuffer
): Promise<string> {
  const result = await mammoth.convertToHtml({ arrayBuffer });
  return sanitizeRichHtml(result.value);
}

interface TextStyleFlags {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  colorHex?: string;
  highlightHex?: string;
}

function cssColorToHex6(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const val = raw.trim().toLowerCase();
  if (val === "transparent") return undefined;

  const hex6 = val.match(/^#([0-9a-f]{6})$/i);
  if (hex6) return hex6[1].toUpperCase();

  const hex3 = val.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const [r, g, b] = hex3[1].split("");
    return `${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  const rgbMatch = val.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)$/i
  );
  if (rgbMatch) {
    if (rgbMatch[4] !== undefined && Number(rgbMatch[4]) === 0) {
      return undefined;
    }
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n)))
        .toString(16)
        .padStart(2, "0")
        .toUpperCase();
    return `${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }

  return undefined;
}

function parseStyleMap(el: Element): Map<string, string> {
  const map = new Map<string, string>();
  const raw = el.getAttribute("style");
  if (!raw) return map;
  for (const part of raw.split(";")) {
    const idx = part.indexOf(":");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim().toLowerCase();
    const v = part.slice(idx + 1).trim();
    if (k && v) map.set(k, v);
  }
  return map;
}

function resolveDocxAlignment(
  el: Element
): (typeof AlignmentType)[keyof typeof AlignmentType] | undefined {
  const align = parseStyleMap(el).get("text-align")?.toLowerCase();
  if (align === "center") return AlignmentType.CENTER;
  if (align === "right") return AlignmentType.RIGHT;
  if (align === "justify") return AlignmentType.JUSTIFIED;
  if (align === "left") return AlignmentType.LEFT;
  return undefined;
}

function collectTextRuns(node: Node, style: TextStyleFlags = {}): TextRun[] {
  if (node.nodeType === 3) {
    const text = (node.textContent ?? "").replace(/\u00a0/g, " ");
    if (!text) return [];
    return [
      new TextRun({
        text,
        bold: style.bold,
        italics: style.italics,
        underline: style.underline ? { type: UnderlineType.SINGLE } : undefined,
        strike: style.strike,
        color: style.colorHex,
        shading: style.highlightHex
          ? {
              type: ShadingType.CLEAR,
              color: "auto",
              fill: style.highlightHex,
            }
          : undefined,
      }),
    ];
  }

  if (node.nodeType !== 1) return [];
  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (tag === "br") {
    return [new TextRun({ break: 1 })];
  }

  const styles = parseStyleMap(el);
  const colorHex = cssColorToHex6(styles.get("color")) ?? style.colorHex;
  const highlightHex =
    cssColorToHex6(styles.get("background-color")) ?? style.highlightHex;

  const nextStyle: TextStyleFlags = {
    bold: style.bold || tag === "strong" || tag === "b",
    italics: style.italics || tag === "em" || tag === "i",
    underline: style.underline || tag === "u",
    strike: style.strike || tag === "s" || tag === "strike",
    colorHex,
    highlightHex,
  };

  const runs: TextRun[] = [];
  for (const child of Array.from(el.childNodes)) {
    runs.push(...collectTextRuns(child, nextStyle));
  }
  return runs;
}

/**
 * Builds a client-side .docx Blob from sanitized Word-editor HTML.
 */
export async function buildDocxBlobFromHtml(
  html: string,
  title: string
): Promise<Blob> {
  const safeHtml = sanitizeRichHtml(html);
  const docParsed = new DOMParser().parseFromString(safeHtml, "text/html");
  const children: Array<Paragraph | Table> = [];

  if (title.trim()) {
    children.push(
      new Paragraph({
        text: title.trim(),
        heading: HeadingLevel.TITLE,
        spacing: { after: 200 },
      })
    );
  }

  function appendBlock(node: Node) {
    if (node.nodeType === 3) {
      const text = (node.textContent ?? "").trim();
      if (text) {
        children.push(new Paragraph({ children: [new TextRun(text)] }));
      }
      return;
    }

    if (node.nodeType !== 1) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    const alignment = resolveDocxAlignment(el);

    if (tag === "hr") {
      children.push(
        new Paragraph({
          children: [new TextRun("")],
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: "D2D8E3", space: 4 },
          },
          spacing: { before: 120, after: 120 },
        })
      );
      return;
    }

    if (tag === "h1") {
      children.push(
        new Paragraph({
          children: collectTextRuns(el, { bold: true }),
          heading: HeadingLevel.HEADING_1,
          alignment,
          spacing: { before: 200, after: 120 },
        })
      );
      return;
    }

    if (tag === "h2") {
      children.push(
        new Paragraph({
          children: collectTextRuns(el, { bold: true }),
          heading: HeadingLevel.HEADING_2,
          alignment,
          spacing: { before: 160, after: 100 },
        })
      );
      return;
    }

    if (tag === "h3") {
      children.push(
        new Paragraph({
          children: collectTextRuns(el, { bold: true }),
          heading: HeadingLevel.HEADING_3,
          alignment,
          spacing: { before: 140, after: 80 },
        })
      );
      return;
    }

    if (tag === "blockquote") {
      const runs = collectTextRuns(el, { italics: true, colorHex: "4A5568" });
      children.push(
        new Paragraph({
          children: runs.length > 0 ? runs : [new TextRun("")],
          alignment,
          indent: { left: 480 },
          border: {
            left: { style: BorderStyle.SINGLE, size: 12, color: "526D9A", space: 10 },
          },
          spacing: { before: 120, after: 120 },
        })
      );
      return;
    }

    if (tag === "p") {
      const runs = collectTextRuns(el);
      children.push(
        new Paragraph({
          children: runs.length > 0 ? runs : [new TextRun("")],
          alignment,
          spacing: { after: 120 },
        })
      );
      return;
    }

    if (tag === "ul" || tag === "ol") {
      let index = 1;
      for (const li of Array.from(el.children)) {
        if (li.tagName.toLowerCase() !== "li") continue;
        const liAlign = resolveDocxAlignment(li) ?? alignment;
        const runs = collectTextRuns(li);
        if (tag === "ul") {
          children.push(
            new Paragraph({
              children: runs.length > 0 ? runs : [new TextRun("")],
              bullet: { level: 0 },
              alignment: liAlign,
              spacing: { after: 60 },
            })
          );
        } else {
          children.push(
            new Paragraph({
              children: [new TextRun(`${index}. `), ...runs],
              indent: { left: 360 },
              alignment: liAlign,
              spacing: { after: 60 },
            })
          );
          index += 1;
        }
      }
      return;
    }

    if (tag === "table") {
      const rows = Array.from(el.querySelectorAll("tr")).map((tr) => {
        const cells = Array.from(tr.children)
          .filter((c) => {
            const ct = c.tagName.toLowerCase();
            return ct === "th" || ct === "td";
          })
          .map((cell) => {
            const isHeader = cell.tagName.toLowerCase() === "th";
            const cellAlign = resolveDocxAlignment(cell);
            const runs = collectTextRuns(cell, { bold: isHeader });
            return new TableCell({
              children: [
                new Paragraph({
                  children: runs.length > 0 ? runs : [new TextRun("")],
                  alignment: cellAlign,
                }),
              ],
            });
          });

        return new TableRow({
          children:
            cells.length > 0
              ? cells
              : [new TableCell({ children: [new Paragraph("")] })],
        });
      });

      if (rows.length > 0) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1, color: "D2D8E3" },
              bottom: { style: BorderStyle.SINGLE, size: 1, color: "D2D8E3" },
              left: { style: BorderStyle.SINGLE, size: 1, color: "D2D8E3" },
              right: { style: BorderStyle.SINGLE, size: 1, color: "D2D8E3" },
              insideHorizontal: {
                style: BorderStyle.SINGLE,
                size: 1,
                color: "E3E7EE",
              },
              insideVertical: {
                style: BorderStyle.SINGLE,
                size: 1,
                color: "E3E7EE",
              },
            },
            rows,
          })
        );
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
          appendBlock(child);
        }
      } else {
        const runs = collectTextRuns(el);
        if (runs.length > 0) {
          children.push(
            new Paragraph({ children: runs, alignment, spacing: { after: 100 } })
          );
        }
      }
      return;
    }

    for (const child of Array.from(el.childNodes)) {
      appendBlock(child);
    }
  }

  for (const node of Array.from(docParsed.body.childNodes)) {
    appendBlock(node);
  }

  if (children.length === 0) {
    children.push(new Paragraph(""));
  }

  const docxDoc = new Document({
    sections: [{ children }],
  });

  return Packer.toBlob(docxDoc);
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildStandaloneHtmlBlob(html: string, title: string): Blob {
  const safeHtml = sanitizeRichHtml(html);
  const safeTitle = escapeHtmlText(title || "RAO VAULT Document");
  const documentHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #202938; max-width: 780px; margin: 40px auto; padding: 0 24px; line-height: 1.65; }
    h1 { color: #172B4D; font-size: 1.5rem; margin-bottom: 0.5rem; }
    h2 { color: #202938; font-size: 1.2rem; margin-top: 1.25rem; }
    h3 { color: #526D9A; font-size: 1.02rem; margin-top: 1rem; }
    blockquote { border-left: 3px solid #526D9A; background: #f4f5f7; padding: 8px 14px; margin: 12px 0; color: #4a5568; font-style: italic; }
    hr { border: none; border-top: 1px solid #d2d8e3; margin: 16px 0; }
    table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
    th, td { border: 1px solid #d2d8e3; padding: 8px 10px; text-align: left; }
    th { background: #eef2f8; color: #172B4D; }
    ul, ol { padding-left: 1.5rem; }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  <hr style="border:none;border-top:1px solid #e3e7ee;margin:16px 0 24px;" />
  ${safeHtml}
</body>
</html>`;

  return new Blob([documentHtml], { type: "text/html;charset=utf-8" });
}

export function buildPlainTextBlob(html: string, title?: string): Blob {
  const body = extractFormattedPlainText(html);
  const combined = title?.trim()
    ? `${title.trim()}\n${"=".repeat(Math.min(title.trim().length, 48))}\n\n${body}`
    : body;
  return new Blob([combined], { type: "text/plain;charset=utf-8" });
}

export function sanitizeDownloadBaseName(title: string): string {
  const stripped = title.trim().replace(/\.(docx|doc|html|htm|txt|pdf)$/i, "");
  const clean = stripped.replace(/[<>:"/\\|?*\x00-\x1f]+/g, "-").trim();
  return clean || "rao-vault-document";
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

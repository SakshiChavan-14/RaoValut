import test from "node:test";
import assert from "node:assert/strict";
import {
  ensureProformaHtml,
  extractPlainTextFromHtml,
  sanitizeRichHtml,
} from "@/lib/utils/sanitizeRichHtml";

test("sanitizeRichHtml strips script/style/iframe/object blocks in non-DOM environments", () => {
  const dirty =
    '<h1>Title</h1><script>alert("xss")</script><style>body{display:none}</style><iframe src="https://evil.test"></iframe><p onclick="evil()">Safe <strong>Note</strong></p>';

  const cleaned = sanitizeRichHtml(dirty);
  assert.equal(cleaned.includes("alert"), false);
  assert.equal(cleaned.includes("<script"), false);
  assert.equal(cleaned.includes("<iframe"), false);
  assert.equal(cleaned.includes("display:none"), false);
  assert.equal(cleaned.includes("Safe Note"), true);
});

test("sanitizeRichHtml walks and enforces allowlist tags when DOMParser is present", () => {
  type MockChild = MockElement | MockText;

  class MockText {
    nodeType = 3;
    textContent: string;
    constructor(text: string) {
      this.textContent = text;
    }
  }

  class MockFragment {
    nodeType = 11;
    children: MockChild[] = [];
    appendChild(child: MockChild | MockFragment) {
      if (child instanceof MockFragment) {
        this.children.push(...child.children);
      } else {
        this.children.push(child);
      }
      return child;
    }
  }

  class MockElement {
    nodeType = 1;
    tagName: string;
    attrs = new Map<string, string>();
    childNodes: MockChild[] = [];

    constructor(tag: string) {
      this.tagName = tag.toUpperCase();
    }

    getAttribute(name: string) {
      return this.attrs.get(name) ?? null;
    }

    setAttribute(name: string, val: string) {
      this.attrs.set(name, val);
    }

    appendChild(child: MockChild | MockFragment) {
      if (child instanceof MockFragment) {
        this.childNodes.push(...child.children);
      } else {
        this.childNodes.push(child);
      }
      return child;
    }

    get innerHTML(): string {
      return this.childNodes
        .map((c) => {
          if (c instanceof MockText) return c.textContent;
          const attrStr = Array.from(c.attrs.entries())
            .map(([k, v]) => ` ${k}="${v}"`)
            .join("");
          return `<${c.tagName.toLowerCase()}${attrStr}>${c.innerHTML}</${c.tagName.toLowerCase()}>`;
        })
        .join("");
    }
  }

  // Construct a DOM tree representing parsed malicious + valid HTML
  const rootBody = new MockElement("body");
  const scriptEl = new MockElement("script");
  scriptEl.appendChild(new MockText("alert(1)"));
  const h1El = new MockElement("h1");
  h1El.setAttribute("onclick", "steal()");
  h1El.setAttribute("style", "text-align: center; position: fixed");
  h1El.appendChild(new MockText("Heading"));
  const h3El = new MockElement("h3");
  h3El.appendChild(new MockText("Sub"));
  const quoteEl = new MockElement("blockquote");
  const strikeEl = new MockElement("s");
  strikeEl.appendChild(new MockText("old"));
  const spanEl = new MockElement("span");
  spanEl.setAttribute(
    "style",
    "color: #172B4D; background-color: #FEF08A; background-image: url(https://evil.test)"
  );
  spanEl.appendChild(new MockText("highlighted"));
  quoteEl.appendChild(strikeEl);
  quoteEl.appendChild(spanEl);
  const hrEl = new MockElement("hr");
  const tdEl = new MockElement("td");
  tdEl.setAttribute("colspan", "2");
  tdEl.setAttribute("style", "color:red");
  tdEl.appendChild(new MockText("Cell"));
  const trEl = new MockElement("tr");
  trEl.appendChild(tdEl);
  const tableEl = new MockElement("table");
  tableEl.appendChild(trEl);
  const imgEl = new MockElement("img");
  imgEl.setAttribute("src", "x");
  imgEl.setAttribute("onerror", "alert(2)");
  rootBody.appendChild(scriptEl);
  rootBody.appendChild(h1El);
  rootBody.appendChild(h3El);
  rootBody.appendChild(quoteEl);
  rootBody.appendChild(hrEl);
  rootBody.appendChild(tableEl);
  rootBody.appendChild(imgEl);

  const g = globalThis as Record<string, unknown>;
  const prevWindow = g.window;
  const prevDocument = g.document;
  const prevDomParser = g.DOMParser;
  const prevNode = g.Node;

  g.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  g.window = {};
  g.document = {
    createTextNode: (t: string) => new MockText(t),
    createDocumentFragment: () => new MockFragment(),
    createElement: (tag: string) => new MockElement(tag),
  };
  g.DOMParser = class {
    parseFromString() {
      return { body: rootBody };
    }
  };

  try {
    const sanitized = sanitizeRichHtml("ignored-because-mocked");
    assert.equal(
      sanitized,
      '<h1 style="text-align: center">Heading</h1><h3>Sub</h3><blockquote><s>old</s><span style="color: #172B4D; background-color: #FEF08A">highlighted</span></blockquote><hr></hr><table><tr><td colspan="2">Cell</td></tr></table>'
    );
    assert.equal(sanitized.includes("alert"), false);
    assert.equal(sanitized.includes("onclick"), false);
    assert.equal(sanitized.includes("position"), false);
    assert.equal(sanitized.includes("background-image"), false);
    assert.equal(sanitized.includes("color:red"), false);
  } finally {
    g.window = prevWindow;
    g.document = prevDocument;
    g.DOMParser = prevDomParser;
    g.Node = prevNode;
  }
});

test("ensureProformaHtml escapes legacy plain-text notes into paragraphs", () => {
  const legacy = "Line 1 <script>alert(1)</script>\n\nLine 2 & details";
  const html = ensureProformaHtml(legacy, "text/plain");
  assert.equal(
    html,
    "<p>Line 1 &lt;script&gt;alert(1)&lt;/script&gt;</p><p><br></p><p>Line 2 &amp; details</p>"
  );

  assert.equal(extractPlainTextFromHtml("<p>Hello <b>Vault</b></p>"), "Hello Vault");
});

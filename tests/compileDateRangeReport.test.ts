import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCompiledReportDocument,
  filterNotesInDateRange,
  getDateRangePresetKeys,
  sortNotesChronologically,
} from "@/lib/export/compileDateRangeReport";
import type { VaultRecord } from "@/types/vault";

function makeRecord(overrides: Partial<VaultRecord> & { id: string }): VaultRecord {
  return {
    folderId: "folder-1",
    kind: "proforma",
    title: "Sample Note",
    mimeType: "text/html",
    sizeBytes: 120,
    createdAt: new Date(2026, 11, 15, 10, 0, 0).toISOString(),
    updatedAt: new Date(2026, 11, 15, 10, 0, 0).toISOString(),
    encrypted: true,
    ...overrides,
  };
}

test("filterNotesInDateRange includes only proforma notes within inclusive From-To bounds", () => {
  const records: VaultRecord[] = [
    makeRecord({
      id: "before",
      createdAt: new Date(2026, 11, 9, 23, 59, 0).toISOString(),
    }),
    makeRecord({
      id: "start-day",
      createdAt: new Date(2026, 11, 10, 0, 5, 0).toISOString(),
    }),
    makeRecord({
      id: "doc-inside",
      kind: "document",
      mimeType: "application/pdf",
      createdAt: new Date(2026, 11, 12, 14, 0, 0).toISOString(),
    }),
    makeRecord({
      id: "end-day",
      createdAt: new Date(2026, 11, 20, 22, 30, 0).toISOString(),
    }),
    makeRecord({
      id: "after",
      createdAt: new Date(2026, 11, 21, 0, 1, 0).toISOString(),
    }),
  ];

  const matched = filterNotesInDateRange(records, "2026-12-10", "2026-12-20");
  assert.deepEqual(
    matched.map((r) => r.id),
    ["start-day", "end-day"]
  );

  // Reversed range returns empty
  assert.deepEqual(
    filterNotesInDateRange(records, "2026-12-20", "2026-12-10"),
    []
  );
});

test("sortNotesChronologically sorts notes oldest to newest", () => {
  const records: VaultRecord[] = [
    makeRecord({
      id: "latest",
      createdAt: new Date(2026, 11, 25, 18, 0, 0).toISOString(),
    }),
    makeRecord({
      id: "earliest",
      createdAt: new Date(2026, 11, 2, 8, 15, 0).toISOString(),
    }),
    makeRecord({
      id: "middle",
      createdAt: new Date(2026, 11, 14, 12, 0, 0).toISOString(),
    }),
  ];

  const sorted = sortNotesChronologically(records);
  assert.deepEqual(
    sorted.map((r) => r.id),
    ["earliest", "middle", "latest"]
  );
});

test("getDateRangePresetKeys calculates This Month, Last Month, and Last 7 Days accurately", () => {
  const ref = new Date(2026, 11, 31, 10, 30, 0); // 31 Dec 2026

  assert.deepEqual(getDateRangePresetKeys("this_month", ref), {
    fromDateKey: "2026-12-01",
    toDateKey: "2026-12-31",
  });
  assert.deepEqual(getDateRangePresetKeys("last_month", ref), {
    fromDateKey: "2026-11-01",
    toDateKey: "2026-11-30",
  });
  assert.deepEqual(getDateRangePresetKeys("last_7_days", ref), {
    fromDateKey: "2026-12-25",
    toDateKey: "2026-12-31",
  });
});

test("buildCompiledReportDocument structures header, weekdays, folder badges, note content, and dividers", () => {
  const rec = makeRecord({
    id: "n1",
    title: "Field Inspection <Brief>",
    createdAt: new Date(2026, 11, 18, 15, 25, 0).toISOString(), // Friday, 18 Dec 2026
  });

  const doc = buildCompiledReportDocument({
    fromDateKey: "2026-12-01", // Tuesday
    toDateKey: "2026-12-31", // Thursday
    entries: [
      {
        record: rec,
        title: rec.title,
        folderLabel: "DCU · District Coordination Unit",
        partLabel: "DSR (Daily Situation Report)",
        createdAt: rec.createdAt,
        htmlContent: "<p>Verified notes body.</p>",
      },
    ],
  });

  assert.equal(doc.title, "Notes Report (01 Dec 2026 – 31 Dec 2026)");
  assert.equal(doc.noteCount, 1);
  assert.ok(doc.html.includes("<h1>Notes Report (01 Dec 2026 – 31 Dec 2026)</h1>"));
  assert.ok(doc.html.includes("Tuesday, 01 Dec 2026 to Thursday, 31 Dec 2026"));
  assert.ok(doc.html.includes("Friday, 18 Dec 2026"));
  assert.ok(doc.html.includes("<h2>Field Inspection &lt;Brief&gt;</h2>"));
  assert.ok(doc.html.includes("[DCU · District Coordination Unit]"));
  assert.ok(doc.html.includes("DSR (Daily Situation Report)"));
  assert.ok(doc.html.includes("<p>Verified notes body.</p>"));
  assert.ok(doc.html.includes("<hr />"));
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWhatsAppShareUrl,
  formatSingleNoteForWhatsApp,
} from "@/lib/utils/whatsappNoteFormat";

test("formatSingleNoteForWhatsApp formats title, section, weekday date stamp, and clean body", () => {
  const createdAt = new Date(2026, 11, 18, 15, 25, 0).toISOString(); // Friday, 18 Dec 2026
  const formatted = formatSingleNoteForWhatsApp({
    title: "District Security Brief",
    sectionLabel: "DSR (Daily Situation Report)",
    createdAt,
    bodyText: "All units reported normal status.\n\nNo pending alerts.",
  });

  assert.ok(formatted.startsWith("*District Security Brief*\n"));
  assert.ok(formatted.includes("Friday, 18 Dec 2026"));
  assert.ok(formatted.includes("DSR (Daily Situation Report)"));
  assert.ok(
    formatted.endsWith("All units reported normal status.\n\nNo pending alerts.")
  );
});

test("formatSingleNoteForWhatsApp omits section separator when sectionLabel is null and handles empty body", () => {
  const createdAt = new Date(2026, 11, 2, 10, 30, 0).toISOString(); // Wednesday, 02 Dec 2026
  const formatted = formatSingleNoteForWhatsApp({
    title: "Quick Reminder",
    sectionLabel: null,
    createdAt,
    bodyText: "   ",
  });

  assert.ok(formatted.includes("*Quick Reminder*"));
  assert.ok(formatted.includes("Wednesday, 02 Dec 2026"));
  assert.equal(formatted.endsWith(" · "), false);
  assert.equal(formatted.includes("\n\n"), false);
});

test("buildWhatsAppShareUrl encodes individual note message safely", () => {
  const url = buildWhatsAppShareUrl("*Brief*\nLine 1 & Line 2");
  assert.ok(url.startsWith("https://wa.me/?text="));
  assert.ok(url.includes(encodeURIComponent("*Brief*\nLine 1 & Line 2")));
});

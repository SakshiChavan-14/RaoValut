import test from "node:test";
import assert from "node:assert/strict";
import {
  addDaysToDateKey,
  buildIsoForDateKey,
  isValidDateKey,
  toLocalDateKey,
} from "@/lib/utils/calendarDate";

test("isValidDateKey validates real YYYY-MM-DD dates and rejects invalid calendar dates", () => {
  assert.equal(isValidDateKey("2026-12-31"), true);
  assert.equal(isValidDateKey("2024-02-29"), true);
  assert.equal(isValidDateKey("2026-02-29"), false);
  assert.equal(isValidDateKey("2026-02-31"), false);
  assert.equal(isValidDateKey("2026-13-01"), false);
  assert.equal(isValidDateKey("not-a-date"), false);
  assert.equal(isValidDateKey(null), false);
});

test("buildIsoForDateKey anchors local calendar date while preserving reference time-of-day", () => {
  const refDate = new Date(2026, 11, 30, 15, 42, 18, 0);
  const movedIso = buildIsoForDateKey("2027-01-05", refDate.toISOString());
  const moved = new Date(movedIso);

  assert.equal(toLocalDateKey(moved), "2027-01-05");
  assert.equal(moved.getHours(), 15);
  assert.equal(moved.getMinutes(), 42);
  assert.equal(moved.getSeconds(), 18);
});

test("addDaysToDateKey rolls across month and year boundaries cleanly", () => {
  assert.equal(addDaysToDateKey("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysToDateKey("2026-12-30", 7), "2027-01-06");
});

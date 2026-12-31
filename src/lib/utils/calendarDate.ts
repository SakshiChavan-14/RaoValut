const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDateKey(
  value: string | null | undefined
): value is string {
  if (!value) return false;
  const match = DATE_KEY_PATTERN.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const probe = new Date(year, monthIndex, day);
  return (
    probe.getFullYear() === year &&
    probe.getMonth() === monthIndex &&
    probe.getDate() === day
  );
}

export function toLocalDateKey(
  input: string | Date | undefined | null
): string | null {
  if (!input) return null;
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (!match) return dateKey;
  const d = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) + days
  );
  return toLocalDateKey(d) ?? dateKey;
}

export function formatDateKeyReadable(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateKeyWithWeekday(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateKeyFullWeekday(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
  }).format(date);
  const datePart = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
  return `${weekday}, ${datePart}`;
}

export function formatDateTimeStamp(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const datePart = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${datePart}, ${timePart}`;
}

export function formatDateTimeWithWeekday(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
  }).format(d);
  const datePart = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${weekday}, ${datePart} · ${timePart}`;
}

/**
 * Builds an ISO timestamp anchored to `dateKey` (YYYY-MM-DD in local time)
 * while preserving either `referenceIso`'s local time-of-day or the current time.
 */
export function buildIsoForDateKey(
  dateKey: string,
  referenceIso?: string
): string {
  if (!isValidDateKey(dateKey)) {
    throw new Error("Choose a valid calendar date (YYYY-MM-DD).");
  }
  const [y, m, d] = dateKey.split("-").map(Number);
  const parsedRef = referenceIso ? new Date(referenceIso) : new Date();
  const ref = Number.isNaN(parsedRef.getTime()) ? new Date() : parsedRef;

  const target = new Date(
    y,
    m - 1,
    d,
    ref.getHours(),
    ref.getMinutes(),
    ref.getSeconds(),
    ref.getMilliseconds()
  );
  return target.toISOString();
}

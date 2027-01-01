import { formatDateTimeWithWeekday } from "@/lib/utils/calendarDate";

export interface WhatsAppNoteFormatInput {
  title: string;
  sectionLabel?: string | null;
  createdAt: string;
  bodyText: string;
}

/**
 * Formats a single decrypted note for standalone WhatsApp forwarding
 * with its title, human-readable note section, date + weekday, and body text.
 */
export function formatSingleNoteForWhatsApp(
  input: WhatsAppNoteFormatInput
): string {
  const cleanTitle = input.title.trim() || "Untitled Note";
  const dateStamp = formatDateTimeWithWeekday(input.createdAt);
  const sectionPart = input.sectionLabel?.trim()
    ? ` · ${input.sectionLabel.trim()}`
    : "";

  const headerLines = [`*${cleanTitle}*`, `${dateStamp}${sectionPart}`];
  const cleanBody = input.bodyText.trim();

  return cleanBody
    ? `${headerLines.join("\n")}\n\n${cleanBody}`
    : headerLines.join("\n");
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

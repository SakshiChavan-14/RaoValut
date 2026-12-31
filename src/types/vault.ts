export type SectionRoman = "I" | "II" | "III" | "IV";

export type VaultRecordKind = "document" | "proforma";

export type ProformaPart =
  | "part-1-background"
  | "part-2-office-bearers"
  | "part-3-leader-dossiers"
  | "part-4-running-notes";

export interface VaultFolder {
  id: string;
  parentId: string | null;
  section: SectionRoman;
  code: string;
  name: string;
  acronym: string | null;
  isCustom: boolean;
  sortOrder: number;
  itemCount: number;
  childCount: number;
}

export interface VaultRecord {
  id: string;
  folderId: string;
  kind: VaultRecordKind;
  title: string;
  mimeType: string;
  sizeBytes: number;
  proformaPart?: ProformaPart;
  createdAt: string;
  updatedAt: string;
  encrypted: boolean;
}

export interface StandingOrderRootSection {
  section: SectionRoman;
  title: string;
  subtitle: string;
}

export const STANDING_ORDER_SECTIONS: readonly StandingOrderRootSection[] = [
  {
    section: "I",
    title: "Social Affairs",
    subtitle: "Section I · Community, welfare & social organizations",
  },
  {
    section: "II",
    title: "Current Affairs",
    subtitle: "Section II · Regional, national & policy developments",
  },
  {
    section: "III",
    title: "Other Important Aspects",
    subtitle: "Section III · Institutional, civic & thematic dossiers",
  },
  {
    section: "IV",
    title: "Other Important Records",
    subtitle: "Section IV · Reference archives, orders & misc records",
  },
] as const;

export const PROFORMA_PARTS: ReadonlyArray<{
  id: ProformaPart;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "part-1-background",
    label: "DSR (Daily Situation Report)",
    shortLabel: "DSR (Daily Situation Report)",
    description: "Daily Situation Report summary and operational updates.",
  },
  {
    id: "part-2-office-bearers",
    label: "Advance Msg",
    shortLabel: "Advance Msg",
    description: "Advance message, alert, and scheduling brief.",
  },
  {
    id: "part-3-leader-dossiers",
    label: "Special Report",
    shortLabel: "Special Report",
    description: "Special report and focused dossier.",
  },
] as const;

const LEGACY_NOTE_SECTION_LABELS: Record<string, string> = {
  "part-1-background": "DSR (Daily Situation Report)",
  "part-2-office-bearers": "Advance Msg",
  "part-3-leader-dossiers": "Special Report",
  "part-4-running-notes": "Running Notes",
};

/**
 * Resolves any stored Note Section identifier (including legacy Part-4 values)
 * into its human-readable label.
 */
export function getNoteSectionLabel(
  part: ProformaPart | string | null | undefined
): string | null {
  if (!part) return null;
  const match = PROFORMA_PARTS.find((p) => p.id === part);
  if (match) return match.label;
  return LEGACY_NOTE_SECTION_LABELS[part] ?? part;
}

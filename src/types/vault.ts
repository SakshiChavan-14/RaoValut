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
    label: "Part-1: Background",
    shortLabel: "Part-1",
    description: "Origin, mandate, jurisdiction, and historical context.",
  },
  {
    id: "part-2-office-bearers",
    label: "Part-2: Office-Bearers",
    shortLabel: "Part-2",
    description: "Key functionaries, designations, tenures, and contacts.",
  },
  {
    id: "part-3-leader-dossiers",
    label: "Part-3: Leader Dossiers",
    shortLabel: "Part-3",
    description: "Structured profiles, affiliations, and activity briefs.",
  },
  {
    id: "part-4-running-notes",
    label: "Part-4: Running Notes",
    shortLabel: "Part-4",
    description: "Chronological updates, field inputs, and follow-up actions.",
  },
] as const;

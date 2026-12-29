import { z } from "zod";
import type { SectionRoman, VaultFolder } from "@/types/vault";

export interface TemplateNode {
  id?: string;
  code?: string;
  name: string;
  acronym?: string | null;
  section?: SectionRoman;
  children?: TemplateNode[];
}

export const templateNodeSchema: z.ZodType<TemplateNode> = z.lazy(() =>
  z.object({
    id: z.string().min(1).optional(),
    code: z.string().min(1).optional(),
    name: z.string().min(1, "Folder name is required"),
    acronym: z.string().min(1).nullable().optional(),
    section: z.enum(["I", "II", "III", "IV"]).optional(),
    children: z.array(templateNodeSchema).optional(),
  })
);

export const standingOrderTemplateSchema = z.object({
  version: z.string().optional(),
  title: z.string().optional(),
  sections: z.array(templateNodeSchema).min(1, "At least one root section is required"),
});

export type StandingOrderTemplate = z.infer<typeof standingOrderTemplateSchema>;

const SECTION_ROMANS: SectionRoman[] = ["I", "II", "III", "IV"];

function inferSection(node: TemplateNode, index: number, inherited?: SectionRoman): SectionRoman {
  if (node.section) return node.section;
  if (inherited) return inherited;
  return SECTION_ROMANS[index] ?? "IV";
}

/**
 * Flattens a hierarchical Standing Order 11 template into parent-linked folder nodes
 * ready for PostgreSQL `parent_id` tree seeding and client-side search indexing.
 */
export function flattenStandingOrderTemplate(template: StandingOrderTemplate): VaultFolder[] {
  const result: VaultFolder[] = [];
  let sortCounter = 0;

  function visit(
    node: TemplateNode,
    parentId: string | null,
    section: SectionRoman,
    indexPath: string
  ) {
    const id = node.id ?? `so11-${indexPath}`;
    const children = node.children ?? [];
    sortCounter += 1;

    result.push({
      id,
      parentId,
      section,
      code: node.code ?? indexPath,
      name: node.name.trim(),
      acronym: node.acronym ? node.acronym.trim() : null,
      isCustom: false,
      sortOrder: sortCounter,
      itemCount: 0,
      childCount: children.length,
    });

    children.forEach((child, idx) => {
      visit(child, id, section, `${indexPath}.${idx + 1}`);
    });
  }

  template.sections.forEach((rootNode, idx) => {
    const section = inferSection(rootNode, idx);
    visit(rootNode, null, section, String(idx + 1));
  });

  return result;
}

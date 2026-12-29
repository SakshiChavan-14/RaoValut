import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  flattenStandingOrderTemplate,
  standingOrderTemplateSchema,
} from "./schema";
import type { VaultFolder } from "@/types/vault";

export type TemplateLoadResult =
  | {
      status: "ready";
      folders: VaultFolder[];
      version: string;
    }
  | {
      status: "missing";
      folders: VaultFolder[];
    }
  | {
      status: "invalid";
      folders: VaultFolder[];
      error: string;
    };

const TEMPLATE_RELATIVE_PATH = path.join("src", "lib", "templates", "standing-order-11.json");

/**
 * Loads and validates `src/lib/templates/standing-order-11.json` on the server if present.
 * Allows the app to compile and run cleanly before the finalized JSON template is placed.
 */
export function loadStandingOrderTemplate(): TemplateLoadResult {
  const absolutePath = path.join(process.cwd(), TEMPLATE_RELATIVE_PATH);

  if (!existsSync(absolutePath)) {
    return { status: "missing", folders: [] };
  }

  try {
    const raw = readFileSync(absolutePath, "utf-8");
    const parsedJson = JSON.parse(raw) as unknown;
    const validated = standingOrderTemplateSchema.safeParse(parsedJson);

    if (!validated.success) {
      return {
        status: "invalid",
        folders: [],
        error: validated.error.issues[0]?.message ?? "Template failed schema validation.",
      };
    }

    return {
      status: "ready",
      folders: flattenStandingOrderTemplate(validated.data),
      version: validated.data.version ?? "1.0",
    };
  } catch (err) {
    return {
      status: "invalid",
      folders: [],
      error: err instanceof Error ? err.message : "Unable to read template file.",
    };
  }
}

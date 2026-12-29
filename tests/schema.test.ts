import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  flattenStandingOrderTemplate,
  standingOrderTemplateSchema,
} from "@/lib/templates/schema";
import {
  customFolderSchema,
  passphraseSchema,
  proformaSchema,
  recoverySchema,
} from "@/lib/validation/vault";

test("standing-order-11.json passes Zod schema validation and flattens cleanly", () => {
  const templatePath = path.join(
    process.cwd(),
    "src",
    "lib",
    "templates",
    "standing-order-11.json"
  );
  const raw = JSON.parse(fs.readFileSync(templatePath, "utf8")) as unknown;
  const parsed = standingOrderTemplateSchema.safeParse(raw);

  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  const flattened = flattenStandingOrderTemplate(parsed.data);
  assert.equal(flattened.length, 351);

  const roots = flattened.filter((f) => f.parentId === null);
  assert.deepEqual(
    roots.map((r) => r.section),
    ["I", "II", "III", "IV"]
  );

  const byId = new Set(flattened.map((f) => f.id));
  assert.equal(byId.size, flattened.length);
  for (const folder of flattened) {
    if (folder.parentId !== null) {
      assert.equal(byId.has(folder.parentId), true);
    }
  }
});

test("standingOrderTemplateSchema rejects empty sections and empty folder names", () => {
  const invalidEmpty = standingOrderTemplateSchema.safeParse({ sections: [] });
  assert.equal(invalidEmpty.success, false);

  const invalidName = standingOrderTemplateSchema.safeParse({
    sections: [{ name: "" }],
  });
  assert.equal(invalidName.success, false);
});

test("validation schemas enforce passphrase, recovery, custom folder, and proforma bounds", () => {
  assert.equal(passphraseSchema.safeParse({ passphrase: "short" }).success, false);
  assert.equal(
    passphraseSchema.safeParse({ passphrase: "Valid-Long-Passphrase" }).success,
    true
  );

  assert.equal(
    recoverySchema.safeParse({
      recoveryKey: "RAO-ABCD-EFGH-JKLM-NPQR-STUV-WXYZ",
      newPassphrase: "New-Valid-Passphrase-2026",
    }).success,
    true
  );

  assert.equal(
    customFolderSchema.safeParse({ name: "Special Cell", acronym: "SC", section: "II" })
      .success,
    true
  );

  assert.equal(
    proformaSchema.safeParse({
      title: "Background Brief",
      part: "part-1-background",
      content: "<h1>Summary</h1><p>Verified entry.</p>",
    }).success,
    true
  );
});

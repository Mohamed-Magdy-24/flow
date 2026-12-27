import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe("cycle versions", () => {
  it("migration and routes exist", () => {
    const sql = readFileSync(new URL("../../migrations/111_cycle_versions.sql", import.meta.url), "utf8");
    expect(sql).toContain("cycle_versions_one_draft");
    const routes = readFileSync(new URL("../../src/interfaces/http/routes/canvas-routes.ts", import.meta.url), "utf8");
    expect(routes).toContain("/admin/cycles/:id/publish");
    expect(routes).toContain("/admin/cycles/:id/rollback/:version");
  });
});

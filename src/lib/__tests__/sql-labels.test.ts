import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MOODS } from "../moods";
import { SHOW_STATUSES } from "../show-status";

// The activity log writes Turkish labels inside the database. They must stay
// in step with the labels the site uses, so changing one without the other fails here.
const sql = readFileSync(join(__dirname, "../../../supabase/migrations/20261208210000_activity_log.sql"), "utf8");

describe("labels in the activity log migration", () => {
  it.each(MOODS.map((m) => [m.key, m.label]))("mood %s is '%s'", (key, label) => {
    expect(sql).toContain(`when '${key}' then '${label}'`);
  });

  it.each(SHOW_STATUSES.map((s) => [s.key, s.label]))("status %s is '%s'", (key, label) => {
    expect(sql).toContain(`when '${key}' then '${label}'`);
  });
});

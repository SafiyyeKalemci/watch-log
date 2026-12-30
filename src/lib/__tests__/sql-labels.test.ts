import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MOODS } from "../moods";
import { SHOW_STATUSES } from "../show-status";

// The activity log writes Turkish labels inside the database. They must stay
// in step with the labels the site uses, so changing one without the other fails here.
// mood_label() has been redefined since, so the latest migration that defines it counts.
const dir = join(__dirname, "../../../supabase/migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const latest = (fn: string) =>
  readFileSync(join(dir, files.filter((f) => readFileSync(join(dir, f), "utf8").includes(`function public.${fn}(`)).at(-1)!), "utf8");
const moodSql = latest("mood_label");
const statusSql = latest("status_label");

describe("labels in the activity log migration", () => {
  it.each(MOODS.map((m) => [m.key, m.label]))("mood %s is '%s'", (key, label) => {
    expect(moodSql).toContain(`when '${key}' then '${label}'`);
  });

  it.each(SHOW_STATUSES.map((s) => [s.key, s.label]))("status %s is '%s'", (key, label) => {
    expect(statusSql).toContain(`when '${key}' then '${label}'`);
  });
});

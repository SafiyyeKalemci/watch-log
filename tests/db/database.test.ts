/**
 * Database security tests: run every migration on a real PostgreSQL and check
 * what visitors, the owner and other signed-in users can and can't do.
 *
 * Needs TEST_DATABASE_URL pointing to a THROWAWAY database (the tests drop and
 * recreate its schemas). Skipped when it isn't set. CI provides one.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client, type DatabaseError } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;

const OWNER = "11111111-1111-1111-1111-111111111111";
const STRANGER = "22222222-2222-2222-2222-222222222222";

const PERMISSION_DENIED = "42501";
const CHECK_VIOLATION = "23514";

describe.skipIf(!url)("database security", () => {
  let db: Client;
  let entryId: number;
  let titleId: number;

  /** Runs `fn` as a role ("anon" or "authenticated" with a user), then rolls everything back */
  async function as<T>(role: "anon" | "authenticated", user: string | null, fn: () => Promise<T>): Promise<T> {
    await db.query("begin");
    try {
      await db.query(`set local role ${role}`);
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? ""]);
      return await fn();
    } finally {
      await db.query("rollback");
    }
  }

  async function errorCode(sql: string, params: unknown[] = []): Promise<string | undefined> {
    try {
      await db.query(sql, params);
      return undefined;
    } catch (error) {
      return (error as DatabaseError).code;
    }
  }

  beforeAll(async () => {
    // Refuse to wipe anything that looks like a real Supabase project
    if (/supabase\.(co|com)/.test(url!)) {
      throw new Error("TEST_DATABASE_URL points to Supabase. Use a throwaway local database.");
    }

    db = new Client({ connectionString: url });
    await db.connect();

    await db.query(readFileSync(join(__dirname, "supabase-mock.sql"), "utf8"));
    const dir = join(__dirname, "../../supabase/migrations");
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      await db.query(readFileSync(join(dir, file), "utf8"));
    }

    // Seed as the database owner: one film with a public and a private note
    await db.query("insert into auth.users (id) values ($1), ($2)", [OWNER, STRANGER]);
    titleId = (
      await db.query("insert into titles (tmdb_id, type, title) values (1, 'movie', 'Test Film') returning id")
    ).rows[0].id;
    entryId = (
      await db.query(
        `insert into watch_entries (user_id, title_id, kind, watched_at, rating, mood, note)
         values ($1, $2, 'movie', '2026-12-01', 7, 'uncanny', 'public note') returning id`,
        [OWNER, titleId],
      )
    ).rows[0].id;
    await db.query("insert into private_notes (user_id, entry_id, note) values ($1, $2, 'secret')", [OWNER, entryId]);
  });

  afterAll(async () => {
    await db?.end();
  });

  describe("setup", () => {
    it("has row level security on every table", async () => {
      const { rows } = await db.query(
        `select relname from pg_class
         where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
      );
      expect(rows).toEqual([]);
    });
  });

  describe("visitors (anon)", () => {
    it("can read the public tables", async () => {
      const rows = await as("anon", null, async () => (await db.query("select note from watch_entries")).rows);
      expect(rows).toEqual([{ note: "public note" }]);
    });

    it("can't read private notes at all", async () => {
      const code = await as("anon", null, () => errorCode("select * from private_notes"));
      expect(code).toBe(PERMISSION_DENIED);
    });

    it("can't write anything", async () => {
      expect(
        await as("anon", null, () => errorCode("insert into titles (tmdb_id, type, title) values (2, 'movie', 'x')")),
      ).toBe(PERMISSION_DENIED);
      expect(await as("anon", null, () => errorCode("delete from watch_entries"))).toBe(PERMISSION_DENIED);
    });
  });

  describe("the owner", () => {
    it("can read their private notes", async () => {
      const rows = await as("authenticated", OWNER, async () => (await db.query("select note from private_notes")).rows);
      expect(rows).toEqual([{ note: "secret" }]);
    });

    it("can log an entry and a private note", async () => {
      await as("authenticated", OWNER, async () => {
        const { rows } = await db.query(
          "insert into watch_entries (title_id, kind, watched_at) values ($1, 'movie', null) returning id, user_id",
          [titleId],
        );
        expect(rows[0].user_id).toBe(OWNER); // filled in by auth.uid()
        await db.query("insert into private_notes (entry_id, note) values ($1, 'mine')", [rows[0].id]);
      });
    });

    it("can edit and delete their entries", async () => {
      await as("authenticated", OWNER, async () => {
        expect((await db.query("update watch_entries set mood = 'calm' where id = $1", [entryId])).rowCount).toBe(1);
        expect((await db.query("delete from watch_entries where id = $1", [entryId])).rowCount).toBe(1);
      });
    });
  });

  describe("another signed-in user", () => {
    it("can't see the owner's private notes", async () => {
      const rows = await as("authenticated", STRANGER, async () => (await db.query("select * from private_notes")).rows);
      expect(rows).toEqual([]);
    });

    it("can't change or delete the owner's entries", async () => {
      await as("authenticated", STRANGER, async () => {
        expect((await db.query("update watch_entries set note = 'hacked' where id = $1", [entryId])).rowCount).toBe(0);
        expect((await db.query("delete from watch_entries where id = $1", [entryId])).rowCount).toBe(0);
      });
    });

    it("can't write entries in the owner's name", async () => {
      const code = await as("authenticated", STRANGER, () =>
        errorCode("insert into watch_entries (user_id, title_id, kind) values ($1, $2, 'movie')", [OWNER, titleId]),
      );
      expect(code).toBe(PERMISSION_DENIED);
    });
  });

  describe("watchlist", () => {
    it("is public to read but closed to visitors' writes", async () => {
      await db.query("insert into watchlist (user_id, title_id, note) values ($1, $2, 'later')", [OWNER, titleId]);
      const rows = await as("anon", null, async () => (await db.query("select note from watchlist")).rows);
      expect(rows).toEqual([{ note: "later" }]);
      expect(await as("anon", null, () => errorCode("delete from watchlist"))).toBe(PERMISSION_DENIED);
    });

    it("only lets the owner change it", async () => {
      await as("authenticated", STRANGER, async () => {
        expect((await db.query("update watchlist set is_priority = true")).rowCount).toBe(0);
        expect((await db.query("delete from watchlist")).rowCount).toBe(0);
      });
      await as("authenticated", OWNER, async () => {
        expect((await db.query("update watchlist set is_priority = true")).rowCount).toBe(1);
      });
    });

    it("holds a title only once", async () => {
      expect(
        await errorCode("insert into watchlist (user_id, title_id) values ($1, $2)", [OWNER, titleId]),
      ).toBe("23505"); // unique_violation
    });
  });

  describe("data rules", () => {
    const insert = (values: string) =>
      errorCode(`insert into watch_entries (user_id, title_id, kind, season, episode, rating, mood, at_cinema, cinema_name)
                 values ('${OWNER}', ${titleId}, ${values})`);

    it("accepts a valid episode and a valid cinema visit", async () => {
      await db.query("begin");
      expect(await insert("'episode', 1, 2, null, 'joy', false, null")).toBeUndefined();
      expect(await insert("'movie', null, null, 9, null, true, 'Salon 4'")).toBeUndefined();
      await db.query("rollback");
    });

    it("rejects entries that break the rules", async () => {
      expect(await insert("'episode', 1, 2, 8, null, false, null")).toBe(CHECK_VIOLATION); // episodes have no rating
      expect(await insert("'movie', 1, 2, null, null, false, null")).toBe(CHECK_VIOLATION); // films have no season
      expect(await insert("'episode', null, null, null, null, false, null")).toBe(CHECK_VIOLATION); // episode needs numbers
      expect(await insert("'movie', null, null, 11, null, false, null")).toBe(CHECK_VIOLATION); // rating is 1-10
      expect(await insert("'movie', null, null, null, 'angry', false, null")).toBe(CHECK_VIOLATION); // unknown mood
      expect(await insert("'movie', null, null, null, null, false, 'Salon 4'")).toBe(CHECK_VIOLATION); // cinema name needs at_cinema
    });
  });
});

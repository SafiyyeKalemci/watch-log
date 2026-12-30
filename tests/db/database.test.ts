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

    it("holds a title only once per list", async () => {
      expect(
        await errorCode("insert into watchlist (user_id, title_id) values ($1, $2)", [OWNER, titleId]),
      ).toBe("23505"); // unique_violation
    });
  });

  describe("lists", () => {
    /** Runs fn as the owner with a public and a private list, rolled back afterwards */
    async function withLists<T>(fn: (lists: { open: number; secret: number }) => Promise<T>) {
      return as("authenticated", OWNER, async () => {
        const make = async (name: string, isPublic: boolean) =>
          (await db.query("insert into lists (name, is_public) values ($1, $2) returning id", [name, isPublic])).rows[0]
            .id as number;
        const open = await make("Üzgünken izlenecekler", true);
        const secret = await make("Kimseye söyleme", false);
        await db.query("insert into watchlist (title_id, list_id, note) values ($1, $2, 'open'), ($1, $3, 'secret')", [
          titleId,
          open,
          secret,
        ]);
        return fn({ open, secret });
      });
    }

    it("shows visitors public lists and their titles, never private ones", async () => {
      await withLists(async () => {
        await db.query("set local role anon");
        const lists = (await db.query("select name from lists order by id")).rows.map((r) => r.name);
        expect(lists).toContain("Üzgünken izlenecekler");
        expect(lists).not.toContain("Kimseye söyleme");
        const notes = (await db.query("select note from watchlist")).rows.map((r) => r.note);
        expect(notes).toContain("open");
        expect(notes).not.toContain("secret");
      });
    });

    it("lets a title sit on several lists, with its own note and star on each", async () => {
      await withLists(async () => {
        const { rows } = await db.query("select note from watchlist where title_id = $1 order by note", [titleId]);
        expect(rows.map((r) => r.note)).toEqual(["later", "open", "secret"]);
      });
    });

    it("keeps the general list: it can't be deleted or hidden", async () => {
      await as("authenticated", OWNER, async () => {
        expect(await errorCode("update lists set is_public = false where is_default")).toBe(CHECK_VIOLATION);
      });
      await as("authenticated", OWNER, async () => {
        expect(await errorCode("delete from lists where is_default")).toBe("P0002");
      });
    });

    it("doesn't let anyone put things on someone else's list", async () => {
      const code = await withLists(async ({ open }) => {
        await db.query("select set_config('request.jwt.claim.sub', $1, true)", [STRANGER]);
        return errorCode("insert into watchlist (title_id, list_id) values ($1, $2)", [titleId, open]);
      });
      expect(code).toBe(PERMISSION_DENIED);
    });
  });

  describe("suggestions", () => {
    const send = (message = "Perfect Days izlemelisin") =>
      db.query("insert into suggestions (kind, message) values ('watch', $1)", [message]);

    it("lets visitors send but never read, change or delete", async () => {
      await as("anon", null, async () => {
        await send();
        expect(await errorCode("select * from suggestions")).toBe(PERMISSION_DENIED);
      });
      await as("anon", null, async () => {
        expect(await errorCode("update suggestions set is_read = true")).toBe(PERMISSION_DENIED);
      });
      await as("anon", null, async () => {
        expect(await errorCode("delete from suggestions")).toBe(PERMISSION_DENIED);
      });
    });

    it("doesn't let visitors mark their own suggestion as read", async () => {
      const code = await as("anon", null, () =>
        errorCode("insert into suggestions (kind, message, is_read) values ('site', 'hello', true)"),
      );
      expect(code).toBe(PERMISSION_DENIED);
    });

    it("lets the owner read and mark them", async () => {
      await as("authenticated", OWNER, async () => {
        await send();
        expect((await db.query("select message from suggestions")).rows).toEqual([
          { message: "Perfect Days izlemelisin" },
        ]);
        expect((await db.query("update suggestions set is_read = true")).rowCount).toBe(1);
      });
    });

    it("checks the message length: 3 to 750 characters", async () => {
      expect(await as("anon", null, () => errorCode("insert into suggestions (kind, message) values ('site', 'hi')"))).toBe(
        CHECK_VIOLATION,
      );
      expect(await as("anon", null, () => errorCode("insert into suggestions (kind, message) values ('site', repeat('a', 750))"))).toBeUndefined();
      expect(await as("anon", null, () => errorCode("insert into suggestions (kind, message) values ('site', repeat('a', 751))"))).toBe(
        CHECK_VIOLATION,
      );
    });

    it("stores an SQL injection attempt as plain text and runs none of it", async () => {
      // The app sends values separately from the query, as here; the database never reads them as SQL
      const attack = "x'); drop table suggestions; --";
      await as("authenticated", OWNER, async () => {
        await send(attack);
        expect((await db.query("select message from suggestions")).rows).toEqual([{ message: attack }]);
      });
      expect((await db.query("select to_regclass('public.suggestions') as t")).rows[0].t).toBe("suggestions");
    });

    it("stops after 20 suggestions in an hour", async () => {
      await as("anon", null, async () => {
        for (let i = 0; i < 20; i++) await send();
        expect(await errorCode("insert into suggestions (kind, message) values ('watch', 'one more')")).toBe("P0001");
      });
    });
  });

  describe("activity log", () => {
    /** Log messages written inside `fn`, which is rolled back afterwards */
    async function logged(role: "anon" | "authenticated", user: string | null, fn: () => Promise<unknown>) {
      return as(role, user, async () => {
        // Peek at the log with owner rights, then go back to acting as `role`
        await db.query("reset role");
        const before = (await db.query("select coalesce(max(id), 0) as id from activity_log")).rows[0].id;
        await db.query(`set local role ${role}`);
        await fn();
        await db.query("reset role");
        const { rows } = await db.query("select kind, action, message from activity_log where id > $1 order by id", [
          before,
        ]);
        return rows;
      });
    }

    it("records new, edited and deleted entries with the title and mood", async () => {
      const rows = await logged("authenticated", OWNER, async () => {
        const { rows } = await db.query(
          "insert into watch_entries (title_id, kind, mood) values ($1, 'movie', 'uncanny') returning id",
          [titleId],
        );
        await db.query("update watch_entries set note = 'x' where id = $1", [rows[0].id]);
        await db.query("delete from watch_entries where id = $1", [rows[0].id]);
      });
      expect(rows).toEqual([
        { kind: "entry", action: "created", message: "Test Film eklendi (tuhaflık)" },
        { kind: "entry", action: "updated", message: "Test Film kaydı düzenlendi" },
        { kind: "entry", action: "deleted", message: "Test Film kaydı silindi" },
      ]);
    });

    it("records lists made, renamed, hidden and deleted, and what goes on them", async () => {
      const rows = await logged("authenticated", OWNER, async () => {
        const id = (await db.query("insert into lists (name) values ('Hafta sonu') returning id")).rows[0].id;
        await db.query("insert into watchlist (title_id, list_id) values ($1, $2)", [titleId, id]);
        await db.query("update lists set name = 'Hafta sonu filmleri' where id = $1", [id]);
        await db.query("update lists set is_public = false where id = $1", [id]);
        await db.query("update lists set description = 'x' where id = $1", [id]); // not logged
        await db.query("delete from lists where id = $1", [id]);
      });
      expect(rows.map((r) => r.message)).toEqual([
        "“Hafta sonu” listesi oluşturuldu",
        "Test Film “Hafta sonu” listesine eklendi",
        "“Hafta sonu” listesinin adı değişti: “Hafta sonu filmleri”",
        "“Hafta sonu filmleri” listesi gizlendi",
        "“Hafta sonu filmleri” listesi silindi",
      ]);
    });

    it("records watchlist additions and removals, but not priority stars", async () => {
      const rows = await logged("authenticated", OWNER, async () => {
        const other = (
          await db.query("insert into titles (tmdb_id, type, title) values (99, 'movie', 'Parazit') returning id")
        ).rows[0].id;
        await db.query("insert into watchlist (title_id) values ($1)", [other]);
        await db.query("update watchlist set is_priority = true where title_id = $1", [other]);
        await db.query("delete from watchlist where title_id = $1", [other]);
      });
      expect(rows.map((r) => r.message)).toEqual(["Parazit listeye eklendi", "Parazit listeden çıkarıldı"]);
    });

    it("says 'watched' when a title leaves the list right after being logged", async () => {
      const rows = await logged("authenticated", OWNER, async () => {
        await db.query("delete from watchlist where title_id = $1", [titleId]); // start from an empty list
        await db.query("insert into watchlist (title_id) values ($1)", [titleId]);
        await db.query("insert into watch_entries (title_id, kind) values ($1, 'movie')", [titleId]);
        await db.query("delete from watchlist where title_id = $1", [titleId]);
      });
      expect(rows.at(-1)?.message).toBe("Test Film izlendi, listeden çıktı");
    });

    it("records a series being started, new seasons, finished seasons and status changes", async () => {
      const rows = await logged("authenticated", OWNER, async () => {
        const show = (
          await db.query("insert into titles (tmdb_id, type, title) values (88, 'tv', 'Reply 1988') returning id")
        ).rows[0].id;
        await db.query("insert into shows (title_id, current_season) values ($1, 1)", [show]);
        await db.query("update shows set rating = 9 where title_id = $1", [show]); // not logged
        await db.query("update shows set dismissed_season = 3 where title_id = $1", [show]); // "Sonra": not logged
        await db.query("insert into watch_entries (title_id, kind, season, mood) values ($1, 'season', 1, 'melancholy')", [
          show,
        ]);
        await db.query("update shows set current_season = 2 where title_id = $1", [show]);
        await db.query("update shows set status = 'completed', current_season = null where title_id = $1", [show]);
      });
      expect(rows.map((r) => r.message)).toEqual([
        "Reply 1988 izlenmeye başlandı (1. sezon)",
        "Reply 1988 · 1. sezon bitti (hüzün)",
        "Reply 1988 · 2. sezona başlandı",
        "Reply 1988 durumu: izliyorum → bitti",
      ]);
    });

    it("says 'started' when a series leaves the list because it was started", async () => {
      const rows = await logged("authenticated", OWNER, async () => {
        const show = (
          await db.query("insert into titles (tmdb_id, type, title) values (77, 'tv', 'Mushishi') returning id")
        ).rows[0].id;
        await db.query("insert into watchlist (title_id) values ($1)", [show]);
        await db.query("insert into shows (title_id, current_season) values ($1, 1)", [show]);
        await db.query("delete from watchlist where title_id = $1", [show]);
      });
      expect(rows.at(-1)?.message).toBe("Mushishi izlenmeye başlandı, listeden çıktı");
    });

    it("says 'added' for a series logged as already finished", async () => {
      const rows = await logged("authenticated", OWNER, async () => {
        const show = (
          await db.query("insert into titles (tmdb_id, type, title) values (66, 'tv', 'Kuzey Güney') returning id")
        ).rows[0].id;
        await db.query("insert into shows (title_id, status) values ($1, 'completed')", [show]);
      });
      expect(rows.map((r) => r.message)).toEqual(["Kuzey Güney eklendi (bitti)"]);
    });

    it("records suggestions sent by visitors, but not read/unread", async () => {
      const rows = await logged("anon", null, async () => {
        await db.query("insert into suggestions (kind, message) values ('watch', 'Perfect Days')");
      });
      expect(rows.map((r) => r.message)).toEqual(["Yeni öneri geldi (izleme önerisi, anonim)"]);

      const more = await logged("authenticated", OWNER, async () => {
        await db.query("insert into suggestions (kind, message, name) values ('site', 'Karanlık mod', 'Ayşe')");
        await db.query("update suggestions set is_read = true");
        await db.query("delete from suggestions");
      });
      expect(more.map((r) => r.message)).toEqual([
        "Yeni öneri geldi (site hakkında, Ayşe)",
        "Öneri silindi (site hakkında)",
      ]);
    });

    it("is hidden from visitors and can't be written or changed by anyone", async () => {
      expect(await as("anon", null, () => errorCode("select * from activity_log"))).toBe(PERMISSION_DENIED);
      expect(
        await as("authenticated", OWNER, () =>
          errorCode("insert into activity_log (kind, action, message) values ('entry', 'created', 'fake')"),
        ),
      ).toBe(PERMISSION_DENIED);
      expect(await as("authenticated", OWNER, () => errorCode("delete from activity_log"))).toBe(PERMISSION_DENIED);
      expect(await as("authenticated", OWNER, () => errorCode("select write_activity('entry','created','x',null)"))).toBe(
        PERMISSION_DENIED,
      );
    });

    it("forgets lines older than six months", async () => {
      await db.query("begin");
      try {
        await db.query(
          "insert into activity_log (at, kind, action, message) values (now() - interval '7 months', 'entry', 'created', 'old')",
        );
        await db.query("insert into suggestions (kind, message) values ('site', 'triggers a new line')");
        const { rows } = await db.query("select count(*)::int as n from activity_log where message = 'old'");
        expect(rows[0].n).toBe(0);
      } finally {
        await db.query("rollback");
      }
    });
  });

  describe("data rules", () => {
    const insert = (values: string) =>
      errorCode(`insert into watch_entries (user_id, title_id, kind, season, started_at, watched_at, rating, mood, at_cinema, cinema_name)
                 values ('${OWNER}', ${titleId}, ${values})`);

    it("accepts a valid season and a valid cinema visit", async () => {
      await db.query("begin");
      expect(await insert("'season', 1, '2026-11-01', '2026-11-20', null, 'joy', false, null")).toBeUndefined();
      expect(await insert("'movie', null, null, null, 9, null, true, 'Salon 4'")).toBeUndefined();
      await db.query("rollback");
    });

    it("rejects entries that break the rules", async () => {
      expect(await insert("'season', 1, null, null, 8, null, false, null")).toBe(CHECK_VIOLATION); // seasons have no rating
      expect(await insert("'season', null, null, null, null, null, false, null")).toBe(CHECK_VIOLATION); // season needs a number
      expect(await insert("'season', 0, null, null, null, null, false, null")).toBe(CHECK_VIOLATION); // seasons start at 1
      expect(await insert("'season', 1, '2026-11-20', '2026-11-01', null, null, false, null")).toBe(CHECK_VIOLATION); // ends before it starts
      expect(await insert("'episode', 1, null, null, null, null, false, null")).toBe(CHECK_VIOLATION); // episodes are gone
      expect(await insert("'movie', 1, null, null, null, null, false, null")).toBe(CHECK_VIOLATION); // films have no season
      expect(await insert("'movie', null, '2026-11-01', null, null, null, false, null")).toBe(CHECK_VIOLATION); // nor a start day
      expect(await insert("'movie', null, null, null, 11, null, false, null")).toBe(CHECK_VIOLATION); // rating is 1-10
      expect(await insert("'movie', null, null, null, null, 'angry', false, null")).toBe(CHECK_VIOLATION); // unknown mood
      expect(await insert("'movie', null, null, null, null, null, false, 'Salon 4'")).toBe(CHECK_VIOLATION); // cinema name needs at_cinema
    });

    it("keeps the long note under 5000 characters", async () => {
      const longNote = (n: number) =>
        errorCode(
          `insert into watch_entries (user_id, title_id, kind, long_note) values ('${OWNER}', ${titleId}, 'movie', repeat('a', ${n}))`,
        );
      await db.query("begin");
      try {
        expect(await longNote(5000)).toBeUndefined();
      } finally {
        await db.query("rollback");
      }
      expect(await longNote(5001)).toBe(CHECK_VIOLATION);
    });

    it("lets a season be finished only once, unless it is a rewatch", async () => {
      await db.query("begin");
      try {
        expect(await insert("'season', 2, null, null, null, null, false, null")).toBeUndefined();
        await db.query(
          `insert into watch_entries (user_id, title_id, kind, season, is_rewatch) values ('${OWNER}', ${titleId}, 'season', 2, true)`,
        );
        expect(await insert("'season', 2, null, null, null, null, false, null")).toBe("23505");
      } finally {
        await db.query("rollback");
      }
    });
  });
});

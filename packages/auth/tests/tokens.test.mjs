// Personal access tokens (H66), on MySQL when there's MySQL at DB_HOST: a token made for a user, its secret kept only as a hash; a client signed in by `Authorization: Bearer` — and refused for no
// header, a made-up one, a wrong secret, a token taken back or ended; abilities, for a token and for a session; a request with a token and no cookie getting no session and no CSRF check, and one with
// a cookie getting both; last_used_at written once a minute; the token guard's configuration; `make:token-table`.
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider, Model, Schema } = await import("@coven-js/database");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { SessionServiceProvider, StartSession, ValidateCsrfToken } = await import("@coven-js/session");
const { AccessToken, AccessTokenRepository, Auth, AuthServiceProvider, Token } = await import("@coven-js/auth");
const { authConfigOf, STUB } = await import("@coven-js/auth/internal/auth");
const { createTestClient } = await import("@coven-js/testing");

const silence = console.error;
console.error = () => {};

const connection = {
  driver: "mysql",
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const probe = new DatabaseManager({ default: "mysql", connections: { mysql: connection } });
const reachable = await probe.select("select 1").then(() => true, error => error);
await probe.disconnect();

// The configuration, which needs no database.
const users = { users: { driver: "model", model: class extends Model.table("coven_token_users") {} } };
const refusal = auth => { try { authConfigOf(auth); return "accepted"; } catch(error) { return error.message; } };
const guarded = guard => ({ defaults: { guard: "web" }, providers: users, guards: { web: { driver: "session", provider: "users" }, api: guard } });

check("the token guard's configuration: a table, a connection and minutes of its own, or the defaults", (() => {
  const api = authConfigOf(guarded({ driver: "token", provider: "users" })).guards.api;
  const own = authConfigOf(guarded({ driver: "token", provider: "users", table: "tokens", connection: "other", expire: 60 })).guards.api;

  return api.driver == "token" && api.table == "personal_access_tokens" && api.connection === null && api.expire === null && own.table == "tokens" && own.connection == "other" && own.expire == 60;
})());
check("…what it can't be, said", refusal(guarded({ driver: "token", provider: "users", table: "" })) == "The auth configuration's guards.api.table must name the table its tokens are kept in."
  && refusal(guarded({ driver: "token", provider: "users", expire: 0 })) == "The auth configuration's guards.api.expire must be the whole minutes a token lasts, or null."
  && refusal(guarded({ driver: "token", provider: "users", connection: "" })) == "The auth configuration's guards.api.connection must name a database connection, or be null."
  && refusal(guarded({ driver: "cookie", provider: "users" })) == "The auth configuration's guards.api must be { driver: \"session\" or \"token\", provider }."
  && refusal(guarded({ driver: "token", provider: "admins" })).startsWith("The auth configuration's guards.api.provider must name one of its providers"));
check("an AccessToken's abilities: `*` is any, a list is those", new AccessToken({ id: 1, userId: 1, name: "a", abilities: ["*"], lastUsedAt: null, expiresAt: null, createdAt: new Date() }).can("x")
  && new AccessToken({ id: 1, userId: 1, name: "a", abilities: ["read"], lastUsedAt: null, expiresAt: null, createdAt: new Date() }).cant("write")
  && !("token" in new AccessToken({ id: 1, userId: 1, name: "a", abilities: [], lastUsedAt: null, expiresAt: null, createdAt: new Date() }).toJSON()));

if(reachable !== true) {
  console.error = silence;
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  const base = await mkdtemp(join(tmpdir(), "coven-tokens-"));

  await mkdir(join(base, "database", "migrations"), { recursive: true });

  const config = {
    auth: {
      defaults: { guard: "web" },
      guards: {
        web: { driver: "session", provider: "users" },
        api: { driver: "token", provider: "users", table: "coven_tokens" },
        short: { driver: "token", provider: "users", table: "coven_tokens", expire: 30 },
      },
      providers: users,
    },
    session: { driver: "array" },
    database: { default: "mysql", connections: { mysql: connection } },
  };
  const sink = () => {
    const stream = { text: "", write(text) { stream.text += text; } };
    return stream;
  };
  const out = sink();
  const code = await new ConsoleKernel(new Application({ basePath: base, providers: [DatabaseServiceProvider, AuthServiceProvider], config }), { stdout: out, stderr: out }).handle(["make:token-table"]);
  const [file = ""] = await readdir(join(base, "database", "migrations"));
  const stub = await readFile(join(base, "database", "migrations", file), "utf8");

  check("MySQL: make:token-table writes Sanctum's table's migration", code == 0 && /^\d{4}_\d\d_\d\d_\d{6}_create_personal_access_tokens_table\.ts$/.test(file) && stub == STUB
    && ["user_id", "name", "token", "abilities", "last_used_at", "expires_at", "created_at"].every(column => stub.includes(`"${column}"`)), out.text);
  await rm(base, { recursive: true, force: true });

  // The tables: the stub's columns, under names of the test's own.
  const app = new Application({ providers: [RoutingServiceProvider, DatabaseServiceProvider, SessionServiceProvider, AuthServiceProvider], config });
  const db = app.make(DatabaseManager);
  const User = users.users.model;

  await Schema.dropIfExists("coven_tokens");
  await Schema.dropIfExists("coven_token_users");
  await Schema.create("coven_token_users", table => {
    table.id();
    table.string("email");
    table.string("password").nullable();
    table.timestamps();
  });
  await Schema.create("coven_tokens", table => {
    table.id();
    table.foreignId("user_id").index();
    table.string("name");
    table.string("token", 64).unique();
    table.text("abilities").nullable();
    table.timestamp("last_used_at").nullable();
    table.timestamp("expires_at").nullable().index();
    table.timestamp("created_at").nullable();
  });

  try {
    const ama = await User.create({ email: "ama@example.test" });
    const kofi = await User.create({ email: "kofi@example.test" });
    const realNow = Date.now;

    // What the app writes: its own endpoint makes a token, as the Sanctum docs have it.
    Route.middleware(StartSession, ValidateCsrfToken).group(router => {
      router.get("/csrf", () => ({ ok: true }));
      router.post("/issue/{user}", async (request, params) => {
        const user = await User.findOrFail(Number(params.user));
        const given = request.input("abilities");
        const made = await Token.create(user, "phone", {
          abilities: typeof given == "string" ? given.split(",") : undefined,
          expiresAt: request.input("minutes") ? new Date(Date.now() + Number(request.input("minutes")) * 60_000) : null,
        });

        return { id: made.token.id, plain: made.plainText };
      });
      router.post("/session-login/{user}", async (_request, params) => {
        await Auth.loginUsingId(Number(params.user));

        return { ok: true };
      });
      router.post("/echo", request => ({ session: request.hasSession(), user: null }));
      router.get("/me", async request => ({ email: (await request.user())?.email ?? null, token: (await Token.current())?.name ?? null, session: request.hasSession() })).middleware("auth:api");
      router.get("/either", async request => ({ email: (await request.user())?.email ?? null })).middleware("auth:web,api");
      router.get("/short", async request => ({ email: (await request.user())?.email ?? null })).middleware("auth:short");
      router.get("/read", () => ({ ok: true })).middleware("auth:web,api", "abilities:read");
      router.get("/write", () => ({ ok: true })).middleware("auth:web,api", "abilities:write");
      router.get("/any", () => ({ ok: true })).middleware("auth:web,api", "ability:read,write");
      router.get("/can", async () => ({ read: await Token.can("read"), write: await Token.can("write") })).middleware("auth:web,api");
      router.get("/tokens", async request => ({ names: (await Token.for(await request.user())).map(token => token.id) })).middleware("auth:api");
      router.delete("/tokens/{id}", async (request, params) => ({ revoked: await Token.revoke(await request.user(), Number(params.id)) })).middleware("auth:api");
      router.delete("/tokens", async request => ({ revoked: await Token.revokeAll(await request.user()) })).middleware("auth:api");
    });

    const browser = await createTestClient(app);
    const api = await createTestClient(app);
    const bearer = (plain, options = {}) => ({ headers: { authorization: `Bearer ${plain}`, ...options.headers } });
    const issue = async (user, body = {}) => {
      await browser.withoutCookies().getJson("/csrf");

      return (await browser.postJson(`/issue/${user.id}`, body)).json();
    };

    try {
      const phone = await issue(ama);
      const row = await db.table("coven_tokens").where("id", phone.id).first();

      check("MySQL: a token is the row's id, `|` and a 43-letter secret; only the secret's SHA-256 is kept, with the user, the name and `*`", /^\d+\|[A-Za-z0-9_-]{43}$/.test(phone.plain) && phone.plain.startsWith(`${phone.id}|`)
        && row.token.length == 64 && !phone.plain.includes(row.token) && row.user_id == ama.id && row.name == "phone" && row.abilities == "[\"*\"]" && row.last_used_at === null && row.expires_at === null);

      const signedIn = await api.withoutCookies().getJson("/me", bearer(phone.plain));

      check("MySQL: Authorization: Bearer signs the client in — request.user() and the token — with no session and no cookie", signedIn.status == 200 && signedIn.json("email") == "ama@example.test" && signedIn.json("token") == "phone" && signedIn.json("session") === false
        && Object.keys(api.cookies()).length == 0);
      check("MySQL: …none of it for no header, a made-up token, one that isn't the format, or the right id with another secret", (await api.getJson("/me")).status == 401
        && (await api.getJson("/me", bearer("nonsense"))).status == 401
        && (await api.getJson("/me", bearer("1|short"))).status == 401
        && (await api.getJson("/me", bearer(`${phone.id}|${"x".repeat(43)}`))).status == 401
        && (await api.getJson("/me", bearer(`999999|${phone.plain.split("|")[1]}`))).status == 401);
      check("MySQL: …nor is a Basic or empty Authorization one", (await api.getJson("/me", { headers: { authorization: "Basic YTpi" } })).status == 401 && (await api.getJson("/me", { headers: { authorization: "Bearer " } })).status == 401);

      const lastUsed = (await db.table("coven_tokens").where("id", phone.id).first()).last_used_at;

      await api.getJson("/me", bearer(phone.plain));
      check("MySQL: last_used_at is written on first use, and not again within the minute", lastUsed !== null && (await db.table("coven_tokens").where("id", phone.id).first()).last_used_at === lastUsed);

      await db.table("coven_tokens").where("id", phone.id).update({ last_used_at: "2020-01-01 00:00:00" });
      await api.getJson("/me", bearer(phone.plain));
      check("MySQL: …but again when a minute has passed", (await db.table("coven_tokens").where("id", phone.id).first()).last_used_at != "2020-01-01 00:00:00");

      // CSRF and sessions.
      const forged = await api.withoutCookies().postJson("/echo", {});
      const tokenPost = await api.withoutCookies().postJson("/echo", {}, bearer(phone.plain));

      check("MySQL: a POST with a token and no cookie needs no CSRF token and has no session; a POST with neither is a 419", forged.status == 419 && tokenPost.status == 200 && tokenPost.json("session") === false && Object.keys(api.cookies()).length == 0);

      await browser.withoutCookies().getJson("/csrf");

      const withCookie = await api.withoutCookies().withCookie("coven_session", "A".repeat(40)).postJson("/echo", {}, bearer(phone.plain));

      check("MySQL: …but one that has a session cookie too is a browser's: a session, and the CSRF token asked for (419)", withCookie.status == 419);

      // Abilities.
      const reader = await issue(ama, { abilities: "read" });
      const writer = await issue(ama, { abilities: "read,write" });
      const status = async (path, plain) => (await api.withoutCookies().getJson(path, bearer(plain))).status;

      check("MySQL: abilities: a token that may read reaches /read, not /write (403, Invalid ability provided.); `*` reaches both", await status("/read", reader.plain) == 200 && await status("/write", reader.plain) == 403
        && (await api.getJson("/write", bearer(reader.plain))).json("message") == "Invalid ability provided." && await status("/write", writer.plain) == 200 && await status("/read", phone.plain) == 200 && await status("/write", phone.plain) == 200);
      check("MySQL: `ability:read,write` takes any one of them; `abilities:` all", await status("/any", reader.plain) == 200 && await status("/any", writer.plain) == 200);
      check("MySQL: Token.can() answers for the token", (await api.getJson("/can", bearer(reader.plain))).json("read") === true && (await api.getJson("/can", bearer(reader.plain))).json("write") === false);

      // A session is the app's own page, and may do anything.
      await browser.withoutCookies().getJson("/csrf");
      await browser.postJson(`/session-login/${kofi.id}`, {});

      check("MySQL: auth:web,api — a session's request is signed in (and may do anything, abilities too); a token's, by the token; the guard that found them is the one in use",
        (await browser.getJson("/either")).json("email") == "kofi@example.test" && (await browser.getJson("/write")).status == 200 && (await browser.getJson("/can")).json("write") === true
        && (await api.withoutCookies().getJson("/either", bearer(reader.plain))).json("email") == "ama@example.test" && (await browser.getJson("/me")).status == 401);

      // Ending.
      const brief = await issue(ama, { minutes: 5 });
      const tomorrow = Date.now() + 24 * 3600_000;

      Date.now = () => tomorrow;

      const expired = await status("/me", brief.plain);

      Date.now = realNow;
      check("MySQL: a token ends at its expiresAt (401), and not before it", await status("/me", brief.plain) == 200 && expired == 401);

      const young = await issue(ama);
      const later = Date.now() + 31 * 60_000;

      check("MySQL: the guard's own `expire` counts from when the token was made, whatever the token says", await status("/short", young.plain) == 200 && (Date.now = () => later, await status("/short", young.plain)) == 401 && (Date.now = realNow, await status("/me", young.plain)) == 200);

      // Taking back.
      const others = await issue(kofi);
      const listed = (await api.getJson("/tokens", bearer(phone.plain))).json("names");

      check("MySQL: Token.for() lists the user's tokens, the newest first, and not another's", listed.includes(phone.id) && listed.includes(reader.id) && !listed.includes(others.id) && listed[0] > listed.at(-1));
      check("MySQL: Token.revoke() takes back one of the user's — not another's — and it signs no one in", (await api.deleteJson(`/tokens/${others.id}`, undefined, bearer(phone.plain))).json("revoked") === false && await status("/me", others.plain) == 200
        && (await api.deleteJson(`/tokens/${reader.id}`, undefined, bearer(phone.plain))).json("revoked") === true && await status("/me", reader.plain) == 401);
      check("MySQL: Token.revokeAll() takes back all of the user's, the one in use too", (await api.deleteJson("/tokens", undefined, bearer(phone.plain))).json("revoked") >= 2 && await status("/me", phone.plain) == 401 && await status("/me", writer.plain) == 401
        && await status("/me", others.plain) == 200);

      // Housekeeping.
      await db.table("coven_tokens").insert({ user_id: ama.id, name: "old", token: "0".repeat(64), abilities: "[]", expires_at: "2020-01-01 00:00:00", created_at: "2019-01-01 00:00:00" });

      const repository = new AccessTokenRepository(db.connection(), "coven_tokens");

      check("MySQL: deleteExpired() deletes the ended tokens and keeps the rest", await repository.deleteExpired() == 1 && await db.table("coven_tokens").where("name", "old").count() == 0 && await db.table("coven_tokens").where("id", others.id).exists());

      // No token guard.
      const unconfigured = new Application({ providers: [RoutingServiceProvider, DatabaseServiceProvider, AuthServiceProvider], config: { ...config, auth: { ...config.auth, guards: { web: config.auth.guards.web } } } });
      const only = await createTestClient(unconfigured);

      Route.get("/no-token-guard", async () => ({ error: await Token.current().then(() => null, error => error.message) }));

      const said = (await only.getJson("/no-token-guard")).json("error");

      check("an app with no token guard: Token says to add one", typeof said == "string" && said.startsWith("There's no token guard in config/auth.ts"), said);
      await only.close();
    } finally {
      Date.now = realNow;
      // Through this app's own connection, not the Schema facade, which is the last app made (the one with no token guard).
      await db.connection().schema().dropIfExists("coven_tokens");
      await db.connection().schema().dropIfExists("coven_token_users");
      await browser.close();
      await api.close();
      await db.disconnect();
    }
  } finally {
    console.error = silence;
  }
}

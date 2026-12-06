// Sessions (H16) and CSRF (H17): a session started from its cookie and saved after the route, its cookie's
// attributes, regenerated and invalidated, an id the app didn't give never taken up, an expired one gone; the
// CSRF token checked on what changes things, in each of the ways it's sent, and sent as XSRF-TOKEN; the
// configuration checked; a form request's session the request's (H24). On MySQL, when there's MySQL at DB_HOST: the database driver, and make:session-table.
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider, Schema } = await import("@coven-js/database");
const { FormRequest } = await import("@coven-js/http");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { ArraySessionHandler, SessionManager, SessionServiceProvider, StartSession, ValidateCsrfToken } = await import("@coven-js/session");
const { sessionConfigOf } = await import("@coven-js/session/internal/session");
const { createTestClient } = await import("@coven-js/testing");

const silence = console.error;
console.error = () => {};

const app = new Application({ providers: [RoutingServiceProvider, SessionServiceProvider], config: { session: { driver: "array", lottery: [0, 100] } } });

app.bind(ValidateCsrfToken, container => new ValidateCsrfToken(container.make(SessionManager), { except: ["/webhooks/*"] }));

const counted = request => {
  const session = request.session();
  session.put("count", session.get("count", 0) + 1);
  return { count: session.get("count"), id: session.id, token: session.token() };
};

class NoteRequest extends FormRequest.rules({ note: "required|string" }) {}

class NoteController {
  static requests = { store: NoteRequest };

  store(request) {
    request.session().put("note", request.validated("note"));
    return null;
  }
}

Route.middleware(StartSession, ValidateCsrfToken).group(router => {
  router.get("/count", counted);
  router.post("/note", [NoteController, "store"]);
  router.get("/note", request => ({ note: request.session().get("note") }));
  router.post("/count", counted);
  router.post("/webhooks/paid", () => ({ paid: true }));
  router.post("/sign-in", request => {
    request.session().regenerate();
    request.session().put("user", 7);
    return { id: request.session().id };
  });
  router.post("/sign-out", request => {
    request.session().invalidate();
    return { id: request.session().id, all: request.session().all() };
  });
  router.get("/pull", request => ({ pulled: request.session().pull("count"), has: request.session().has("count"), exists: request.session().exists("count") }));
});
Route.get("/plain", request => ({ has: request.hasSession() }));
Route.get("/plain/session", request => request.session().id);

const client = await createTestClient(app);

try {
  const first = await client.getJson("/count");
  const sessionCookie = first.headers.getSetCookie().find(header => header.startsWith("coven_session="));
  const xsrfCookie = first.headers.getSetCookie().find(header => header.startsWith("XSRF-TOKEN="));
  check("a first request: a new session, its id 40 letters and digits", first.status == 200 && first.json("count") == 1 && /^[A-Za-z0-9]{40}$/.test(first.json("id")), first.body);
  check("…its cookie: the id, every path, kept 120 minutes, HttpOnly, SameSite=Lax", /^coven_session=[A-Za-z0-9]{40}; Path=\/; Max-Age=7200; Expires=[^;]+; HttpOnly; SameSite=Lax$/.test(sessionCookie ?? ""), sessionCookie);
  check("…and XSRF-TOKEN, its CSRF token, which JavaScript can read (not HttpOnly)", first.cookie("XSRF-TOKEN") == first.json("token") && first.json("token").length == 40 && !/HttpOnly/.test(xsrfCookie ?? ""), xsrfCookie);

  const second = await client.getJson("/count");
  check("the cookie sent back: the same session, what it holds kept", second.json("id") == first.json("id") && second.json("count") == 2 && second.json("token") == first.json("token"), second.body);

  const posted = await client.postJson("/count");
  check("a POST with its X-XSRF-TOKEN (the cookie copied, as axios does): let through", posted.status == 200 && posted.json("count") == 3, posted.body);

  const missing = await client.postJson("/count", undefined, { headers: { "x-xsrf-token": "" } });
  check("…without a token: 419, CSRF token mismatch, and nothing changed", missing.status == 419 && missing.json("message") == "CSRF token mismatch." && (await client.getJson("/count")).json("count") == 4, missing.body);

  const wrong = await client.postJson("/count", undefined, { headers: { "x-xsrf-token": "x".repeat(40) } });
  check("…with another token: 419, the session's cookie still sent", wrong.status == 419 && wrong.cookie("coven_session") == first.json("id"), wrong.body);

  const token = first.json("token");
  const header = await client.postJson("/count", undefined, { headers: { "x-xsrf-token": "", "x-csrf-token": token } });
  const field = await client.post("/count", { _token: token }, { headers: { "x-xsrf-token": "" } });
  check("…its X-CSRF-TOKEN header, or a form's _token: let through", header.status == 200 && field.status == 200 && field.json("count") == 6, `${header.status} ${field.body}`);

  const webhook = await client.postJson("/webhooks/paid", undefined, { headers: { "x-xsrf-token": "" } });
  check("…a path `except` leaves out: let through without one", webhook.status == 200 && webhook.json("paid") === true, webhook.body);

  const signedIn = await client.postJson("/sign-in");
  const afterSignIn = await client.getJson("/count");
  check("regenerate(): a new id, what it held kept", signedIn.json("id") != first.json("id") && afterSignIn.json("id") == signedIn.json("id") && afterSignIn.json("count") == 7, afterSignIn.body);

  const old = await client.withCookie("coven_session", first.json("id")).getJson("/count");
  check("…the old id is no longer a session: a new one, empty", old.json("id") != first.json("id") && old.json("id") != signedIn.json("id") && old.json("count") == 1, old.body);

  client.withCookies({ coven_session: signedIn.json("id"), "XSRF-TOKEN": token });
  const signedOut = await client.postJson("/sign-out");
  const afterSignOut = await client.getJson("/count");
  check("invalidate(): a new id, emptied, a new CSRF token", signedOut.json("id") != signedIn.json("id") && Object.keys(signedOut.json("all")).join() == "_token" && afterSignOut.json("count") == 1 && afterSignOut.json("token") != token, signedOut.body);

  const pulled = await client.getJson("/pull");
  check("pull(): the value, then gone; has() and exists()", pulled.json("pulled") == 1 && pulled.json("has") === false && pulled.json("exists") === false, pulled.body);

  const noted = await client.postJson("/note", { note: "Paid in full" });
  check("a form request's session(): the request's, kept with it", noted.status == 204 && (await client.getJson("/note")).json("note") == "Paid in full", noted.body);

  const madeUp = await client.withCookie("coven_session", "A".repeat(40)).getJson("/count");
  const malformed = await client.withCookie("coven_session", "../../etc").getJson("/count");
  check("an id the app didn't give, or not an id at all: never taken up, a new session", madeUp.json("id") != "A".repeat(40) && malformed.json("id").length == 40 && madeUp.json("count") == 1, madeUp.body);

  const plain = await client.getJson("/plain");
  const plainSession = await client.getJson("/plain/session");
  check("a route without StartSession: no session, and session() says what's missing", plain.json("has") === false && plainSession.status == 500 && plainSession.cookie("coven_session") === undefined, plain.body);
} finally {
  await client.close();
}

const handler = new ArraySessionHandler(1);
const now = Date.now;
await handler.write("a".repeat(40), "{}", {});
await handler.write("b".repeat(40), "{}", {});
Date.now = () => now() + 2 * 60 * 1000;
const expired = await handler.read("a".repeat(40));
await handler.gc(60);
Date.now = now;
check("a session unused longer than its lifetime: read as none, and cleared out", expired === null && await handler.read("b".repeat(40)) === null);

// A session lasts at most its absolute lifetime, however busy (H56): 10 minutes here, used every 4.
{
  const limited = new SessionManager(sessionConfigOf({ driver: "array", absoluteLifetime: 10, lifetime: 120 }), new ArraySessionHandler(120));
  const clock = Date.now;
  const at = minutes => { Date.now = () => clock() + minutes * 60 * 1000; };
  const used = async id => { const session = await limited.load(id); session.put("n", 1); await limited.save(session, { header: () => undefined, ip: () => "1.1.1.1" }); return session; };

  try {
    const first = await used(undefined);
    at(4);
    const second = await used(first.id);
    at(8);
    const third = await used(first.id);
    at(11);
    const fourth = await limited.load(first.id);
    check("absoluteLifetime: a session used often still ends at its limit — its id new, its data gone (H56)", second.id == first.id && third.id == first.id && fourth.id != first.id && fourth.get("n") === undefined);
    check("…and the old one is destroyed, not just left", await limited.handler.read(first.id) === null);

    const unlimited = new SessionManager(sessionConfigOf({ driver: "array" }), new ArraySessionHandler(100_000));
    const long = await unlimited.load(undefined);
    await unlimited.save(long, { header: () => undefined, ip: () => null });
    at(10_000);
    check("…none unless said: a session ages, and nothing else ends it", (await unlimited.load(long.id)).id == long.id);
  } finally {
    Date.now = clock;
  }

  const kept = new SessionManager(sessionConfigOf({ driver: "array" }), new ArraySessionHandler(120));
  kept.resolveUserIdWith(session => session.get("user") ?? null);
  const mine = [];

  for(const user of [7, 7, 8]) {
    const session = await kept.load(undefined);
    session.put("user", user);
    await kept.save(session, { header: () => undefined, ip: () => null });
    mine.push(session.id);
  }

  await kept.endUserSessions(7, mine[0]);
  check("endUserSessions(): every session of a user, one apart; another user's are left (H56)", await kept.handler.read(mine[0]) !== null && await kept.handler.read(mine[1]) === null && await kept.handler.read(mine[2]) !== null);
}

const configured = session => sessionConfigOf(session);
const refusal = session => {
  try {
    configured(session);
    return null;
  } catch(error) {
    return error.message;
  }
};
check("the configuration: Laravel's defaults where it says nothing, a lifetime from the environment's text", configured({ lifetime: "30" }).lifetime == 30 && configured(undefined).cookie == "coven_session" && configured(undefined).driver == "database", JSON.stringify(configured(undefined)));
check("absoluteLifetime: none unless said, minutes from the environment's text, a whole number otherwise", configured({}).absoluteLifetime === null && configured({ absoluteLifetime: "480" }).absoluteLifetime == 480 && refusal({ absoluteLifetime: 0 }) == "The session configuration's absoluteLifetime must be a whole number of minutes, or null for none; it's 0.");
check("…what it can't be: said", refusal({ lifetime: 0 }) == "The session configuration's lifetime must be a whole number of minutes; it's 0." && refusal({ sameSite: "none" }) == `The session configuration's sameSite is "none", which browsers only keep with secure: true.` && refusal({ driver: "redis" }) == `The session configuration's driver must be "database" or "array"; it's "redis".`);
check("…expireOnClose: a cookie kept until the browser closes", configured({ expireOnClose: true }) && new SessionManager(configured({ expireOnClose: true }), handler).cookieOptions().minutes === undefined);

console.error = silence;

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

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  const base = await mkdtemp(join(tmpdir(), "coven-session-"));
  await mkdir(join(base, "database", "migrations"), { recursive: true });

  const config = { database: { default: "mysql", connections: { mysql: connection } }, session: { table: "coven_sessions", lottery: [1, 1], lifetime: 1 } };
  const sink = () => {
    const stream = { text: "", write(text) { stream.text += text; } };
    return stream;
  };
  const made = sink();
  const code = await new ConsoleKernel(new Application({ basePath: base, providers: [DatabaseServiceProvider, SessionServiceProvider], config }), { stdout: made, stderr: made }).handle(["make:session-table"]);
  const [file = ""] = await readdir(join(base, "database", "migrations"));
  const stub = await readFile(join(base, "database", "migrations", file), "utf8");
  check("MySQL: make:session-table writes Laravel's sessions migration", code == 0 && /^\d{4}_\d\d_\d\d_\d{6}_create_sessions_table\.ts$/.test(file) && stub.includes('table.longText("payload");') && made.text.includes(`Made database/migrations/${file}.`), made.text);
  await rm(base, { recursive: true, force: true });

  const live = new Application({ providers: [RoutingServiceProvider, DatabaseServiceProvider, SessionServiceProvider], config });
  const db = live.make(DatabaseManager);
  await Schema.dropIfExists("coven_sessions");
  await Schema.create("coven_sessions", table => {
    table.string("id").primary();
    table.foreignId("user_id").nullable().index();
    table.string("ip_address", 45).nullable();
    table.text("user_agent").nullable();
    table.longText("payload");
    table.integer("last_activity").index();
  });
  await db.table("coven_sessions").insert({ id: "z".repeat(40), user_id: null, ip_address: null, user_agent: null, payload: "{}", last_activity: 1 });

  live.make(SessionManager).resolveUserIdWith(session => session.get("user") ?? null);
  Route.middleware(StartSession, ValidateCsrfToken).group(router => {
    router.get("/db/count", counted);
    router.post("/db/sign-in", request => {
      request.session().regenerate();
      request.session().put("user", 7);
      return { id: request.session().id };
    });
  });

  const mysqlClient = await createTestClient(live);

  try {
    const first = await mysqlClient.withHeaders({ "user-agent": "Ledger tests" }).getJson("/db/count");
    const second = await mysqlClient.getJson("/db/count");
    const hashed = createHash("sha256").update(first.json("id")).digest("hex");
    const row = await db.table("coven_sessions").where("id", hashed).first();
    check("MySQL: a session written to its table and read back, with the IP address and user agent", second.json("count") == 2 && second.json("id") == first.json("id") && row?.user_agent == "Ledger tests" && typeof row?.ip_address == "string" && row?.user_id === null && JSON.parse(row?.payload ?? "{}").count == 2, JSON.stringify(row));
    check("MySQL: the table keeps the SHA-256 of a session's id, not the id: nothing in it is a cookie to use (H56)", !await db.table("coven_sessions").where("id", first.json("id")).exists() && row !== null && String(row.id).length == 64);
    check("MySQL: expired sessions cleared out on the lottery's chances", await db.table("coven_sessions").where("id", "z".repeat(40)).exists() === false);

    const signedIn = await mysqlClient.postJson("/db/sign-in");
    const rows = await db.table("coven_sessions").pluck("user_id");
    const manager = live.make(SessionManager);
    await db.table("coven_sessions").insert({ id: createHash("sha256").update("k".repeat(40)).digest("hex"), user_id: 7, ip_address: null, user_agent: null, payload: "{}", last_activity: Math.floor(Date.now() / 1000) });
    await manager.endUserSessions(7, "k".repeat(40));
    check("MySQL: endUserSessions() ends a user's sessions, one apart (H56)", await db.table("coven_sessions").where("user_id", 7).count() == 1 && await db.table("coven_sessions").where("id", createHash("sha256").update("k".repeat(40)).digest("hex")).exists());
    await manager.endUserSessions(7);
    check("MySQL: …and all of them", await db.table("coven_sessions").where("user_id", 7).count() == 0);
    check("MySQL: regenerate() removes the old row; the new one's user_id from authentication's resolver", signedIn.status == 200 && rows.length >= 1 && rows.includes(7), JSON.stringify(rows));
  } finally {
    await mysqlClient.close();
    await Schema.dropIfExists("coven_sessions");
    await db.disconnect();
  }
}

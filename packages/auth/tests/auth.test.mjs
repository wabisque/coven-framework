// Authentication (H20), on a fake users table and sessions in memory: signing in by the credentials (a wrong
// email and a wrong password refused alike, a password hashed at an old cost hashed again), the session given a
// new id and the user's key; request.user() and Auth's, read once a request; the auth, guest and verified
// middleware; a session signed out once its password changes; signing out; the throttle middleware counting a
// signed-in user by their key; the sessions table's user_id; the configuration.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, Model } = await import("@coven-js/database");
const { Hash } = await import("@coven-js/hashing");
const { Response } = await import("@coven-js/http");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { SessionManager, SessionServiceProvider, StartSession, ArraySessionHandler } = await import("@coven-js/session");
const { CacheServiceProvider } = await import("@coven-js/cache");
const { Auth, AuthenticationError, AuthServiceProvider, ModelUserProvider, auth } = await import("@coven-js/auth");
const { request: currentRequest, Request } = await import("@coven-js/http");
const { app: appHelper } = await import("@coven-js/foundation");
const { Config } = await import("@coven-js/config");
const { authConfigOf } = await import("@coven-js/auth/internal/auth");
const { createTestClient } = await import("@coven-js/testing");

const silence = console.error;
console.error = () => {};

Hash.configure({ cost: 10 });
const users = [
  { id: 1, email: "ama@mensah.test", name: "Ama", password: await Hash.make("password"), email_verified_at: "2026-11-01 09:00:00" },
  { id: 2, email: "kofi@mensah.test", name: "Kofi", password: await Hash.make("secret"), email_verified_at: null },
  { id: 3, email: "esi@mensah.test", name: "Esi", password: null, password_hash: await Hash.make("hunter2"), email_verified_at: null },
];
Hash.configure({ cost: 11 });

// A users table, as MySQL would answer the model's queries: each `where` an equality, an update by id.
const log = [];
const fake = () => ({
  async query(sql, bindings) {
    log.push(sql);
    const wheres = [...sql.matchAll(/`(\w+)` = \?/g)].map(match => match[1]);

    if(sql.startsWith("select")) {
      const found = users.filter(user => wheres.every((column, index) => String(user[column]) == String(bindings[index])));
      return { rows: found.slice(0, 1).map(user => ({ ...user })) };
    }

    if(sql.startsWith("update")) {
      const [set, where] = sql.split(" where ");
      const columns = [...set.matchAll(/`(\w+)` = \?/g)].map(match => match[1]);
      const user = users.find(each => each.id == bindings.at(-1));
      columns.forEach((column, index) => user[column] = bindings[index]);
      return { write: { affectedRows: where ? 1 : 0, insertId: 0 } };
    }

    return { rows: [] };
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});

class User extends Model.table("users", { hidden: ["password"], timestamps: false }) {}
// Another model over the same fake table, whose hash is in `password_hash`.
class Staff extends Model.table("users", { hidden: ["password_hash"], timestamps: false }) {}

const written = [];
const handler = new ArraySessionHandler(120);
const recording = { read: id => handler.read(id), write: (id, payload, meta) => (written.push(meta.userId), handler.write(id, payload, meta)), destroy: id => handler.destroy(id), gc: lifetime => handler.gc(lifetime) };

const config = {
  auth: { defaults: { guard: "web" }, guards: { web: { driver: "session", provider: "users" }, staff: { driver: "session", provider: "staff" } }, providers: { users: { driver: "model", model: User }, staff: { driver: "model", model: Staff, passwordColumn: "password_hash" } } },
  session: { driver: "array" },
  cache: { default: "array", stores: { array: { driver: "array" } } },
  database: { default: "fake", connections: { fake: { driver: "mysql", host: "h", port: 1, database: "d", username: "u", password: "" } } },
};
const app = new Application({ providers: [RoutingServiceProvider, DatabaseServiceProvider, SessionServiceProvider, CacheServiceProvider, AuthServiceProvider], config });
app.instance(DatabaseManager, new DatabaseManager(config.database, { driver: fake }));
const manager = new SessionManager({ ...app.make(SessionManager).config }, recording);
app.instance(SessionManager, manager);

Route.middleware(StartSession).group(router => {
  router.post("/login", async request => {
    const signedIn = await Auth.attempt({ email: request.string("email"), password: request.string("password") });
    return signedIn ? { user: await request.user() } : Response.json({ message: "These credentials do not match our records." }, 422);
  });
  router.post("/login/{id}", async (request, { id }) => ({ user: (await Auth.loginUsingId(Number(id)))?.email ?? null }));
  router.post("/logout", async request => {
    await Auth.logout();
    request.session().invalidate();
    return null;
  });
  router.get("/whoami", async request => {
    const before = log.length;
    const [first, second] = await Promise.all([request.user(), Auth.user()]);
    return { email: first?.email ?? null, same: first === second, queries: log.length - before };
  });
  router.post("/staff/login", async request => ({ signedIn: await Auth.guard("staff").attempt({ email: request.string("email"), password: request.string("password") }) }));
  router.get("/staff/me", async () => ({ email: (await Auth.guard("staff").user())?.email ?? null }));
  router.get("/me", async request => ({ id: await Auth.id(), email: (await request.user())?.email, check: await Auth.check(), guest: await Auth.guest() })).middleware("auth");
  router.get("/helpers", async request => ({ same: currentRequest() === request || currentRequest() instanceof Request, key: currentRequest("page", 1), id: await auth().id(), check: await auth().check(), guest: await auth().guest(), named: (await auth("web").id()) ?? null }));
  router.get("/web", async () => ({ ok: true })).middleware("auth:web");
  router.get("/register", () => ({ ok: true })).middleware("guest");
  router.get("/books", () => ({ ok: true })).middleware("auth", "verified");
  router.get("/limited", () => ({ ok: true })).middleware("throttle:2,1");
});

const client = await createTestClient(app);

try {
  const anonymous = await client.getJson("/me");
  check("auth: no one signed in, 401 Unauthenticated.", anonymous.status == 401 && anonymous.body == '{"message":"Unauthenticated."}', anonymous.body);
  check("…request.user() and Auth.user(): null", (await client.getJson("/whoami")).json("email") === null);

  const wrongPassword = await client.postJson("/login", { email: "ama@mensah.test", password: "nope" });
  const wrongEmail = await client.postJson("/login", { email: "nobody@ledger.test", password: "password" });
  check("Auth.attempt(): a wrong password, and an email no one has, refused alike", wrongPassword.status == 422 && wrongEmail.status == 422 && (await client.getJson("/me")).status == 401);

  const before = (await client.getJson("/whoami")).cookie("coven_session");
  const signedIn = await client.postJson("/login", { email: "ama@mensah.test", password: "password" });
  check("…the right ones: signed in, the user as JSON without the password", signedIn.status == 200 && signedIn.json("user.email") == "ama@mensah.test" && signedIn.json("user.password") === undefined, signedIn.body);
  check("…the session given a new id", signedIn.cookie("coven_session") != before && signedIn.cookie("coven_session")?.length == 40);
  check("…a password hashed at an old cost hashed again (rehashOnLogin)", Hash.needsRehash(users[0].password) === false && users[0].password.includes("ln=11"), users[0].password);

  const me = await client.getJson("/me");
  check("auth: let through; Auth.id(), Auth.check(), Auth.guest() and request.user()", me.status == 200 && me.json("id") == 1 && me.json("email") == "ama@mensah.test" && me.json("check") === true && me.json("guest") === false, me.body);
  const helpers = await client.getJson("/helpers?page=3");
  check("helpers (H50): request() is the request being answered, request(key, fallback) its input; auth() the default guard, auth(name) another — as Auth's", helpers.json("same") === true && helpers.json("key") == "3" && helpers.json("id") == 1 && helpers.json("check") === true && helpers.json("guest") === false && helpers.json("named") == 1, helpers.body);
  check("…app(): the application, or what it makes; request() and auth() outside a request: said", appHelper() === app && appHelper(Config) === app.make(Config) && (() => { try { currentRequest(); } catch(error) { return error.message.startsWith("request() answers for the request being answered"); } })() && (() => { try { auth(); } catch(error) { return error.message.startsWith("Auth answers"); } })());
  const whoami = await client.getJson("/whoami");
  check("…the user read once a request, request.user() and Auth.user() the same model", whoami.json("same") === true && whoami.json("queries") == 1, whoami.body);
  check("…auth:web, a guard named", (await client.getJson("/web")).status == 200);
  check("the sessions table's user_id: the signed-in user's key", written.at(-1) == 1, written.join());

  const guestOnly = await client.getJson("/register");
  check("guest: a signed-in user refused, 409", guestOnly.status == 409 && guestOnly.json("message") == "You're already signed in.", guestOnly.body);
  check("verified: a confirmed email let through", (await client.getJson("/books")).status == 200);

  const kofi = await client.postJson("/login/2");
  const unverified = await client.getJson("/books");
  check("Auth.loginUsingId(); verified: an unconfirmed email 403", kofi.json("user") == "kofi@mensah.test" && unverified.status == 403 && unverified.json("message") == "Your email address is not verified.", unverified.body);

  // The throttle middleware counts each signed-in user apart, wherever they are.
  const kofiLimited = [(await client.getJson("/limited")).status, (await client.getJson("/limited")).status, (await client.getJson("/limited")).status];
  await client.postJson("/login/1");
  const amaLimited = (await client.getJson("/limited")).status;
  check("throttle: a signed-in user counted by their key, apart from another at the same address", kofiLimited.join() == "200,200,429" && amaLimited == 200, `${kofiLimited} ${amaLimited}`);

  const beforeChange = client.cookies().coven_session;
  users[0].password = await Hash.make("changed elsewhere");
  const afterChange = await client.getJson("/me");
  check("a password changed since signing in: the session signed out and emptied, with a new id", afterChange.status == 401 && afterChange.cookie("coven_session") != beforeChange, afterChange.body);
  check("…and request.user() null for it", (await client.getJson("/whoami")).json("email") === null);

  await client.postJson("/login", { email: "ama@mensah.test", password: "changed elsewhere" });
  const signedOut = await client.postJson("/logout");
  check("Auth.logout(): signed out", signedOut.status == 204 && (await client.getJson("/me")).status == 401 && (await client.getJson("/register")).status == 200);
} finally {
  await client.close();
}

// A provider's passwordColumn: the hash is read from `password_hash`, not `password` (which this user hasn't).
const staffClient = await createTestClient(app);

try {
  const wrong = await staffClient.postJson("/staff/login", { email: "esi@mensah.test", password: "nope" });
  const right = await staffClient.postJson("/staff/login", { email: "esi@mensah.test", password: "hunter2" });
  check("passwordColumn: the right password for `password_hash` signs in, a wrong one doesn't", wrong.json("signedIn") === false && right.json("signedIn") === true, `${wrong.body} ${right.body}`);
  check("…the hash made at an old cost hashed again, into `password_hash`", Hash.needsRehash(users[2].password_hash) === false && users[2].password_hash.includes("ln=11") && users[2].password === null, JSON.stringify(users[2]));
  check("…the session survives the next request: its fingerprint is of `password_hash`", (await staffClient.getJson("/staff/me")).json("email") == "esi@mensah.test");

  users[2].password_hash = await Hash.make("changed");
  check("…and is signed out once `password_hash` changes", (await staffClient.getJson("/staff/me")).json("email") === null);
  check("…a user with a hash only in `password` isn't signed in through the other column", (await staffClient.postJson("/staff/login", { email: "ama@mensah.test", password: "changed elsewhere" })).json("signedIn") === false);
} finally {
  await staffClient.close();
}

let outside = null;
try {
  await Auth.user();
} catch(error) {
  outside = error.message;
}
// A user a global scope hides (an account disabled, H55) is no one to the guard, so their sessions end with no more than the scope: the provider reads through the model's queries.
{
  class Enabled { apply(query) { query.where("disabled", 0); } }
  class Gated extends Model.table("users", { timestamps: false, scopedBy: [Enabled] }) {}
  const gated = new ModelUserProvider(Gated);
  users[1].disabled = 0;
  const present = await gated.retrieveById(users[1].id);
  users[1].disabled = 1;
  const hidden = await gated.retrieveById(users[1].id);
  delete users[1].disabled;
  check("an account a global scope hides isn't found by the guard's provider: its sessions end (H56)", present?.id == users[1].id && hidden === null);
}

check("Auth outside a request: an error saying so", outside == "Auth answers for the request being answered, and there's none here: use it in a route, a controller or middleware.");

const plain = new Application({ providers: [RoutingServiceProvider] });
Route.get("/user", async request => ({ user: await request.user() }));
const plainClient = await createTestClient(plain);
check("request.user() in an app without authentication: null", (await plainClient.getJson("/user")).json("user") === null);
await plainClient.close();

const error = new AuthenticationError(["web"]);
check("AuthenticationError: 401, Unauthenticated., the guards", error.httpStatus == 401 && error.message == "Unauthenticated." && error.guards[0] == "web" && error instanceof Error);

const refusal = value => {
  try {
    authConfigOf(value);
    return null;
  } catch(error) {
    return error.message;
  }
};
check("the configuration: what it can't be, said", refusal(undefined) == "The auth configuration is missing: add config/auth.ts, exporting its guards and providers." && refusal({ ...config.auth, providers: { users: { driver: "model", model: class {} } } }) == "The auth configuration's providers.users.model must be a model class, as User." && refusal({ ...config.auth, guards: { web: { driver: "session", provider: "admins" } } }) == "The auth configuration's guards.web.provider must name one of its providers (users, staff)." && refusal({ ...config.auth, defaults: { guard: "api" } }) == "The auth configuration's defaults.guard must name one of its guards (web, staff).");
check("…passwordColumn: \"password\" unless said, or a column's name", authConfigOf(config.auth).providers.users.passwordColumn == "password" && authConfigOf(config.auth).providers.staff.passwordColumn == "password_hash" && refusal({ ...config.auth, providers: { users: { driver: "model", model: User, passwordColumn: "" } } }) == "The auth configuration's providers.users.passwordColumn must name the column holding the password hash (\"password\").");
check("…rehashOnLogin on unless said", authConfigOf(config.auth).rehashOnLogin === true);

console.error = silence;

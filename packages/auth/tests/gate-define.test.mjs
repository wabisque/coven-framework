// Gate.define() and the `can` middleware (H71): an ability on no model, given the user and what it's asked with, answering true, false or an AuthorisationResponse — asked by name through allows(), denies(),
// inspect() and authorise(), refused for a guest without being called, after before() and never hiding a name that was never defined; defined once; a policy's own method winning for a model that has it;
// shared by forUser(); and as a route's `.can()` (the `can` alias): 403 in its words, 401 for no one, the strings it's asked with. (In its own file: what's defined on an app's gate stays.)
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, Model } = await import("@coven-js/database");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { SessionServiceProvider, StartSession } = await import("@coven-js/session");
const { Auth, AuthorisationError, AuthorisationGate, AuthorisationResponse, AuthServiceProvider, Gate, Policy } = await import("@coven-js/auth");
const { createTestClient } = await import("@coven-js/testing");

const silence = console.error;
console.error = () => {};

class User extends Model.table("users", { timestamps: false }) {}
class Term extends Model.table("terms", { timestamps: false }) {}
class Seat extends Model.table("seats", { timestamps: false }) {}
class Desk extends Model.table("desks", { timestamps: false }) {}

class SeatPolicy extends Policy.for(Seat) {
  view() {
    return true;
  }

  // Also the name of an ability defined on no model, below: for a seat, this answers.
  archive() {
    return false;
  }
}

const rows = [{ id: 1, role: "admin", password: "hash" }, { id: 2, role: "viewer", password: "hash" }];
// A users table, as MySQL would answer the model's by-id lookup across requests.
const fake = () => ({
  async query(sql, bindings) {
    return { rows: sql.startsWith("select") ? rows.filter(row => String(row.id) == String(bindings[0])).map(row => ({ ...row })) : [] };
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});

const config = {
  auth: { defaults: { guard: "web" }, guards: { web: { driver: "session", provider: "users" } }, providers: { users: { driver: "model", model: User } } },
  session: { driver: "array" },
  database: { default: "fake", connections: { fake: { driver: "mysql", host: "h", port: 1, database: "d", username: "u", password: "" } } },
};
const app = new Application({ providers: [RoutingServiceProvider, DatabaseServiceProvider, SessionServiceProvider, AuthServiceProvider], config });
app.instance(DatabaseManager, new DatabaseManager(config.database, { driver: fake }));

const admin = new User({ id: 1, role: "admin", password: "hash" });
const viewer = new User({ id: 2, role: "viewer", password: "hash" });
const term = new Term({ id: 4, closed: false });
const closed = new Term({ id: 5, closed: true });
const seat = new Seat({ id: 3 });

const refusal = async promise => {
  try {
    await promise;
    return null;
  } catch(error) {
    return error;
  }
};
const calls = [];
// A gate of its own for each check, with the abilities defined for them.
const made = () => new AuthorisationGate({ container: app }).policies(SeatPolicy)
  .define("view-reports", user => { calls.push(["view-reports", user.id]); return user.role == "admin"; })
  .define("close-term", (user, each) => each.closed ? AuthorisationResponse.deny("The term is closed already.") : user.role == "admin")
  .define("archive", () => true)
  .define("slow", async user => { await new Promise(resolve => setTimeout(resolve, 2)); return user.id == 1; })
  .define("loose", () => "yes");

// ---------- Defined, and asked by name ----------
const gate = made();
check("an ability on no model is allowed or denied by what its function answers, for the user asked as", await gate.forUser(admin).allows("view-reports") === true && await gate.forUser(viewer).allows("view-reports") === false);
check("denies() is the other way round", await gate.forUser(viewer).denies("view-reports") === true && await gate.forUser(admin).denies("view-reports") === false);
check("an async one is awaited", await gate.forUser(admin).allows("slow") === true && await gate.forUser(viewer).allows("slow") === false);
check("anything but true is a denial (\"yes\" isn't a yes)", await gate.forUser(admin).allows("loose") === false);
check("has() says whether a name is defined", gate.has("view-reports") === true && gate.has("nope") === false);

// What it's asked with, after the user.
check("given the user and what it's asked with: a term, closed or not", await gate.forUser(admin).allows("close-term", term) === true && await gate.forUser(admin).allows("close-term", closed) === false);
const says = await gate.forUser(admin).inspect("close-term", closed);
const thrown = await refusal(gate.forUser(admin).authorise("close-term", closed));
check("an AuthorisationResponse says why: inspect() has the words and authorise() throws them as a 403", says.denied() && says.message() == "The term is closed already." && thrown instanceof AuthorisationError && thrown.message == "The term is closed already." && thrown.httpStatus === 403, thrown?.message);
const refusedPlain = await refusal(gate.forUser(viewer).authorise("view-reports"));
check("a plain false is \"This action is unauthorised.\"", refusedPlain instanceof AuthorisationError && refusedPlain.message == "This action is unauthorised.");
check("authorise() answers the response when it allows", (await gate.forUser(admin).authorise("view-reports")).allowed());

// ---------- Guests ----------
calls.length = 0;
check("a guest is denied, and the function isn't called", await gate.forUser(null).allows("view-reports") === false && calls.length == 0);

// ---------- Defined once ----------
const twice = await refusal(Promise.resolve().then(() => gate.define("view-reports", () => true)));
const notAFunction = await refusal(Promise.resolve().then(() => gate.define("odd", true)));
check("an ability is defined once: twice is an error, not the second quietly winning", twice instanceof Error && /"view-reports" is defined already/.test(twice.message), twice?.message);
check("…and it needs a function", notAFunction instanceof TypeError && /needs a function/.test(notAFunction.message), notAFunction?.message);
check("define() gives the gate back, to chain", gate.define("another", () => true) === gate);

// ---------- Never hiding a name that wasn't defined ----------
const lenient = made().before(() => true);
const unknown = await refusal(lenient.forUser(admin).allows("view-repots"));
const unknownOfModel = await refusal(lenient.forUser(admin).allows("view-repots", term));
const noMethod = await refusal(lenient.forUser(admin).allows("update", seat));
check("a name never defined is an error, though a before() callback would allow everything", unknown instanceof Error && /no ability "view-repots": define it with Gate\.define\(\)/.test(unknown.message), unknown?.message);
check("…also when asked of a model with no policy: it says how to fix it either way", unknownOfModel instanceof Error && /no policy for Term.*Gate\.define\(\)/.test(unknownOfModel.message), unknownOfModel?.message);
check("…and of a model whose policy lacks it", noMethod instanceof Error && /SeatPolicy has no ability "update".*Gate\.define\(\)/.test(noMethod.message), noMethod?.message);

// ---------- A policy's method wins; a definition for the rest ----------
check("asked of a model whose policy has a method by the name, the policy answers (a seat's archive is denied; the defined one allows)", await gate.forUser(admin).allows("archive", seat) === false && await gate.forUser(admin).allows("archive") === true);
check("a model whose policy hasn't the method, or has no policy at all, is the definition's to answer", await gate.forUser(admin).allows("close-term", term) === true && await gate.forUser(admin).allows("close-term", new Desk({ id: 1 })) === true && await gate.forUser(viewer).allows("close-term", new Desk({ id: 1 })) === false);

// ---------- Beside before() ----------
calls.length = 0;
const seen = [];
const watched = made().before((user, ability, ...args) => { seen.push([user.id, ability, args.length]); return user.id == 1 ? true : null; });
check("a before() callback is asked first, given the user, the name and what it's asked with — and `true` allows without the definition", await watched.forUser(admin).allows("view-reports") === true && calls.length == 0 && JSON.stringify(seen[0]) == JSON.stringify([1, "view-reports", 0]), JSON.stringify(seen));
check("…null leaves a viewer to the definition", await watched.forUser(viewer).allows("view-reports") === false && calls.length == 1 && JSON.stringify(seen[1]) == JSON.stringify([2, "view-reports", 0]));
check("…and it's given the term of \"close-term\"", (await watched.forUser(viewer).allows("close-term", term), seen.at(-1)[2] == 1));
const denying = made().before(() => false);
check("false denies what the definition would allow", await denying.forUser(admin).allows("archive") === false);

// ---------- Shared with forUser() ----------
const base = new AuthorisationGate({ container: app });
const asAdmin = base.forUser(admin);
base.define("late", () => true);
check("forUser() shares what's defined, those defined after it was made too", await asAdmin.allows("late") === true && base.forUser(viewer).has("late"));

// ---------- The app's Gate, and `can` on a route ----------
const seatPolicyAsked = [];
Gate.define("view-reports", user => user.role == "admin");
Gate.define("view-term", (user, year) => { seatPolicyAsked.push(year); return user.role == "admin" && year == "2026" ? true : AuthorisationResponse.deny(`${year} isn't yours to see.`); });
check("Gate.define() defines on the app's gate and gives it back; Gate.has() says so", Gate.has("view-reports") && Gate.define("on-the-gate", () => true) instanceof AuthorisationGate);

Route.middleware(StartSession).group(router => {
  router.post("/as/{who}", async (_request, { who }) => {
    await Auth.login(who == "admin" ? admin : viewer);

    return { signedIn: who };
  });
  router.get("/reports", () => ({ reports: [] })).can("view-reports");
  router.get("/by-alias", () => ({ ok: true })).middleware("can:view-reports");
  router.get("/term", () => ({ ok: true })).can("view-term", "2026");
  router.get("/other-term", () => ({ ok: true })).can("view-term", "2027");
  router.get("/never", () => ({ ok: true })).can("never-defined");
  router.get("/nameless", () => ({ ok: true })).middleware("can");
});
Route.middleware(StartSession).can("view-reports").group(router => {
  router.get("/grouped", () => ({ ok: true }));
});
Route.middleware(StartSession).group(router => {
  router.can("view-reports").group(inner => {
    inner.get("/router-grouped", () => ({ ok: true }));
  });
});

const guest = await createTestClient(app);
const signedAdmin = await createTestClient(app);
const signedViewer = await createTestClient(app);

try {
  (await signedAdmin.postJson("/as/admin")).assertOk();
  (await signedViewer.postJson("/as/viewer")).assertOk();

  (await signedAdmin.getJson("/reports")).assertOk();
  check("can: a route the user may use, 200", true);

  (await signedViewer.getJson("/reports")).assertStatus(403).assertJsonPath("message", "This action is unauthorised.");
  check("…one they may not, 403 (a plain false's words)", true);

  (await guest.getJson("/reports")).assertStatus(401);
  check("…no one signed in, 401, as `auth`'s", true);

  (await signedAdmin.getJson("/by-alias")).assertOk();
  (await signedViewer.getJson("/by-alias")).assertStatus(403);
  check("…`.middleware(\"can:view-reports\")` is the same as `.can(\"view-reports\")`", true);

  (await signedAdmin.getJson("/term")).assertOk();
  check("the strings after the name are what the ability is asked with: \"2026\"", seatPolicyAsked.at(-1) === "2026");

  (await signedAdmin.getJson("/other-term")).assertStatus(403).assertJsonPath("message", "2027 isn't yours to see.");
  check("…and its words answer: a 403 saying why", true);

  (await signedAdmin.getJson("/never")).assertStatus(500);
  check("an ability never defined is an error the first time the route is used (500), not a silent refusal", true);

  (await signedAdmin.getJson("/nameless")).assertStatus(500);
  check("`can` with no ability named is an error as well", true);

  (await signedAdmin.getJson("/grouped")).assertOk();
  (await signedViewer.getJson("/grouped")).assertStatus(403);
  check("a group's `.can()` guards its routes", true);

  (await signedAdmin.getJson("/router-grouped")).assertOk();
  (await signedViewer.getJson("/router-grouped")).assertStatus(403);
  check("…a router's too, inside another group", true);
  check("…and `Route.can()` begins a group, as `Route.middleware()` does (in the order it's said: put `StartSession` first)", typeof Route.can("view-reports").group == "function");
} finally {
  await guest.close();
  await signedAdmin.close();
  await signedViewer.close();
  console.error = silence;
}

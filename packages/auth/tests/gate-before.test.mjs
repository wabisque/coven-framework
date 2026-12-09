// Gate.before() (H70): a callback asked before a policy — `true` allows and `false` denies without asking it, an AuthorisationResponse does too in its words, nothing leaves it to the policy — in the order they
// were registered, the first to decide winning; given the user, the ability, the model and what more; not called for a guest; shared by forUser(), whenever it was registered; and never hiding a missing policy
// or an ability its policy hasn't. (In its own file: a callback registered on an app's gate stays, and the rest of the gate's checks are of a gate without one.)
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Model } = await import("@coven-js/database");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { SessionServiceProvider, StartSession } = await import("@coven-js/session");
const { Auth, AuthorisationError, AuthorisationGate, AuthorisationResponse, AuthServiceProvider, Gate, Policy } = await import("@coven-js/auth");
const { createTestClient } = await import("@coven-js/testing");

const silence = console.error;
console.error = () => {};

class User extends Model.table("users", { timestamps: false }) {}
class Team extends Model.table("teams", { timestamps: false }) {}
class Seat extends Model.table("seats", { timestamps: false }) {}
class Desk extends Model.table("desks", { timestamps: false }) {}

const asked = [];

class SeatPolicy extends Policy.for(Seat) {
  update(user, seat) {
    asked.push(["update", user.id, seat.id]);
    return seat.user_id == user.id;
  }

  view(user) {
    asked.push(["view", user.id]);
    return true;
  }

  move(_user, seat, team) {
    return seat.team_id == team.id;
  }
}

const config = {
  auth: { defaults: { guard: "web" }, guards: { web: { driver: "session", provider: "users" } }, providers: { users: { driver: "model", model: User } } },
  session: { driver: "array" },
};
const app = new Application({ providers: [RoutingServiceProvider, SessionServiceProvider, AuthServiceProvider], config });

const admin = new User({ id: 1, role: "admin", password: "hash" });
const viewer = new User({ id: 2, role: "viewer", password: "hash" });
const suspended = new User({ id: 3, role: "viewer", suspended: true, password: "hash" });
const seat = new Seat({ id: 3, team_id: 7, user_id: 2 });
const team = new Team({ id: 7 });

// A gate of its own for each check, with the one policy.
const made = () => new AuthorisationGate({ container: app }).policies(SeatPolicy);
const refusal = async promise => {
  try {
    await promise;
    return null;
  } catch(error) {
    return error;
  }
};

// ---------- What a callback gives back ----------
const asAdmin = made().before(user => user.role == "admin" ? true : null);
const before = asked.length;
check("true allows, and the policy isn't asked — even for what it would refuse", await asAdmin.forUser(admin).allows("update", seat) === true && asked.length == before);
check("null leaves it to the policy: a viewer's own seat, allowed by it; another's, denied", await asAdmin.forUser(viewer).allows("update", seat) === true && await asAdmin.forUser(viewer).allows("update", new Seat({ id: 9, user_id: 5 })) === false && asked.length == before + 2, JSON.stringify(asked));

const nothing = made().before(() => {}).before(() => undefined);
check("…so does nothing at all, or undefined", await nothing.forUser(viewer).allows("update", seat) === true && await nothing.forUser(viewer).allows("update", new Seat({ id: 9, user_id: 5 })) === false);

const denying = made().before(user => user.suspended ? false : null);
const refused = await denying.forUser(suspended).inspect("view", seat);
check("false denies without asking the policy, though it would allow", refused.denied() && refused.message() === null && !asked.some(entry => entry[0] == "view" && entry[1] == 3));
check("…and null for everyone else is the policy's", await denying.forUser(viewer).allows("view", seat) === true);

const worded = made().before(user => user.suspended ? AuthorisationResponse.deny("Your account is suspended.") : null);
const says = await worded.forUser(suspended).inspect("view", seat);
const thrown = await refusal(worded.forUser(suspended).authorise("view", seat));
check("an AuthorisationResponse is used as it is, in its words: authorise() throws it as a 403", says.denied() && says.message() == "Your account is suspended." && thrown instanceof AuthorisationError && thrown.httpStatus == 403 && thrown.message == "Your account is suspended.", thrown?.message);

const allowing = made().before(() => AuthorisationResponse.allow("Yes, the owner."));
check("…an allowing one too", (await allowing.forUser(viewer).authorise("update", new Seat({ id: 9, user_id: 5 }))).message() == "Yes, the owner.");

// The trap: a callback that gives a boolean for everyone denies everyone it gives false.
const trap = made().before(user => user.role == "admin");
check("a callback that answers a plain `user.role == \"admin\"` denies every one who isn't (false isn't nothing)", await trap.forUser(admin).allows("view", seat) === true && await trap.forUser(viewer).allows("view", seat) === false);

// ---------- What it's given, in what order ----------
const calls = [];
const spying = made().before(async (user, ability, model, ...rest) => {
  calls.push(["first", user.id, ability, model.constructor.name, rest.map(each => each.constructor.name)]);
  await new Promise(resolve => setTimeout(resolve, 2));
  return null;
}).before(() => {
  calls.push(["second"]);
  return true;
}).before(() => {
  calls.push(["third"]);
  return false;
});
const decided = await spying.forUser(viewer).allows("move", seat, team);
check("given the user, the ability, the model and what more; an async one awaited", JSON.stringify(calls[0]) == JSON.stringify(["first", 2, "move", "Seat", ["Team"]]), JSON.stringify(calls));
check("in the order registered, the first to decide winning, and the ones after it not called", decided === true && calls.length == 2 && calls[1][0] == "second", JSON.stringify(calls));

const failing = made().before(() => { throw new Error("The roles table is down."); });
check("an error thrown in one propagates as it is", (await refusal(failing.forUser(viewer).allows("view", seat)))?.message == "The roles table is down.");

// ---------- Guests ----------
const guests = [];
const guarded = made().before(user => { guests.push(user); return true; });
check("a guest is denied, and no callback is called for them", await guarded.forUser(null).allows("view", seat) === false && guests.length == 0);

// ---------- forUser() ----------
const shared = made();
const forAdmin = shared.forUser(admin);
shared.before(user => user.role == "admin" ? true : null);
check("forUser() applies the callbacks, those registered after it was made too", await forAdmin.allows("update", seat) === true && await shared.forUser(admin).allows("update", seat) === true);

// ---------- Errors it doesn't hide ----------
const everything = made().before(() => true);
const noPolicy = await refusal(everything.forUser(admin).allows("update", new Desk({ id: 1 })));
const noAbility = await refusal(everything.forUser(admin).allows("archive", seat));
check("a model with no policy is still an error, though a callback would allow", noPolicy instanceof Error && /no policy for Desk/.test(noPolicy.message), noPolicy?.message);
check("…and an ability its policy hasn't", noAbility instanceof Error && /SeatPolicy has no ability "archive"/.test(noAbility.message), noAbility?.message);

// ---------- The app's Gate, in a request ----------
Gate.policies(SeatPolicy);
check("Gate.before() registers on the app's gate, and gives it back", Gate.before(user => user.suspended ? AuthorisationResponse.deny("Your account is suspended.") : user.role == "admin" ? true : null) === app.make(AuthorisationGate));

Route.middleware(StartSession).group(router => {
  router.post("/seats/{who}", async (_request, { who }) => {
    await Auth.login(who == "admin" ? admin : who == "suspended" ? suspended : viewer);
    await Gate.authorise("update", new Seat({ id: 9, user_id: 5 }));

    return { updated: true };
  });
});

const client = await createTestClient(app);

try {
  (await client.postJson("/seats/admin")).assertOk();
  check("in a request: an administrator may update a seat that isn't theirs", true);

  (await client.postJson("/seats/viewer")).assertStatus(403).assertJsonPath("message", "This action is unauthorised.");
  check("…another user is left to the policy, which refuses: 403", true);

  (await client.postJson("/seats/suspended")).assertStatus(403).assertJsonPath("message", "Your account is suspended.");
  check("…and the callback's own words answer a 403", true);
} finally {
  await client.close();
  console.error = silence;
}

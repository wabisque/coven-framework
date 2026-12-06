// Authorisation (H25): the Gate finding a model's policy by the model given (or the nearest it extends), asking it
// for the user — the request's, or forUser()'s — and answering allowed or denied in the policy's words; a guest
// denied without asking; a policy made for each check, from the container when bound; the errors for a model
// with no policy, an ability its policy hasn't, and a model given two; a refusal answered 403 in a request.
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
class GuestSeat extends Seat {}
class Desk extends Model.table("desks", { timestamps: false }) {}

const asked = [];

class SeatPolicy extends Policy.for(Seat) {
  update(user, seat) {
    asked.push(["update", user.id, seat.id]);
    if(seat.user_id == user.id)
      return this.deny("You can't change your own seat.");
    return user.role == "admin";
  }

  async remove(user) {
    await new Promise(resolve => setTimeout(resolve, 1));
    return user.role == "admin" ? this.allow("Yes, as an admin.") : false;
  }

  move(_user, seat, team) {
    return seat.team_id == team.id;
  }
}

// Made from the container, which gives it what it needs.
class Clock {
  constructor(hour) { this.hour = hour; }
}

class TeamPolicy extends Policy.for(Team) {
  constructor(clock) {
    super();
    this.clock = clock;
  }

  invite() {
    return this.clock?.hour < 18 ? true : this.deny("Invitations go out in office hours.");
  }
}

const config = {
  auth: { defaults: { guard: "web" }, guards: { web: { driver: "session", provider: "users" } }, providers: { users: { driver: "model", model: User } } },
  session: { driver: "array" },
};
const app = new Application({ providers: [RoutingServiceProvider, SessionServiceProvider, AuthServiceProvider], config });
app.bind(TeamPolicy, () => new TeamPolicy(new Clock(9)));

const admin = new User({ id: 1, role: "admin", password: "hash" });
const viewer = new User({ id: 2, role: "viewer", password: "hash" });
const team = new Team({ id: 7, name: "Mensah" });
const seat = new Seat({ id: 3, team_id: 7, user_id: 2 });
const own = new Seat({ id: 4, team_id: 7, user_id: 1 });

const gate = Gate.policies(SeatPolicy, TeamPolicy);
check("Gate.policies() registers them on the app's gate, and gives it back", gate === app.make(AuthorisationGate));
check("Policy.for() records the model, on the class and on each policy", SeatPolicy.model === Seat && new SeatPolicy().model === Seat);

// Asked for a user.
check("an ability the policy allows", await Gate.forUser(admin).allows("update", seat) === true);
check("one it denies", await Gate.forUser(viewer).allows("update", seat) === false && await Gate.forUser(viewer).denies("update", seat) === true);
check("the policy is given the user and the model", JSON.stringify(asked.at(-1)) == JSON.stringify(["update", 2, 3]), JSON.stringify(asked));

const words = await Gate.forUser(admin).inspect("update", own);
check("inspect() gives the policy's answer in its words", words instanceof AuthorisationResponse && words.denied() && words.message() == "You can't change your own seat.");

const plain = await Gate.forUser(viewer).inspect("update", own);
check("false is a denial without words", plain.denied() && plain.message() === null);

const yes = await Gate.forUser(admin).authorise("remove", seat);
check("an async ability, awaited; authorise() gives the answer when it allows", yes.allowed() && yes.message() == "Yes, as an admin.");

const refusal = async (promise) => {
  try {
    await promise;
    return null;
  } catch(error) {
    return error;
  }
};

const said = await refusal(Gate.forUser(admin).authorise("update", own));
check("authorise() throws an AuthorisationError, 403, in the policy's words", said instanceof AuthorisationError && said.httpStatus == 403 && said.message == "You can't change your own seat." && said.response?.denied() === true, said);

const unsaid = await refusal(Gate.forUser(viewer).authorise("remove", seat));
check("…or in Laravel's, when the policy only said no", unsaid instanceof AuthorisationError && unsaid.message == "This action is unauthorised.", unsaid);

check("an ability given more than the model", await Gate.forUser(admin).allows("move", seat, team) === true && await Gate.forUser(admin).allows("move", seat, new Team({ id: 8 })) === false);

const before = asked.length;
check("a guest is denied", await Gate.forUser(null).allows("update", seat) === false);
check("…without the policy being asked", asked.length == before);

check("a model extending one with a policy is the policy's", await Gate.forUser(admin).allows("update", new GuestSeat({ id: 5, user_id: 2 })) === true);

check("a policy bound in the container is made from it", await Gate.forUser(viewer).allows("invite", team) === true);
app.bind(TeamPolicy, () => new TeamPolicy(new Clock(20)));
const late = await Gate.forUser(viewer).inspect("invite", team);
check("…made for each check, so it's made afresh", late.denied() && late.message() == "Invitations go out in office hours.");

const none = await refusal(Gate.forUser(admin).allows("update", new Desk({ id: 1 })));
check("a model with no policy is an error that says so", none instanceof Error && !(none instanceof AuthorisationError) && /no policy for Desk/.test(none.message), none?.message);

const missing = await refusal(Gate.forUser(admin).allows("archive", seat));
check("an ability its policy hasn't is an error that says so", missing instanceof Error && /SeatPolicy has no ability "archive"/.test(missing.message), missing?.message);

class OtherSeatPolicy extends Policy.for(Seat) {}
let twice = null;
try {
  Gate.policies(SeatPolicy);
  Gate.policies(OtherSeatPolicy);
} catch(error) {
  twice = error;
}
check("a model given a second policy is an error; the same one again isn't", twice instanceof Error && /Seat has a policy already, SeatPolicy/.test(twice.message), twice?.message);

check("forUser() shares the gate's policies", Gate.forUser(admin).policyClassFor(seat) === SeatPolicy);

// In a request: the Gate asks for the request's user.
Route.middleware(StartSession).group(router => {
  router.post("/seats/{id}", async (_request, { id }) => {
    const target = id == "3" ? seat : own;
    if(id != "0")
      await Auth.login(admin);
    await Gate.authorise("update", target);
    return { updated: target.id };
  });
});

const http = await createTestClient(app);
(await http.postJson("/seats/3")).assertOk().assertJsonPath("updated", 3);
check("in a request, the Gate asks for its user (signed in, an admin, allowed)", true);

const denied = await http.postJson("/seats/4");
denied.assertStatus(403).assertJsonPath("message", "You can't change your own seat.");
check("a refusal answers 403 in the policy's words", denied.status == 403);

const stranger = await createTestClient(app);
const guest = await stranger.postJson("/seats/0");
guest.assertStatus(403).assertJsonPath("message", "This action is unauthorised.");
check("a guest's request is refused, 403", guest.status == 403);

await http.close();
await stranger.close();

console.error = silence;

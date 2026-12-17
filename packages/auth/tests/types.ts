// What TypeScript makes of authentication (H20): request.user() and Auth.user() the model CovenAuth names;
// Auth.attempt() taking its columns and a password; and of authorisation (H25): the Gate's abilities checked
// against the policy CovenAuth names for the model given, and what each takes. Checked by
// `tsc -p packages/auth/tests`, never run.
import { Auth, AuthorisationResponse, Gate, Password, Policy, Token } from "@coven-js/auth";
import { Model } from "@coven-js/database";
import type { Request } from "@coven-js/http";

class Member extends Model.table("members", { hidden: ["password"] }) {}
// Two models alike but for their tables, so a policy for one isn't taken for the other's.
class Team extends Model.table("teams") {}
class Seat extends Model.table("seats") {}

class SeatPolicy extends Policy.for(Seat) {
  update(user: Member, seat: Seat) {
    return seat.member_id == user.id ? this.deny("You can't change your own seat.") : true;
  }

  async remove(_user: Member, _seat: Seat) {
    return false;
  }
}

class TeamPolicy extends Policy.for(Team) {
  invite(_user: Member, _team: Team) {
    return true;
  }

  // An ability that takes more than its model.
  transfer(_user: Member, _team: Team, _to: Seat) {
    return this.allow();
  }
}

// A policy CovenAuth doesn't name.
class MemberPolicy extends Policy.for(Member) {
  view() {
    return true;
  }
}

declare module "@coven-js/auth" {
  interface CovenAuth {
    user: Member;
    policies: [SeatPolicy, TeamPolicy];
    // Abilities on no model (H71): each name to what it's asked with after the user.
    abilities: { "view-reports": []; "view-term": [year: string]; "close-team": [team: Team]; "move-seat": [seat: Seat, to: Team] };
  }
}

declare module "@coven-js/database" {
  interface CovenTables {
    members: { id: number; email: string; password: string; email_verified_at: string | null };
    teams: { id: number; name: string };
    seats: { id: number; team_id: number; member_id: number };
  }
}

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

export async function auth(request: Request) {
  const user = await request.user();
  same<typeof user, Member | null>(true);
  same<Awaited<ReturnType<typeof Auth.user>>, Member | null>(true);
  user?.email.toLowerCase();

  await Auth.attempt({ email: "ama@mensah.test", password: "password" });
  // @ts-expect-error: a column the users' table hasn't.
  await Auth.attempt({ emial: "ama@mensah.test", password: "password" });
  // @ts-expect-error: the password is needed.
  await Auth.attempt({ email: "ama@mensah.test" });

  const member = await Member.findOrFail(1);
  await Auth.login(member);

  const status = await Password.sendResetLink({ email: "ama@mensah.test" }, (user, token) => {
    same<typeof user, Member>(true);
    same<typeof token, string>(true);
  });
  same<typeof status, "passwords.sent" | "passwords.throttled" | "passwords.user" | "passwords.token" | "passwords.reset">(true);
  // @ts-expect-error: a reset needs the token.
  await Password.reset({ email: "ama@mensah.test", password: "new" }, () => {});
}

export async function authorisation(seat: Seat, team: Team, member: Member) {
  Gate.policies(SeatPolicy, TeamPolicy);
  // @ts-expect-error: a policy CovenAuth doesn't name.
  Gate.policies(MemberPolicy);

  same<Awaited<ReturnType<typeof Gate.authorise<Seat, "update">>>, AuthorisationResponse>(true);
  same<Awaited<ReturnType<typeof Gate.allows<Seat, "update">>>, boolean>(true);

  await Gate.authorise("update", seat);
  await Gate.allows("remove", seat);
  await Gate.denies("invite", team);
  await Gate.inspect("transfer", team, seat);
  await Gate.forUser(member).authorise("update", seat);
  await Gate.forUser(null).allows("invite", team);

  // @ts-expect-error: an ability the seat's policy hasn't.
  await Gate.authorise("invite", seat);
  // @ts-expect-error: nor the team's — the seat's ability isn't the team's.
  await Gate.authorise("update", team);
  // @ts-expect-error: a misspelled one.
  await Gate.allows("updte", seat);
  // @ts-expect-error: transferring needs whom to.
  await Gate.allows("transfer", team);
  // @ts-expect-error: a seat, not a team.
  await Gate.allows("transfer", team, team);
  // @ts-expect-error: a model with no policy named in CovenAuth.
  await Gate.allows("view", member);
  // @ts-expect-error: the policy's own helpers aren't abilities.
  await Gate.allows("deny", seat);
}

// before() callbacks (H70): the user is the model CovenAuth names; allowing, denying, saying why, or nothing, are what one gives back — anything else is an error.
Gate.before((user, ability, model, ..._rest) => {
  const id: number = user.id;
  const name: string = ability;
  void id;
  void name;
  void model;

  return user.id == 1 ? true : null;
});
Gate.before(() => {});
Gate.before(async () => false);
Gate.before(() => undefined);
Gate.before((_user) => (Math.random() > 0.5 ? Gate.forUser(null).inspect("update", new Seat({ id: 1 })) : null));
// @ts-expect-error: a callback gives yes, no, a response or nothing — not text.
Gate.before(() => "admin");
// @ts-expect-error: nor a number.
Gate.before(() => 1);
// @ts-expect-error: and is given a callback, not a role.
Gate.before("admin");

// Gate.define() and the abilities CovenAuth names on no model (H71): a name from `abilities`, its function given the user and what that name says it takes; asked by that name with those arguments.
export async function definedAbilities(seat: Seat, team: Team, member: Member) {
  Gate.define("view-reports", (user) => user.email.length > 0);
  Gate.define("view-term", async (user, year) => user.id > 0 && year.length == 4);
  Gate.define("close-team", (_user, each) => (each.name == "" ? Gate.forUser(null).inspect("view-reports") : true));
  Gate.define("move-seat", (_user, moved, to) => moved.team_id == to.id ? AuthorisationResponse.deny("That seat is already there.") : true);
  // @ts-expect-error: a name CovenAuth's abilities don't have.
  Gate.define("view-repots", () => true);
  // @ts-expect-error: a function given the term's year as a number, though it takes a string.
  Gate.define("view-term", (_user, year: number) => year > 2000);
  // @ts-expect-error: a function that answers text.
  Gate.define("view-reports", () => "yes");
  // @ts-expect-error: and one that isn't a function.
  Gate.define("view-reports", true);

  same<Awaited<ReturnType<typeof Gate.allows<"view-reports">>>, boolean>(true);
  same<Awaited<ReturnType<typeof Gate.inspect<"view-reports">>>, AuthorisationResponse>(true);

  await Gate.allows("view-reports");
  await Gate.denies("view-term", "2026");
  await Gate.authorise("close-team", team);
  await Gate.inspect("move-seat", seat, team);
  await Gate.forUser(member).allows("view-reports");

  // @ts-expect-error: a misspelt name is an error, defined or policy's alike.
  await Gate.allows("view-repots");
  // @ts-expect-error: a year is text.
  await Gate.allows("view-term", 2026);
  // @ts-expect-error: a year is needed.
  await Gate.allows("view-term");
  // @ts-expect-error: it takes nothing.
  await Gate.allows("view-reports", team);
  // @ts-expect-error: a team, not a seat.
  await Gate.allows("close-team", seat);
  // @ts-expect-error: moving needs where to.
  await Gate.allows("move-seat", seat);

  // What it was before stays: a policy's ability, checked against the model's policy (H25) — a misspelling of one isn't taken for a defined name.
  await Gate.allows("update", seat);
  // @ts-expect-error: a misspelt policy ability, though names on no model are named too.
  await Gate.allows("updat", seat);
  // @ts-expect-error: an ability on no model asked of a model whose policy hasn't it, with the wrong arguments.
  await Gate.allows("close-team", team, team);
}

// before() callbacks written for H70's types, a model typed `AnyModel`, are still callbacks (H71's are given what's asked with, which for an ability on no model isn't a model).
Gate.before((_user: Member, _ability: string, model: import("@coven-js/database").AnyModel) => model.constructor.name == "" ? false : null);

// A token's own attributes (H77): given as columns of the app's own, read back as what the database gave (unknown), never settable on the token.
export async function tokenAttributes(user: Member) {
  const made = await Token.create(user, "phone", { abilities: ["grades:read"], attributes: { school_id: 3, device: "iPhone", note: null } });
  const school: unknown = made.token.attributes.school_id;
  const current = await Token.current();

  if(current) {
    const device: unknown = current.attributes["device"];
    const keys: string[] = Object.keys(current.attributes);

    // @ts-expect-error: a token's attributes are read, not written.
    current.attributes.device = "Pixel";
    // @ts-expect-error: attributes are unknown until the app narrows them.
    const text: string = current.attributes.device;

    return [school, device, keys, text];
  }

  // @ts-expect-error: attributes are an object of columns, not a list.
  await Token.create(user, "phone", { attributes: ["school_id"] });

  return [school];
}

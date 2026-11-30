// What TypeScript makes of what @coven-js/coven joins (H24): an API resource of a model — whenLoaded() taking the
// model's relations' names and giving each as it is once loaded, a pivot's columns typed; a collection of
// resources a Collection, and one of an app's own; a form request's validated() typed from its rules, a model's
// resource given it. Checked by `tsc -p packages/coven/tests`, never run.
import type { AnonymousResourceCollection, Collection, MissingValue, RouteParams } from "@coven-js/coven";
import { FormRequest, JsonResource, Model, ResourceCollection, Route } from "@coven-js/coven";

declare module "@coven-js/coven" {
  interface CovenTables {
    teams: { id: number; name: string };
    people: { id: number; name: string; team_id: number | null };
    memberships: { team_id: number; person_id: number; role: "lead" | "member" };
  }
}

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

class Team extends Model.table("teams", { timestamps: false }) {
  readonly relations = {
    people: this.belongsToMany(() => Person, { table: "memberships", pivot: ["role"] }),
  };
}

class Person extends Model.table("people", { timestamps: false }) {
  readonly relations = {
    team: this.belongsTo(() => Team),
  };
}

class TeamResource extends JsonResource<Team> {
  override toArray() {
    const people = this.whenLoaded("people");
    same<typeof people, Collection<Person & { readonly pivot: Readonly<{ role: "lead" | "member" }> & Readonly<Record<string, unknown>> }> | MissingValue>(true);
    // @ts-expect-error: a relation the model hasn't.
    this.whenLoaded("members");

    return {
      name: this.resource.name,
      people: MemberResource.collection(people),
      leads: this.whenLoaded("people", (loaded) => loaded.filter((person) => person.pivot.role == "lead").length),
    };
  }
}

class MemberResource extends JsonResource<Person & { readonly pivot: { readonly role: "lead" | "member" } }> {
  override toArray() {
    return { name: this.resource.name, role: this.resource.pivot.role };
  }
}

class PersonResource extends JsonResource<Person> {
  override toArray() {
    const team = this.whenLoaded("team");
    same<typeof team, Team | null | MissingValue>(true);

    return { name: this.resource.name, team: this.whenLoaded("team", (loaded) => loaded && new TeamResource(loaded)) };
  }
}

export async function resources(people: Collection<Person>) {
  const collection = PersonResource.collection(people);
  same<typeof collection, AnonymousResourceCollection<PersonResource>>(true);
  same<typeof collection.collection, Collection<PersonResource>>(true);
  // @ts-expect-error: a collection of people's resources is given people.
  PersonResource.collection([await Team.findOrFail(1)]);
}

class PeopleCollection extends ResourceCollection<PersonResource> {
  protected readonly collects = PersonResource;

  override toArray() {
    return this.collection.filter((person) => person.resource.team_id !== null);
  }
}

export function peopleCollection(people: Collection<Person>) {
  const collection = new PeopleCollection(people).additional({ total: people.length });
  same<typeof collection.collection, Collection<PersonResource>>(true);
}

class StorePersonRequest extends FormRequest.rules({ name: "required|string|max:255", team: "nullable|integer", role: "required|in:lead,member" }) {
  override async authorise() {
    return (await this.user()) !== null && this.route("team") !== undefined;
  }

  override messages() {
    return { "name.max": "That's a long name." };
  }

  protected override prepareForValidation() {
    this.merge({ role: this.string("role").toLowerCase() });
  }

  isLead() {
    const role = this.validated("role");
    same<typeof role, "lead" | "member">(true);

    return role == "lead";
  }
}

class PersonController {
  static readonly requests = { store: StorePersonRequest };

  async store(request: StorePersonRequest, { team }: RouteParams<"/teams/{team}/people">) {
    const { name, role } = request.validated();
    same<typeof name, string>(true);
    same<typeof role, "lead" | "member">(true);
    same<ReturnType<typeof request.validated<"team">>, number | null | undefined>(true);
    const person = await Person.findOrFail(Number(team));

    return new PersonResource(person).status(201);
  }
}

Route.post("/teams/{team}/people", [PersonController, "store"]);

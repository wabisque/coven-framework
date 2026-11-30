// What TypeScript makes of factories (H14): definition() checked against what the model's create() takes,
// states typed by its attributes, and make() and create() giving a model, or a collection after count() —
// through the factory's own state methods too. Checked by `tsc -p packages/database/tests`, never run.
import type { Collection } from "@coven-js/database";
import { Factory, Model } from "@coven-js/database";

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

class Person extends Model.table("contacts", { timestamps: false }) {}

class PersonFactory extends Factory.for(Person) {
  definition() {
    return { name: `Person ${this.index}`, email: null };
  }

  withEmail() {
    return this.state((attributes) => ({ email: `${attributes.name ?? "someone"}@ledger.test` }));
  }
}

class Nameless extends Factory.for(Person) {
  // @ts-expect-error: name is missing, and the contacts table can't leave it out.
  definition() {
    return { email: "x@y.z" };
  }
}

export async function factories() {
  const person = await PersonFactory.new().create();
  same<typeof person, Person>(true);
  const made = PersonFactory.new().withEmail().make({ name: "Ama" });
  same<typeof made, Person>(true);

  const people = await PersonFactory.new().count(3).create();
  same<typeof people, Collection<Person>>(true);
  // count() first, then the factory's own state: still a collection.
  const emailed = await PersonFactory.new().count(2).withEmail().sequence({ name: "A" }, { name: "B" }).create();
  same<typeof emailed, Collection<Person>>(true);

  // @ts-expect-error: a column the table hasn't.
  PersonFactory.new().state({ phone: "024" });
  // @ts-expect-error: a value of another type than the column's.
  await PersonFactory.new().create({ name: 5 });

  return [Nameless];
}

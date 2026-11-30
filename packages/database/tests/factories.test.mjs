// Factories (H14): definition(), states, sequences and callbacks, make() and create(), one or count()'s many,
// each factory a new one — on a fake driver.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Collection, DatabaseManager, DatabaseServiceProvider, Factory, Model } = await import("@coven-js/database");

const log = [];
let id = 0;
const fake = () => ({
  async query(sql, bindings) {
    log.push(`${sql} | ${JSON.stringify(bindings)}`);
    return { write: { affectedRows: 1, insertId: ++id } };
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});
const app = new Application({ providers: [DatabaseServiceProvider], config: {} });
app.instance(DatabaseManager, new DatabaseManager({ default: "x", connections: { x: { driver: "mysql", host: "h", port: 1, database: "d", username: "u", password: "" } } }, { driver: fake }));

class User extends Model.table("users", { timestamps: false }) {}

const created = [];

class UserFactory extends Factory.for(User) {
  definition() {
    return { name: "Someone", email: `user${this.index}@ledger.test`, verified: true };
  }

  unverified() {
    return this.state({ verified: false });
  }
}

const made = UserFactory.new().make();
check("make(): a model of the definition, not saved; index counting up", made instanceof User && !made.exists && made.name == "Someone" && made.email == "user1@ledger.test" && UserFactory.new().make().email == "user2@ledger.test");
check("…attributes given over it; a state, a function of what's there", UserFactory.new().unverified().make({ name: "Ama" }).verified === false && UserFactory.new().make({ name: "Ama" }).name == "Ama" && UserFactory.new().state(attributes => ({ name: `${attributes.name}!` })).make().name == "Someone!");

const base = UserFactory.new();
const changed = base.unverified();
check("each method gives a new factory, the one it's called on unchanged", changed !== base && base.make().verified === true && changed instanceof UserFactory);

const many = UserFactory.new().count(3).sequence({ name: "A" }, { name: "B" }).make();
check("count(): a collection; sequence(): its states in turn", many instanceof Collection && many.length == 3 && many.pluck("name").join() == "A,B,A");

log.length = 0;
const user = await UserFactory.new().afterCreating(model => created.push(model.id)).create({ name: "Ama" });
check("create(): saved, its key set; afterCreating() after it", user.exists && user.id > 0 && log.length == 1 && log[0].startsWith("insert into `users` (`name`, `email`, `verified`) values (?, ?, ?)") && created[0] == user.id);
const users = await UserFactory.new().count(2).unverified().create();
check("count() then a state of the factory's own: create() still gives a collection, each saved", users instanceof Collection && users.length == 2 && users.every(model => model.exists && model.verified === false));
check("count(0): an empty collection", (await UserFactory.new().count(0).create()).length == 0);

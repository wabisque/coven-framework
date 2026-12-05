// Relations (H10), step 5: keys as Laravel names them, eager loading — each relation one query for every model,
// nested, constrained — an unloaded relation an error, queries by relations (has(), whereHas(), withCount()),
// and each kind's related() query and what it writes; first their SQL on a fake driver, then on MySQL, when
// there's MySQL at DB_HOST (as database.test.mjs says), skipped otherwise.
import { test } from "node:test";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Collection, DatabaseManager, DatabaseServiceProvider, Model, Schema } = await import("@coven-js/database");

const failure = async run => {
  try {
    await run();
    return null;
  } catch(error) {
    return error;
  }
};

// ---------- On a fake driver ----------
const log = [];
let answer = () => ({ rows: [] });
const fake = () => ({
  async query(sql, bindings) {
    log.push(`${sql} | ${JSON.stringify(bindings)}`);
    return answer(sql, bindings);
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});
const app = new Application({ providers: [DatabaseServiceProvider], config: {} });
app.instance(DatabaseManager, new DatabaseManager({ default: "x", connections: { x: { driver: "mysql", host: "h", port: 1, database: "d", username: "u", password: "" } } }, { driver: fake }));

class Account extends Model.table("accounts", { timestamps: false }) {}

class InvoiceLine extends Model.table("invoice_lines", { timestamps: false }) {
  relations = { account: this.belongsTo(() => Account) };
}

class Contact extends Model.table("contacts", { timestamps: false }) {
  relations = { invoices: this.hasMany(() => Invoice), parent: this.belongsTo(() => Contact), profile: this.hasOne(() => Profile) };
}

class Profile extends Model.table("profiles", { timestamps: false }) {}

class Invoice extends Model.table("invoices", { timestamps: false }) {
  relations = { contact: this.belongsTo(() => Contact), lines: this.hasMany(() => InvoiceLine) };
}

class User extends Model.table("users", { timestamps: false }) {}

class Organisation extends Model.table("organisations", { timestamps: false }) {
  relations = { users: this.belongsToMany(() => User, { pivot: ["role"] }) };
}

const tables = {
  invoices: [{ id: 1, contact_id: 7, number: "A" }, { id: 2, contact_id: 8, number: "B" }, { id: 3, contact_id: 7, number: "C" }],
  contacts: [{ id: 7, name: "Ama", parent_id: null }, { id: 8, name: "Kofi", parent_id: 7 }],
  invoice_lines: [{ id: 10, invoice_id: 1, account_id: 100, amount: 5 }, { id: 11, invoice_id: 1, account_id: 101, amount: 6 }, { id: 12, invoice_id: 3, account_id: 100, amount: 7 }],
  accounts: [{ id: 100, code: "4000" }, { id: 101, code: "4100" }],
  users: [{ id: 50, email: "a@b.c", coven_pivot_organisation_id: 1, coven_pivot_user_id: 50, coven_pivot_role: "owner" }],
};
answer = sql => {
  const table = /from `(\w+)`/.exec(sql)?.[1];
  return { rows: tables[table] ?? [] };
};

log.length = 0;
const invoices = await Invoice.with("contact", "lines.account").get();
check("with(): each relation in one query for every model, with Laravel's keys; nested after", JSON.stringify(log) == JSON.stringify([
  "select * from `invoices` | []",
  "select * from `contacts` where `contacts`.`id` in (?, ?) | [7,8]",
  "select * from `invoice_lines` where `invoice_lines`.`invoice_id` in (?, ?, ?) | [1,2,3]",
  "select * from `accounts` where `accounts`.`id` in (?, ?) | [100,101]",
]), log.join("\n"));
check("…each model's relation set: belongs-to a model, has-many a collection (empty when none)", invoices[0].contact.name == "Ama" && invoices[1].contact.name == "Kofi" && invoices[0].lines instanceof Collection && invoices[0].lines.pluck("id").join() == "10,11" && invoices[1].lines.length == 0 && invoices[2].lines[0].account.code == "4000");
check("…loaded relations in toJSON()", JSON.stringify(invoices[0].toJSON().lines[0].account) == '{"id":100,"code":"4000"}' && invoices[0].toJSON().contact.name == "Ama");
check("…relationLoaded()", invoices[0].relationLoaded("lines") && !invoices[0].contact.relationLoaded("invoices"));

const plain = (await Invoice.query().get())[0];
const unloaded = await failure(() => plain.contact);
check("an unloaded relation: an error that says how to load it, not a query no one waits for", unloaded?.message == 'Invoice\'s relation "contact" isn\'t loaded: load it with Invoice.with("contact") or load("contact").');
const reloaded = await plain.load("contact");
check("load(): loads it onto the model, and gives the model back", reloaded === plain && plain.contact.name == "Ama");
check("an unknown relation: an error naming those there are", (await failure(() => Invoice.with("payments").get()))?.message == 'Invoice has no relation "payments"; it has contact, lines.');

log.length = 0;
await Invoice.with({ lines: query => query.where("amount", ">", 5) }).get();
check("with() constraints: on the relation's query", log[1] == "select * from `invoice_lines` where `invoice_lines`.`invoice_id` in (?, ?, ?) and `amount` > ? | [1,2,3,5]");

log.length = 0;
const contacts = await Contact.with("parent", "profile").get();
check("a model's relation to itself; has-one: a model or null", log[1] == "select * from `contacts` where `contacts`.`id` in (?) | [7]" && contacts[1].parent.name == "Ama" && contacts[0].parent === null && log[2] == "select * from `profiles` where `profiles`.`contact_id` in (?, ?) | [7,8]" && contacts[0].profile === null);

log.length = 0;
answer = sql => sql.includes("from `users`") ? { rows: tables.users } : { rows: [{ id: 1, name: "Acme" }] };
const organisation = await Organisation.with("users").first();
check("belongs-to-many: through the pivot named from both classes, its columns read into each model's pivot", log[1] == "select `users`.*, `organisation_user`.`organisation_id` as `coven_pivot_organisation_id`, `organisation_user`.`user_id` as `coven_pivot_user_id`, `organisation_user`.`role` as `coven_pivot_role` from `users` inner join `organisation_user` on `organisation_user`.`user_id` = `users`.`id` where `organisation_user`.`organisation_id` in (?) | [1]" && organisation.users[0].email == "a@b.c" && organisation.users[0].pivot.role == "owner" && !("coven_pivot_role" in organisation.users[0].getAttributes()), log.join("\n"));

// Querying by relations.
check("whereHas(): exists, constrained; has() with a count; whereDoesntHave()", Contact.whereHas("invoices", query => query.where("number", "A")).toSql().sql == "select * from `contacts` where exists (select * from `invoices` where `invoices`.`contact_id` = `contacts`.`id` and `number` = ?)" && Contact.has("invoices", ">", 2).toSql().sql == "select * from `contacts` where (select count(*) as `aggregate` from `invoices` where `invoices`.`contact_id` = `contacts`.`id`) > ?" && JSON.stringify(Contact.has("invoices", ">", 2).toSql().bindings) == "[2]" && Contact.whereDoesntHave("invoices").toSql().sql == "select * from `contacts` where not exists (select * from `invoices` where `invoices`.`contact_id` = `contacts`.`id`)");
check("…a relation to its own table aliased inside", Contact.whereHas("parent").toSql().sql == "select * from `contacts` where exists (select * from `contacts` as `coven_related` where `coven_related`.`id` = `contacts`.`parent_id`)");
check("…a belongs-to-many through its pivot", Organisation.whereHas("users", query => query.where("email", "x")).toSql().sql == "select * from `organisations` where exists (select * from `users` inner join `organisation_user` on `organisation_user`.`user_id` = `users`.`id` where `organisation_user`.`organisation_id` = `organisations`.`id` and `email` = ?)");
check("withCount(): each count as `{relation}_count`", Contact.withCount("invoices").toSql().sql == "select `contacts`.*, (select count(*) as `aggregate` from `invoices` where `invoices`.`contact_id` = `contacts`.`id`) as `invoices_count` from `contacts`");

// related().
answer = sql => sql.startsWith("insert") ? { write: { affectedRows: 1, insertId: 99 } } : { rows: [] };
const invoice = new Invoice({ id: 4, contact_id: 7 });
check("related(): a has-many's query, by the model's key; a belongs-to's, by its", invoice.related("lines").toSql().sql == "select * from `invoice_lines` where `invoice_lines`.`invoice_id` = ?" && invoice.related("contact").toSql().sql == "select * from `contacts` where `contacts`.`id` = ?" && JSON.stringify(invoice.related("contact").toSql().bindings) == "[7]");
log.length = 0;
await invoice.related("lines").create({ account_id: 100, amount: 9 });
check("…create() fills in the model's key", log[0] == 'insert into `invoice_lines` (`account_id`, `amount`, `invoice_id`) values (?, ?, ?) | [100,9,4]');
log.length = 0;
const acme = new Organisation({ id: 1 });
await acme.related("users").attach([50, new User({ id: 51 })], { role: "member" });
check("…a belongs-to-many's attach(): the pivot's rows, by key or model", log[0] == 'insert into `organisation_user` (`organisation_id`, `user_id`, `role`) values (?, ?, ?), (?, ?, ?) | [1,50,"member",1,51,"member"]');
await acme.related("users").detach();
check("…detach() of all", log.at(-1) == "delete from `organisation_user` where `organisation_id` = ? | [1]");

// forTenant(): one tenant's rows, qualified by the table; the tenant's id filled into what's made through it.
class Bill extends Model.table("invoices", { timestamps: false, tenant: "contact_id" }) {}

const tenant = Bill.forTenant(7);
check("forTenant(): the model's rows of one tenant, the column qualified by its table", tenant.toSql().sql == "select * from `invoices` where `invoices`.`contact_id` = ?" && JSON.stringify(tenant.toSql().bindings) == "[7]" && Bill.forTenant(7).where("number", "A").toSql().sql == "select * from `invoices` where `invoices`.`contact_id` = ? and `number` = ?");
log.length = 0;
await tenant.create({ number: "Z" });
check("…create() fills the tenant column in", log[0] == 'insert into `invoices` (`number`, `contact_id`) values (?, ?) | ["Z",7]', log[0]);
log.length = 0;
await tenant.create({ number: "Y", contact_id: 7 });
check("…and keeps one that's the tenant's own", log[0] == 'insert into `invoices` (`number`, `contact_id`) values (?, ?) | ["Y",7]', log[0]);
check("…another tenant's id refused, nothing written", String(log.length) == "1" && (await failure(() => tenant.create({ number: "X", contact_id: 8 })))?.message == "A Bill of contact_id 8 can't be saved for contact_id 7." && log.length == 1);
check("…a model read from another tenant refused to save", (await failure(() => tenant.save(new Bill({ id: 9, contact_id: 8 }))))?.message == "A Bill of contact_id 8 can't be saved for contact_id 7.");
log.length = 0;
answer = sql => sql.startsWith("insert") ? { write: { affectedRows: 1, insertId: 99 } } : { rows: [] };
const created = await tenant.firstOrCreate({ number: "N" });
check("firstOrCreate(): looked up within the tenant, made with its id when there's none", log[0] == "select * from `invoices` where `invoices`.`contact_id` = ? and `number` = ? limit 1 | [7,\"N\"]" && log[1] == 'insert into `invoices` (`number`, `contact_id`) values (?, ?) | ["N",7]' && created.getAttributes().contact_id === 7, log.join(" || "));
check("a model without a tenant: forTenant() refuses, naming how", (await failure(() => Invoice.forTenant(1)))?.message == 'Invoice has no tenant: name its column, as Model.table("invoices", { tenant: "school_id" }).');

// ---------- MySQL ----------
const connection = {
  driver: "mysql",
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const live = new Application({ providers: [DatabaseServiceProvider], config: { database: { default: "mysql", connections: { mysql: connection } } } });
const reachable = await live.make(DatabaseManager).select("select 1").then(() => true, error => error);

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
  await live.terminate();
} else {
  for(const table of ["coven_rel_member_team", "coven_rel_lines", "coven_rel_bills", "coven_rel_people", "coven_rel_teams", "coven_rel_members"])
    await Schema.dropIfExists(table);

  await Schema.create("coven_rel_people", table => {
    table.id();
    table.string("name");
    table.foreignId("parent_id").nullable();
  });
  await Schema.create("coven_rel_bills", table => {
    table.id();
    table.foreignId("person_id").constrained("coven_rel_people").cascadeOnDelete();
    table.string("status").default("draft");
  });
  await Schema.create("coven_rel_lines", table => {
    table.id();
    table.foreignId("bill_id").constrained("coven_rel_bills").cascadeOnDelete();
    table.bigInteger("amount");
  });
  await Schema.create("coven_rel_teams", table => {
    table.id();
    table.string("name");
  });
  await Schema.create("coven_rel_members", table => {
    table.id();
    table.string("email");
  });
  await Schema.create("coven_rel_member_team", table => {
    table.foreignId("team_id").constrained("coven_rel_teams").cascadeOnDelete();
    table.foreignId("member_id").constrained("coven_rel_members").cascadeOnDelete();
    table.string("role").default("member");
    table.timestamps();
    table.primary(["team_id", "member_id"]);
  });

  class Person extends Model.table("coven_rel_people", { timestamps: false }) {
    relations = { bills: this.hasMany(() => Bill), parent: this.belongsTo(() => Person), children: this.hasMany(() => Person, { foreignKey: "parent_id" }) };
  }

  class Bill extends Model.table("coven_rel_bills", { timestamps: false }) {
    relations = { person: this.belongsTo(() => Person), lines: this.hasMany(() => Line) };
  }

  class Line extends Model.table("coven_rel_lines", { timestamps: false }) {}

  class Member extends Model.table("coven_rel_members", { timestamps: false }) {}

  class Team extends Model.table("coven_rel_teams", { timestamps: false }) {
    relations = { members: this.belongsToMany(() => Member, { table: "coven_rel_member_team", pivot: ["role"], timestamps: true }) };
  }

  const ama = await Person.create({ name: "Ama" });
  const kofi = await Person.create({ name: "Kofi", parent_id: ama.id });
  const bill = await ama.related("bills").create({ status: "sent" });
  await ama.related("bills").create({});
  await kofi.related("bills").create({ status: "sent" });
  await bill.related("lines").createMany([{ amount: 500 }, { amount: 250 }]);
  check("MySQL: related().create(): the parent's key filled in", bill.person_id == ama.id && await Bill.where("person_id", ama.id).count() == 2 && await Line.where("bill_id", bill.id).count() == 2);

  const people = await Person.with("bills.lines", "parent", "children").orderBy("id").get();
  check("MySQL: with(), nested, a model's relation to itself both ways", people[0].bills.length == 2 && people[0].bills.firstWhere("id", bill.id).lines.sum("amount") == 750 && people[1].parent.name == "Ama" && people[0].parent === null && people[0].children.pluck("name").join() == "Kofi");

  const sent = await Person.with({ bills: query => query.where("status", "sent") }).orderBy("id").get();
  check("MySQL: a constrained with()", sent[0].bills.length == 1 && sent[1].bills.length == 1);

  check("MySQL: related() queries", await ama.related("bills").where("status", "draft").count() == 1 && (await bill.related("person").first()).name == "Ama" && (await bill.related("lines").orderByDesc("amount").first()).amount == 500);

  const counted = await Person.withCount("bills").whereHas("bills", query => query.where("status", "sent")).orderBy("id").get();
  check("MySQL: whereHas() and withCount()", counted.length == 2 && counted[0].bills_count == 2 && counted[1].bills_count == 1);
  check("MySQL: has() with a count, doesntHave()", (await Person.has("bills", ">", 1).pluck("name")).join() == "Ama" && (await Person.doesntHave("parent").pluck("name")).join() == "Ama" && (await Person.whereDoesntHave("bills", query => query.where("status", "draft")).pluck("name")).join() == "Kofi");

  const orphan = await Bill.create({ person_id: ama.id });
  orphan.related("person").associate(kofi);
  await orphan.save();
  check("MySQL: associate(): the key set, the relation loaded; saved", orphan.person.name == "Kofi" && (await Bill.findOrFail(orphan.id)).person_id == kofi.id);

  const team = await Team.create({ name: "Books" });
  const [m1, m2, m3] = [await Member.create({ email: "a@x" }), await Member.create({ email: "b@x" }), await Member.create({ email: "c@x" })];
  await team.related("members").attach([m1.id, m2], { role: "owner" });
  const loaded = await team.load("members");
  check("MySQL: attach() by key or model; the pivot read, its timestamps set", loaded.members.length == 2 && loaded.members.every(member => member.pivot.role == "owner" && member.pivot.created_at) && (await Team.with("members").first()).members.length == 2);

  const synced = await team.related("members").sync({ [m2.id]: { role: "member" }, [m3.id]: { role: "member" } });
  check("MySQL: sync(): attached, detached, updated", JSON.stringify(synced) == JSON.stringify({ attached: [m3.id], detached: [m1.id], updated: [m2.id] }) && (await team.related("members").orderBy("email").pluck("email")).join() == "b@x,c@x");
  check("MySQL: updateExistingPivot() and detach()", await team.related("members").updateExistingPivot(m3, { role: "owner" }) == 1 && (await team.related("members").where("coven_rel_member_team.role", "owner").pluck("email")).join() == "c@x" && await team.related("members").detach(m2.id) == 1 && await team.related("members").count() == 1);
  check("MySQL: whereHas() through a pivot", (await Team.whereHas("members", query => query.where("email", "c@x")).count()) == 1);

  for(const table of ["coven_rel_member_team", "coven_rel_lines", "coven_rel_bills", "coven_rel_people", "coven_rel_teams", "coven_rel_members"])
    await Schema.dropIfExists(table);

  await live.terminate();
}

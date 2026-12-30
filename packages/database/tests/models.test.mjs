// Models (H10), step 4: attributes as properties through their casts, what's dirty, toJSON(), saving,
// updating and deleting with their events and timestamps, the statics' queries, models from rows — on a fake
// driver, its SQL checked — then the same on MySQL, when there's MySQL at DB_HOST (as database.test.mjs says),
// skipped otherwise.
import { test } from "node:test";
import { inspect } from "node:util";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Collection, DatabaseManager, DatabaseServiceProvider, Model, ModelNotFoundError, ModelQuery, Schema } = await import("@coven-js/database");

const rejection = promise => promise.then(() => null, error => error);
const settings = { driver: "mysql", host: "127.0.0.1", port: 3306, database: "ledger", username: "root", password: "" };

// An app whose database manager is a fake driver's, answering from `answer(sql)`.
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
app.instance(DatabaseManager, new DatabaseManager({ default: "x", connections: { x: settings } }, { driver: fake }));

const events = [];
const cents = { get: value => value === null ? null : { amount: Number(value) }, set: value => value?.amount ?? null };

class Invoice extends Model.table("invoices", {
  casts: { archived: "boolean", sent_at: "datetime", due_on: "date", meta: "json", total: cents, count: "integer" },
  hidden: ["secret"],
  appends: ["late"],
}) {
  get late() {
    return this.status == "sent";
  }

  label = "made";

  static booted() {
    events.push("booted");
    this.creating(invoice => events.push(`creating ${invoice.number}`));
  }
}

class Contact extends Model.table("contacts", { timestamps: false, primaryKey: "code", incrementing: false }) {}

// A value worked out of columns (H55): a getter, appended to its JSON, and a setter that writes the columns back; scopes, static methods of the query.
class Person extends Model.table("contacts", {
  timestamps: false,
  appends: ["title", "initials"],
}) {
  scopeNamed(query, name) {
    return query.where("name", name);
  }

  scopeReachable(query) {
    return query.whereNotNull("email").orderBy("name");
  }

  get title() {
    return `${this.name} <${this.email ?? "no email"}>`;
  }

  set title(value) {
    const [, name, email] = /^(.*) <(.*)>$/.exec(value) ?? [];

    this.name = name;
    this.email = email;
  }

  get initials() {
    return this.name.split(" ").map(word => word[0]).join("");
  }
}

class Typo extends Model.table("contacts", { timestamps: false, appends: ["ful_name"] }) {}

// ---------- Attributes ----------
const invoice = new Invoice({ number: "INV-1", archived: true, total: { amount: 1250 }, sent_at: new Date(Date.UTC(2026, 10, 21, 9, 30)), due_on: new Date(Date.UTC(2026, 11, 1)), meta: { lines: 2 } });
check("a model's class boots once, before its first instance", events.join() == "booted");
check("attributes as properties, each read through its cast", invoice.number == "INV-1" && invoice.archived === true && invoice.total.amount == 1250 && invoice.sent_at.toISOString() == "2026-11-21T09:30:00.000Z" && invoice.due_on.toISOString() == "2026-12-01T00:00:00.000Z" && JSON.stringify(invoice.meta) == '{"lines":2}');
check("…held as the database holds them", JSON.stringify(invoice.getAttributes()) == '{"number":"INV-1","archived":1,"total":1250,"sent_at":"2026-11-21 09:30:00","due_on":"2026-12-01","meta":"{\\"lines\\":2}"}');
invoice.status = "sent";
invoice.count = "7.9";
check("…set as properties, through their casts; a missing one is undefined", invoice.getAttribute("status") == "sent" && invoice.count === 7 && invoice.missing === undefined && "status" in invoice && !("missing" in invoice));
check("its own members, getters and fields are its own, not attributes", invoice.late === true && invoice.label == "made" && !("label" in invoice.getAttributes()) && typeof invoice.save == "function");
check("toJSON(): cast attributes, the hidden left out, the appended added", JSON.stringify(Object.assign(new Invoice({ number: "A", secret: "x" }))) == '{"number":"A","late":false}' && invoice.toJSON().sent_at instanceof Date);
const shown = inspect(new Invoice({ number: "A", secret: "x" }));
check("inspect (H78): a model is shown by its class and its attributes as toJSON() has them, the hidden left out, not as a proxy", shown == "Invoice { number: 'A', late: false }" && !shown.includes("Proxy"));
check("…nested, a model in a collection or an object is shown so too, and past the depth as `[Invoice]`", inspect({ one: new Invoice({ number: "B" }) }) == "{ one: Invoice { number: 'B', late: false } }" && inspect({ a: { b: new Invoice({ number: "C" }) } }, { depth: 1 }).includes("[Invoice]"));
const ama = new Person({ name: "Ama Mensah", email: "ama@example.com" });
check("a custom attribute is a getter on the class: worked out of the columns, and in its JSON when appended (H55)", ama.title == "Ama Mensah <ama@example.com>" && JSON.stringify(ama) == '{"name":"Ama Mensah","email":"ama@example.com","title":"Ama Mensah <ama@example.com>","initials":"AM"}', JSON.stringify(ama));
ama.title = "Kofi Boateng <kofi@example.com>";
check("…and a setter writes the columns back, so the model is dirty by them, not by the attribute", ama.name == "Kofi Boateng" && ama.email == "kofi@example.com" && Object.keys(ama.getDirty()).sort().join() == "email,name" && !("title" in ama.getAttributes()));
check("an appended name the model has no getter for is an error, not a key left out", (() => { try { new Typo({ name: "A" }).toJSON(); return null; } catch(error) { return error.message; } })() == 'Typo appends "ful_name", which it has no getter for.');
check("spread and Object.keys() see its attributes", Object.keys(new Invoice({ number: "A", total: { amount: 1 } })).includes("total") && { ...new Invoice({ number: "B" }) }.number == "B");
check("a new model doesn't exist; it's dirty", !invoice.exists && invoice.isDirty() && invoice.isDirty("status") && !invoice.isDirty("secret"));
check("a class not made by Model.table(): an error that says so", (() => { try { class Loose extends Model {} new Loose(); return null; } catch(error) { return error.message; } })() == "Loose isn't a model: extend Model.table(\"…\").");

// A DECIMAL column comes from the database as text (`"41.50"`, so no digit is lost); the `float` cast reads it as a number, for a mark that's added or compared.
class Mark extends Model.table("marks", { timestamps: false, casts: { score: "float" } }) {}
const mark = new Mark({ score: 41.5 });
check("a number set through the `float` cast is held and read as one (H56)", mark.getAttributes().score === 41.5 && mark.score === 41.5);
answer = () => ({ rows: [{ id: 1, score: "41.50" }, { id: 2, score: null }] });
const marks = await Mark.all();
check("…a DECIMAL column, which the database gives as text (`\"41.50\"`), is read as a number; null stays null", marks[0].score === 41.5 && marks[1].score === null && marks.sum("score") == 41.5);

// ---------- Scopes (H55) ----------
log.length = 0;
answer = () => ({ rows: [] });
await Person.scope("named", "Ama").get();
await Person.query().scope("reachable").where("id", ">", 3).get();
await Person.where("parent_id", 1).scope("named", "Kofi").scope("reachable").get();
check("a scope constrains a query, with what it's given: `query.scope(Person.named, \"Ama\")`", log[0] == "select * from `contacts` where `name` = ? | [\"Ama\"]", log[0]);
check("…and chains, with the query's own methods and other scopes", log[1] == "select * from `contacts` where `email` is not null and `id` > ? order by `name` asc | [3]" && log[2] == "select * from `contacts` where `parent_id` = ? and `name` = ? and `email` is not null order by `name` asc | [1,\"Kofi\"]", log.slice(1).join("\n"));

// ---------- Saving ----------
answer = sql => sql.startsWith("insert") ? { write: { affectedRows: 1, insertId: 41 } } : sql.startsWith("update") || sql.startsWith("delete") ? { write: { affectedRows: 1, insertId: 0 } } : { rows: [] };
Invoice.saving(saving => events.push(`saving ${saving.exists}`));
Invoice.created(() => events.push("created"));
Invoice.saved(() => events.push("saved"));
Invoice.observe(class {
  updating(model) { events.push(`updating ${Object.keys(model.getDirty()).sort().join("+")}`); }
  updated() { events.push("updated"); }
  deleting(model) { events.push(`deleting ${model.id}`); return model.number != "KEEP"; }
  deleted() { events.push("deleted"); }
});

events.length = 0;
log.length = 0;
check("save() inserts a new model: true", await invoice.save() === true);
check("…its columns, with created_at and updated_at in UTC; the key the database made", /^insert into `invoices` \(`number`, `archived`, `total`, `sent_at`, `due_on`, `meta`, `status`, `count`, `updated_at`, `created_at`\) values \(\?, \?, \?, \?, \?, \?, \?, \?, \?, \?\) \| \["INV-1",1,1250,"2026-11-21 09:30:00","2026-12-01","\{\\"lines\\":2\}","sent",7,"\d{4}-\d\d-\d\d \d\d:\d\d:\d\d","\d{4}-\d\d-\d\d \d\d:\d\d:\d\d"\]$/.test(log[0]) && invoice.id === 41, log[0]);
check("…saving, creating, created, saved; it exists, was recently created, and is clean", events.join() == "saving false,creating INV-1,created,saved" && invoice.exists && invoice.wasRecentlyCreated && !invoice.isDirty() && invoice.created_at instanceof Date);

events.length = 0;
log.length = 0;
await invoice.save();
check("save() with nothing changed runs no query, saving and saved only", log.length == 0 && events.join() == "saving true,saved");

invoice.status = "paid";
invoice.archived = false;
events.length = 0;
await invoice.save();
check("save() updates what changed, and updated_at (set after updating, as Laravel's is, and left out when it's the same second), by its key", /^update `invoices` set `archived` = \?, `status` = \?(, `updated_at` = \?)? where `id` = \? \| \[0,"paid",("\d{4}-\d\d-\d\d \d\d:\d\d:\d\d",)?41\]$/.test(log.at(-1)) && events.join() == "saving true,updating archived+status,updated,saved", log.at(-1) + events.join());
check("…wasChanged() and getChanges() say what it changed", invoice.wasChanged("status") && !invoice.wasChanged("number") && "archived" in invoice.getChanges());

Invoice.updating(model => model.status != "void");
invoice.status = "void";
log.length = 0;
check("a listener that gives back false stops the save: false, no query, still dirty", await invoice.save() === false && log.length == 0 && invoice.isDirty("status"));
invoice.status = "paid";

log.length = 0;
events.length = 0;
check("delete(): by its key, deleting and deleted; it no longer exists", await invoice.delete() === true && log.at(-1) == "delete from `invoices` where `id` = ? | [41]" && events.join() == "deleting 41,deleted" && !invoice.exists);
check("…delete() of a model that doesn't exist: false", await invoice.delete() === false);
const kept = new Invoice({ number: "KEEP" });
await kept.save();
check("…a deleting listener that gives back false stops it", await kept.delete() === false && kept.exists);

const contact = new Contact({ code: "C-1", name: "Ama" });
log.length = 0;
await contact.save();
check("a model without timestamps, its own key: inserted as it is, its key kept", log[0] == 'insert into `contacts` (`code`, `name`) values (?, ?) | ["C-1","Ama"]' && contact.getKey() == "C-1");
contact.name = "Ama Mensah";
await contact.save();
check("…updated by its own key", log.at(-1) == 'update `contacts` set `name` = ? where `code` = ? | ["Ama Mensah","C-1"]');

// ---------- Querying ----------
answer = sql => sql.startsWith("select") ? { rows: [{ id: 4, number: "INV-4", archived: 1, status: "sent", total: 900, sent_at: "2026-11-01 08:00:00" }, { id: 5, number: "INV-5", archived: 0, status: "sent", total: 100, sent_at: null }] } : { write: { affectedRows: 2, insertId: 0 } };

const query = Invoice.where("status", "sent");
check("statics give a model query", query instanceof ModelQuery && query.toSql().sql == "select * from `invoices` where `status` = ?");
const sent = await Invoice.where("status", "sent").orderBy("number").get();
check("get(): a collection of models, read from rows, existing and clean", sent instanceof Collection && sent.length == 2 && sent[0] instanceof Invoice && sent[0].exists && !sent[0].isDirty() && sent[0].archived === true && sent[0].sent_at instanceof Date && sent[1].sent_at === null && sent.pluck("number").join() == "INV-4,INV-5");
log.length = 0;
const found = await Invoice.find(4);
check("find(): by the table's key", found instanceof Invoice && found.id == 4 && log[0] == "select * from `invoices` where `invoices`.`id` = ? limit 1 | [4]");
await Invoice.findMany([4, 5]);
check("findMany()", log.at(-1) == "select * from `invoices` where `invoices`.`id` in (?, ?) | [4,5]");
await Invoice.whereIn("status", ["sent"]).whereNotNull("sent_at").latest().first();
check("whereIn(), whereNotNull(), latest(), first()", log.at(-1) == 'select * from `invoices` where `status` in (?) and `sent_at` is not null order by `created_at` desc limit 1 | ["sent"]');
const cloned = Invoice.where("status", "sent").clone();
check("clone() of a model query is a model query", cloned instanceof ModelQuery && (await cloned.get())[0] instanceof Invoice);
const rows = await Invoice.query().select("id", "number").get();
check("select() gives a plain builder, its rows rows", !(rows[0] instanceof Invoice) && rows[0].number == "INV-4");
await Invoice.where("status", "draft").update({ status: "sent" });
check("a model query's update(): updated_at with it, no events", /^update `invoices` set `status` = \?, `updated_at` = \? where `status` = \? \| \["sent","[\d -:]+","draft"\]$/.test(log.at(-1)));

answer = () => ({ rows: [] });
const missing = await rejection(Invoice.findOrFail(9));
check("findOrFail() of none: a ModelNotFoundError, a 404 naming the model and id", missing instanceof ModelNotFoundError && missing.httpStatus == 404 && missing.message == "No query results for model [Invoice] 9." && (await rejection(Invoice.where("status", "x").firstOrFail())).message == "No query results for model [Invoice].");
const made = await Invoice.firstOrNew({ number: "INV-9" }, { status: "draft" });
check("firstOrNew(): a new model of both, unsaved, when none is found", !made.exists && made.number == "INV-9" && made.status == "draft");

// ---------- MySQL ----------
const connection = {
  ...settings,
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
  await Schema.dropIfExists("coven_model_invoices");
  await Schema.create("coven_model_invoices", table => {
    table.id();
    table.string("number", 20).unique();
    table.enum("status", ["draft", "sent", "paid"]).default("draft");
    table.boolean("archived").default(false);
    table.bigInteger("total");
    table.json("meta").nullable();
    table.dateTime("sent_at").nullable();
    table.timestamps();
  });

  class Bill extends Model.table("coven_model_invoices", { casts: { archived: "boolean", sent_at: "datetime" } }) {}

  const bill = await Bill.create({ number: "B-1", total: 1250, meta: { lines: [1, 2] }, sent_at: new Date(Date.UTC(2026, 10, 21, 9, 30, 15)) });
  check("MySQL: create() inserts, and gives the model with its key", bill instanceof Bill && bill.id > 0 && bill.exists);

  const read = await Bill.findOrFail(bill.id);
  check("MySQL: read back: its defaults, casts, JSON and timestamps", read.status == "draft" && read.archived === false && read.total === 1250 && JSON.stringify(read.meta) == '{"lines":[1,2]}' && read.sent_at.toISOString() == "2026-11-21T09:30:15.000Z" && read.created_at instanceof Date && Math.abs(read.created_at.getTime() - Date.now()) < 5000);

  read.status = "sent";
  read.archived = true;
  read.meta = { lines: [3] };
  check("MySQL: save() updates what changed", await read.save() && (await read.fresh()).status == "sent" && (await Bill.find(bill.id)).archived === true && JSON.stringify((await Bill.find(bill.id)).meta) == '{"lines":[3]}');

  await bill.refresh();
  check("MySQL: refresh() reads it again", bill.status == "sent" && !bill.isDirty());

  const again = await Bill.firstOrCreate({ number: "B-1" }, { total: 1 });
  const other = await Bill.firstOrCreate({ number: "B-2" }, { total: 2 });
  check("MySQL: firstOrCreate(): the one there is, or one made", again.id == bill.id && !again.wasRecentlyCreated && other.wasRecentlyCreated && other.total == 2);

  const updated = await Bill.updateOrCreate({ number: "B-2" }, { total: 22 });
  check("MySQL: updateOrCreate()", updated.id == other.id && (await Bill.find(other.id)).total == 22);

  const all = await Bill.where("total", ">", 0).orderBy("number").get();
  check("MySQL: a model query: a collection of models, summed", all.length == 2 && all.sum("total") == 1272 && all.pluck("number").join() == "B-1,B-2");

  const count = await Bill.query().where("status", "draft").update({ status: "paid" });
  check("MySQL: a model query's update()", count == 1 && (await Bill.where("status", "paid").count()) == 1);

  await live.make(DatabaseManager).transaction(async () => {
    const locked = await Bill.query().where("number", "B-1").lockForUpdate().firstOrFail();
    locked.total += 100;
    await locked.save();
  });
  check("MySQL: models in a transaction", (await Bill.findOrFail(bill.id)).total == 1350);

  check("MySQL: destroy(): each deleted", await Bill.destroy(bill.id, other.id, 999) == 2 && await Bill.count() == 0);

  await Schema.drop("coven_model_invoices");
  await live.terminate();
}

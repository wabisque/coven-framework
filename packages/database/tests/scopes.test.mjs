// Scopes and observers on models (H55): local scopes by name (`scopeNamed`, `Contact.scope("named", …)`), global scopes — a class in `scopedBy`, or added
// in `booted()` by name or class — applied when a query runs and to relations, `has()` and `withCount()`, left out by `withoutGlobalScope()`;
// observers in `observedBy`. SQL checked on a fake driver; then, when there's MySQL at DB_HOST (as database.test.mjs says), the same on real tables.
import { test } from "node:test";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, Model, Schema } = await import("@coven-js/database");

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
const tables = {
  contacts: [{ id: 7, name: "Ama", email: "ama@example.com", parent_id: null }, { id: 8, name: "Kofi", email: "kofi@example.com", parent_id: 7 }],
  invoices: [{ id: 1, contact_id: 7, status: "sent" }],
};
const answer = sql => {
  if(/^(insert)/.test(sql))
    return { write: { affectedRows: 1, insertId: 9 } };
  if(/^(update|delete)/.test(sql))
    return { write: { affectedRows: 1, insertId: 0 } };

  const table = /from `(\w+)`/.exec(sql)?.[1];

  return { rows: table && !sql.startsWith("select count") && !sql.startsWith("select exists") ? tables[table] ?? [] : [{ aggregate: 1 }] };
};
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

const seen = [];

class HasEmail {
  apply(query) {
    query.whereNotNull("email");
  }
}

class ContactObserver {
  created(contact) {
    seen.push(`class ${contact.name}`);
  }
}

class Contact extends Model.table("contacts", {
  timestamps: false,
  scopedBy: [HasEmail],
  observedBy: [ContactObserver, { created: contact => seen.push(`object ${contact.name}`), deleted: contact => seen.push(`deleted ${contact.id}`) }],
}) {
  relations = { invoices: this.hasMany(() => Invoice), children: this.hasMany(() => Contact, { foreignKey: "parent_id" }) };

  scopeNamed(query, name) {
    return query.where("name", name);
  }

  scopeReachable(query) {
    return query.whereNotNull("email").orderBy("name");
  }
}

class Invoice extends Model.table("invoices", { timestamps: false }) {
  relations = { contact: this.belongsTo(() => Contact) };

  static booted() {
    this.addGlobalScope("sent", query => query.where("status", "sent"));
  }
}

class Staff extends Contact {}

const sql = async run => {
  log.length = 0;
  await run();

  return log.map(line => line.replace(/ \| .*$/, ""));
};
const withBindings = async run => {
  log.length = 0;
  await run();

  return log.join("\n");
};

// ---------- Local scopes ----------
check("a local scope is a method `scopeNamed(query, name)`, called by its name without `scope`: `Contact.scope(\"named\", \"Ama\")`", (await withBindings(() => Contact.scope("named", "Ama").get())) == "select * from `contacts` where `name` = ? and `email` is not null | [\"Ama\"]");
check("…chained on a query, with its own methods and other scopes", (await withBindings(() => Contact.where("id", ">", 3).scope("reachable").scope("named", "Kofi").get())) == "select * from `contacts` where `id` > ? and `email` is not null and `name` = ? and `email` is not null order by `name` asc | [3,\"Kofi\"]");
check("a scope that isn't there is an error that names the method to write", (await failure(() => Contact.query().scope("nope"))).message == 'Contact has no scope "nope": give it a method scopeNope(query, …).');

// ---------- Global scopes ----------
check("a global scope in `scopedBy`: a class made once, applied to every query of the model", (await sql(() => Contact.where("id", 7).first())).join() == "select * from `contacts` where `id` = ? and `email` is not null limit 1");
check("…not stacked by running the query again, or by counting after reading", await (async () => {
  const query = Contact.where("name", "Ama");
  const once = query.toSql().sql;

  await query.get();
  await query.count();

  return query.toSql().sql == once && log.at(-1) == "select count(*) as `aggregate` from `contacts` where `name` = ? and `email` is not null | [\"Ama\"]" && once.split("is not null").length == 2;
})(), log.at(-1));
check("the query's own `or` stays inside its group, so it can't reach the scope's", Contact.where("name", "Ama").orWhere("name", "Kofi").toSql().sql == "select * from `contacts` where (`name` = ? or `name` = ?) and `email` is not null");
check("a scope added in booted() by name: a closure", (await sql(() => Invoice.where("contact_id", 7).get())).join() == "select * from `invoices` where `contact_id` = ? and `status` = ?");
check("withoutGlobalScope(): by class, or by name; withoutGlobalScopes(): all of them", Contact.withoutGlobalScope(HasEmail).toSql().sql == "select * from `contacts`" && Invoice.withoutGlobalScope("sent").toSql().sql == "select * from `invoices`" && Contact.query().where("id", 1).withoutGlobalScopes().toSql().sql == "select * from `contacts` where `id` = ?" && Invoice.query().withoutGlobalScope("sent").withoutGlobalScope("other").toSql().sql == "select * from `invoices`");
check("a select, or a join, gives a plain builder — with the scopes applied, as they'd be lost otherwise", Contact.query().select("id", "name").toSql().sql == "select `id`, `name` from `contacts` where `email` is not null" && Contact.query().join("invoices", "invoices.contact_id", "contacts.id").toSql().sql.endsWith("where `email` is not null"));
check("a subclass has its parent's scopes", Staff.query().toSql().sql == "select * from `contacts` where `email` is not null");

check("update() and delete() of a query are scoped; an instance's save(), delete() and refresh() aren't, so a model the scope hides can still be kept up", await (async () => {
  const lines = await sql(async () => {
    await Contact.where("id", 7).update({ name: "A" });
    await Contact.where("id", 7).delete();
  });
  const kept = await sql(async () => {
    const contact = (await Contact.withoutGlobalScopes().first());

    contact.name = "Changed";
    await contact.save();
    await contact.refresh();
    await contact.fresh();
    await contact.delete();
  });

  return lines.join() == "update `contacts` set `name` = ? where `id` = ? and `email` is not null,delete from `contacts` where `id` = ? and `email` is not null"
    && kept.join() == "select * from `contacts` limit 1,update `contacts` set `name` = ? where `id` = ?,select * from `contacts` where `id` = ? limit 1,select * from `contacts` where `id` = ? limit 1,delete from `contacts` where `id` = ?";
})(), log.join("\n"));

check("a relation's rows have its model's scopes: eager loading, related()", await (async () => {
  const lines = await sql(async () => {
    await Contact.with("invoices").get();
    await (await Contact.withoutGlobalScopes().first()).related("invoices").get();
  });

  return lines.join("\n") == "select * from `contacts` where `email` is not null\nselect * from `invoices` where `invoices`.`contact_id` in (?, ?) and `status` = ?\nselect * from `contacts` limit 1\nselect * from `invoices` where `invoices`.`contact_id` = ? and `status` = ?";
})(), log.join("\n"));
check("…a withoutGlobalScope() before with() goes on to the query it gives", (await sql(() => Contact.withoutGlobalScope(HasEmail).with("invoices").get()))[0] == "select * from `contacts`");
check("has(), whereHas() and withCount() count only the related model's scoped rows", await (async () => {
  const lines = await sql(async () => {
    await Contact.withoutGlobalScopes().has("invoices").get();
    await Contact.withoutGlobalScopes().withCount("invoices").get();
  });

  return lines[0].includes("exists (select * from `invoices` where `invoices`.`contact_id` = `contacts`.`id` and `status` = ?)") && lines[1].includes("(select count(*) as `aggregate` from `invoices` where `invoices`.`contact_id` = `contacts`.`id` and `status` = ?) as `invoices_count`");
})(), log.join("\n"));

// ---------- Observers in the options ----------
seen.length = 0;
await Contact.create({ name: "Esi", email: "esi@example.com" });
const found = await Contact.withoutGlobalScopes().first();
await found.delete();
check("`observedBy`: classes (made once) and objects, as Model.observe() takes them, registered when the model boots", seen.join() == "class Esi,object Esi,deleted 7", seen.join());
check("…and a subclass has its parent's", await (async () => {
  seen.length = 0;
  await Staff.create({ name: "Yaw", email: "yaw@example.com" });

  return seen.join() == "class Yaw,object Yaw";
})(), seen.join());

// ---------- On MySQL ----------
const connection = {
  driver: "mysql",
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const probe = new DatabaseManager({ default: "mysql", connections: { mysql: connection } });
const reachable = await probe.select("select 1").then(() => true, error => error);
await probe.disconnect();

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  const live = new DatabaseManager({ default: "mysql", connections: { mysql: connection } });
  const real = new Application({ providers: [DatabaseServiceProvider], config: {} });

  real.instance(DatabaseManager, live);

  const builder = live.connection().schema();

  try {
    for(const name of ["coven_scp_member_team", "coven_scp_bills", "coven_scp_teams", "coven_scp_members", "coven_scp_people"])
      await builder.dropIfExists(name);

    await builder.create("coven_scp_people", table => {
      table.id();
      table.string("name");
      table.boolean("active").default(true);
    });
    await builder.create("coven_scp_bills", table => {
      table.id();
      table.foreignId("person_id").constrained("coven_scp_people");
      table.boolean("void").default(false);
    });
    await builder.create("coven_scp_teams", table => {
      table.id();
      table.string("name");
    });
    await builder.create("coven_scp_members", table => {
      table.id();
      table.string("name");
      table.boolean("active").default(true);
    });
    await builder.create("coven_scp_member_team", table => {
      table.foreignId("team_id").constrained("coven_scp_teams");
      table.foreignId("member_id").constrained("coven_scp_members");
      table.primary(["team_id", "member_id"]);
    });

    class Active {
      apply(query) {
        query.where("active", 1);
      }
    }

    class Person extends Model.table("coven_scp_people", { timestamps: false, scopedBy: [Active] }) {
      relations = { bills: this.hasMany(() => Bill) };
    }

    class Bill extends Model.table("coven_scp_bills", { timestamps: false }) {
      relations = { person: this.belongsTo(() => Person) };

      static booted() {
        this.addGlobalScope("void", query => query.where("void", 0));
      }
    }

    class Member extends Model.table("coven_scp_members", { timestamps: false, scopedBy: [Active] }) {}

    class Team extends Model.table("coven_scp_teams", { timestamps: false }) {
      relations = { members: this.belongsToMany(() => Member, { table: "coven_scp_member_team" }) };
    }

    const ama = await Person.create({ name: "Ama" });
    const gone = await Person.create({ name: "Gone", active: false });
    await Bill.create({ person_id: ama.id });
    await Bill.create({ person_id: ama.id, void: true });
    await Bill.create({ person_id: gone.id });

    check("MySQL: a global scope hides rows from every read: all(), find(), count()", (await Person.all()).length == 1 && await Person.find(gone.id) === null && await Person.count() == 1 && await Person.withoutGlobalScope(Active).count() == 2);
    check("MySQL: …and an `or` can't get past it", (await Person.where("name", "Gone").orWhere("name", "Ama").get()).length == 1);
    check("MySQL: …the related model's scopes apply to a relation's rows, eager loaded or related()", (await Person.with("bills").first()).bills.length == 1 && await ama.related("bills").count() == 1 && (await Bill.withoutGlobalScope("void").count()) == 3);
    check("MySQL: …to has(), whereHas() and withCount()", (await Person.withoutGlobalScopes().has("bills").count()) == 2 && (await Person.withoutGlobalScopes().withCount("bills").orderBy("id").get()).map(person => person.bills_count).join() == "1,1" && (await Person.withoutGlobalScope(Active).whereHas("bills", query => query.where("person_id", gone.id)).count()) == 1);
    check("MySQL: …a model the scope hides can still be refreshed, saved and deleted", await (async () => {
      const hidden = await Person.withoutGlobalScopes().where("id", gone.id).first();

      hidden.name = "Renamed";
      await hidden.save();
      await hidden.refresh();

      return hidden.name == "Renamed" && (await Person.withoutGlobalScopes().where("id", gone.id).first()).name == "Renamed";
    })());

    const team = await Team.create({ name: "Staff" });
    const kept = await Member.create({ name: "Kept" });
    const off = await Member.create({ name: "Off", active: false });
    await team.related("members").attach([kept.id, off.id]);
    check("MySQL: a belongs-to-many reads the related model's scopes; attach() writes the pivot whatever they say", (await team.related("members").get()).length == 1 && await live.connection().table("coven_scp_member_team").count() == 2);
    await team.related("members").detach(off.id);
    check("MySQL: …detach() too, of a member the scope hides", await live.connection().table("coven_scp_member_team").count() == 1);
  } finally {
    for(const name of ["coven_scp_member_team", "coven_scp_bills", "coven_scp_teams", "coven_scp_members", "coven_scp_people"])
      await builder.dropIfExists(name);

    await live.disconnect();
  }
}

void Schema;

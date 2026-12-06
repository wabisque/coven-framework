// The schema builder and migrations (H12), step 3: the SQL a blueprint compiles to, then — when there's MySQL
// at DB_HOST, as database.test.mjs says, skipped otherwise — tables made, changed and asked about, and the
// database's commands through the console kernel: migrate, its status, rolling back, resetting, refreshing,
// fresh, seeding, making migrations and seeders, and the tables' types written.
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider, Expression, Model, Schema, tableTypes } = await import("@coven-js/database");

const schema_dropSchool = async builder => {
  for(const name of ["sessions", "payments", "bands", "guardians", "years", "users", "schools"])
    await builder.dropIfExists(`coven_sch_${name}`);
};
const rejection = promise => promise.then(() => null, error => error);
const settings = { driver: "mysql", host: "127.0.0.1", port: 3306, database: "ledger", username: "root", password: "" };

// ---------- What a blueprint compiles to ----------
const statements = [];
const fake = () => ({
  async query(sql) {
    statements.push(sql);
    return sql.startsWith("select") ? { rows: [] } : { write: { affectedRows: 0, insertId: 0 } };
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});
const schema = new DatabaseManager({ default: "x", connections: { x: settings } }, { driver: fake }).connection().schema();
const compiled = async run => {
  statements.length = 0;
  await run();
  return [...statements];
};

const created = await compiled(() => schema.create("invoices", table => {
  table.id();
  table.string("number", 20).unique();
  table.foreignId("contact_id").constrained().cascadeOnDelete();
  table.foreignId("category_id").nullable().constrained().nullOnDelete();
  table.enum("status", ["draft", "it's sent"]).default("draft");
  table.bigInteger("total").default(0);
  table.decimal("rate", 8, 4).nullable();
  table.boolean("archived").default(false);
  table.json("meta").nullable();
  table.uuid().default(new Expression("(uuid())"));
  table.text("notes").nullable().comment("Said 'as is'");
  table.timestamp("issued_at", 3).useCurrent().useCurrentOnUpdate();
  table.timestamps();
  table.index(["status", "issued_at"]);
  table.engine = "InnoDB";
}));
check("create(): the table and its columns, then its indexes and keys", JSON.stringify(created) == JSON.stringify([
  "create table `invoices` (`id` bigint unsigned not null auto_increment primary key, `number` varchar(20) not null, `contact_id` bigint unsigned not null, `category_id` bigint unsigned null, `status` enum('draft', 'it''s sent') not null default 'draft', `total` bigint not null default 0, `rate` decimal(8, 4) null, `archived` tinyint(1) not null default 0, `meta` json null, `uuid` char(36) not null default (uuid()), `notes` text null comment 'Said ''as is''', `issued_at` timestamp(3) not null default current_timestamp(3) on update current_timestamp(3), `created_at` timestamp null, `updated_at` timestamp null) engine = InnoDB",
  "alter table `invoices` add unique `invoices_number_unique`(`number`)",
  "alter table `invoices` add index `invoices_status_issued_at_index`(`status`, `issued_at`)",
  "alter table `invoices` add constraint `invoices_contact_id_foreign` foreign key (`contact_id`) references `contacts` (`id`) on delete cascade",
  "alter table `invoices` add constraint `invoices_category_id_foreign` foreign key (`category_id`) references `categories` (`id`) on delete set null",
]), created.join("\n"));

const changed = await compiled(() => schema.table("invoices", table => {
  table.date("due_on").nullable().after("total");
  table.string("number", 30).change();
  table.dropColumn("rate", "meta");
  table.renameColumn("notes", "memo");
  table.dropUnique(["number"]);
  table.dropForeign("invoices_contact_id_foreign");
  table.dropConstrainedForeignId("category_id");
  table.foreign("account_id").references("code").on("accounts").restrictOnDelete().cascadeOnUpdate();
  table.primary(["id", "number"]);
  table.rename("bills");
}));
check("table(): columns added, changed, dropped and renamed, indexes and keys, and the table renamed, in order", JSON.stringify(changed) == JSON.stringify([
  "alter table `invoices` add `due_on` date null after `total`",
  "alter table `invoices` modify `number` varchar(30) not null",
  "alter table `invoices` drop `rate`, drop `meta`",
  "alter table `invoices` rename column `notes` to `memo`",
  "alter table `invoices` drop index `invoices_number_unique`",
  "alter table `invoices` drop foreign key `invoices_contact_id_foreign`",
  "alter table `invoices` drop foreign key `invoices_category_id_foreign`",
  "alter table `invoices` drop `category_id`",
  "alter table `invoices` add primary key (`id`, `number`)",
  "rename table `invoices` to `bills`",
  "alter table `invoices` add constraint `invoices_account_id_foreign` foreign key (`account_id`) references `accounts` (`code`) on delete restrict on update cascade",
]), changed.join("\n"));

check("drops and renames", JSON.stringify(await compiled(async () => {
  await schema.drop("a");
  await schema.dropIfExists("b");
  await schema.rename("c", "d");
})) == '["drop table `a`","drop table if exists `b`","rename table `c` to `d`"]');
check("a foreignId() table's name made plural as Laravel's: `category_id` → categories, `box_id` → boxes", (await compiled(() => schema.create("t", table => {
  table.foreignId("box_id").constrained();
}))).at(-1).includes("references `boxes` (`id`)"));
check("create() with no columns, and a foreign key with no table: errors", (await rejection(schema.create("t", () => {})))?.message == 'Schema.create("t") was given no columns.' && (await rejection(schema.table("t", table => table.foreign("x_id"))))?.message == 'The foreign key t_x_id_foreign doesn\'t say the table it references: add .on("table").');

// Generated columns and CHECK constraints.
const generated = await compiled(() => schema.create("years", table => {
  table.id();
  table.bigInteger("school_id").unsigned();
  table.boolean("is_current").default(false);
  table.tinyInteger("current_marker").nullable().storedAs("if(is_current = 1, 1, null)");
  table.string("initials", 3).virtualAs(new Expression("left(`name`, 3)"));
  table.date("start_date");
  table.date("end_date");
  table.integer("total").check("total >= 0");
  table.unique(["school_id", "current_marker"]);
  table.check("ck_years_dates", "end_date > start_date");
}));
check("storedAs() and virtualAs(): `as (expression) stored` or `virtual` after the type, before null; check(): a named constraint added", generated[0].includes("`current_marker` tinyint as (if(is_current = 1, 1, null)) stored null,") && generated[0].includes("`initials` varchar(3) as (left(`name`, 3)) virtual not null,") && generated.includes("alter table `years` add constraint `ck_years_dates` check (end_date > start_date)") && generated.includes("alter table `years` add constraint `years_total_check` check (total >= 0)") && generated.includes("alter table `years` add unique `years_school_id_current_marker_unique`(`school_id`, `current_marker`)"), generated.join("\n"));
check("…dropCheck()", (await compiled(() => schema.table("years", table => table.dropCheck("ck_years_dates"))))[0] == "alter table `years` drop check `ck_years_dates`");
check("…what MySQL refuses is refused first: a generated column with a default, an Expression with bindings, a check with no name", (await rejection(schema.create("t", table => table.integer("a").default(1).storedAs("1"))))?.message.includes("can't have a default") && (await rejection(schema.create("t", table => table.integer("a").virtualAs(new Expression("? + 1", [1])))))?.message.includes("can't bind them") && (await rejection(schema.create("t", table => { table.integer("a"); table.check("", "a > 0"); })))?.message.includes("needs a name"));

// ---------- Views and triggers (H57) ----------
const students = () => schema.connection.table("students");
const view = async (...args) => (await compiled(() => schema.createView(...args)))[0];
check("createView(): a view of SQL, a query builder's query — its values written into it, quoted, as a view has no placeholders — or raw SQL", await view("passing", "select id, score from grades where score >= 50;") == "create view `passing` as select id, score from grades where score >= 50"
  && await view("active_students", students().where("status", "active").where("grade", ">", 3).where("born", ">=", new Date(Date.UTC(2010, 0, 5))).whereNull("left_on")) == "create view `active_students` as select * from `students` where `status` = 'active' and `grade` > 3 and `born` >= '2010-01-05 00:00:00' and `left_on` is null"
  && await view("raw_view", new Expression("select ? as a, 'is it ?' as b", ["it's"])) == "create view `raw_view` as select 'it''s' as a, 'is it ?' as b");
check("…columns, `with check option` (cascaded, or local), and create or replace", await view("v", "select 1 as a, 2 as b", { columns: ["x", "y"], check: true }) == "create view `v` (`x`, `y`) as select 1 as a, 2 as b with cascaded check option"
  && await view("v", "select 1", { check: "local" }) == "create view `v` as select 1 with local check option"
  && (await compiled(() => schema.createOrReplaceView("v", "(select 1) union (select 2)")))[0] == "create or replace view `v` as (select 1) union (select 2)");
check("…what isn't a select, a name that isn't there, values that don't match the placeholders, and bytes: refused first", (await rejection(schema.createView("v", "drop table students"))).message == 'The view "v" must be made of a select.' && (await rejection(schema.createView("", "select 1"))).message == "A view needs a name."
  && (await rejection(schema.createView("v", new Expression("select ?, ?", [1])))).message == "A view's query has more placeholders than values." && (await rejection(schema.createView("v", new Expression("select 1", [1])))).message == "A view's query has more values than placeholders."
  && (await rejection(schema.createView("v", new Expression("select ?", [new Uint8Array(1)])))) instanceof TypeError);
check("dropView() and dropViewIfExists()", (await compiled(() => schema.dropView("v")))[0] == "drop view `v`" && (await compiled(() => schema.dropViewIfExists("v")))[0] == "drop view if exists `v`");
const trigger = async (...args) => (await compiled(() => schema.createTrigger(...args)))[0];
check("createTrigger(): for each row, one statement as it is, several in a begin … end, the event named `before` or `after` an insert, update or delete", await trigger("grades_au", "grades", "after update", "insert into audits (id) values (OLD.id);") == "create trigger `grades_au` after update on `grades` for each row insert into audits (id) values (OLD.id)"
  && await trigger("grades_bi", "grades", "before insert", ["set NEW.student = trim(NEW.student)", "set NEW.score = least(NEW.score, 100);"]) == "create trigger `grades_bi` before insert on `grades` for each row begin set NEW.student = trim(NEW.student); set NEW.score = least(NEW.score, 100); end"
  && await trigger("grades_bd", "grades", "before delete", "begin insert into a values (1); insert into a values (2); end") == "create trigger `grades_bd` before delete on `grades` for each row begin insert into a values (1); insert into a values (2); end");
check("…its order among a table's others, dropTrigger() and dropTriggerIfExists(); an event that isn't one, or no body: refused", await trigger("t2", "grades", "after update", "set @a = 1", { follows: "t1" }) == "create trigger `t2` after update on `grades` for each row follows `t1` set @a = 1"
  && await trigger("t0", "grades", "after update", "set @a = 1", { precedes: "t1" }) == "create trigger `t0` after update on `grades` for each row precedes `t1` set @a = 1"
  && (await compiled(() => schema.dropTrigger("t2")))[0] == "drop trigger `t2`" && (await compiled(() => schema.dropTriggerIfExists("t2")))[0] == "drop trigger if exists `t2`"
  && (await rejection(schema.createTrigger("t", "grades", "during update", "select 1"))).message.startsWith("A trigger's event is") && (await rejection(schema.createTrigger("t", "grades", "after update", [" ; "]))).message == 'The trigger "t" has no body.');

// ---------- MySQL ----------
// This file drops every table of its database (`dropAllTables()`, `migrate:fresh`), and `node --test` runs the files together, so it has a
// database of its own — `coven_test_schema`, made here — rather than wiping the tables the other files are using.
const connection = {
  ...settings,
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const probe = new DatabaseManager({ default: "mysql", connections: { mysql: connection } });
const reachable = await probe.select("select 1").then(() => true, error => error);

if(reachable === true) {
  connection.database = `${connection.database}_schema`;
  await probe.statement(`create database if not exists \`${connection.database}\``);
}

await probe.disconnect();

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  // An app in a copy of the fixture, with the database configured, in the environment given.
  const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
  const base = await mkdtemp(join(fixtures, "tmp-"));
  await cp(join(fixtures, "app"), base, { recursive: true });

  const sink = () => {
    const stream = { text: "", write(text) { stream.text += text; } };
    return stream;
  };
  const coven = async (argv, env = "local") => {
    const stdout = sink();
    const stderr = sink();
    const app = new Application({ basePath: base, providers: [DatabaseServiceProvider], config: { app: { env }, database: { default: "mysql", connections: { mysql: connection, other: connection } } } });
    const code = await new ConsoleKernel(app, { stdout, stderr }).handle(argv);
    return { code, out: stdout.text, err: stderr.text };
  };

  try {
    const db = () => {
      const app = new Application({ providers: [DatabaseServiceProvider], config: { database: { default: "mysql", connections: { mysql: connection } } } });
      return app.make(DatabaseManager);
    };
    const live = db();
    const builder = live.connection().schema();

    await builder.dropAllTables();

    const migrated = await coven(["migrate"]);
    check("MySQL: migrate runs each migration, one line each, and writes the tables' types", migrated.code == 0 && /\n?  2026_11_01_000000_create_coven_m_contacts_table \.+ [\d.]+ms DONE\n/.test(migrated.out) && migrated.out.includes("2026_11_03_000000_add_due_on_to_coven_m_invoices_table") && migrated.out.includes("Wrote the tables' types to database/tables.d.ts."), migrated.out + migrated.err);

    check("MySQL: the tables are there, as the migrations made them", await builder.hasTable("coven_m_invoices") && await builder.hasColumns("coven_m_invoices", ["due_on", "contact_id"]) && (await builder.getColumnListing("coven_m_invoices")).join() == "id,number,contact_id,status,total,due_on,rate,meta,issued_at");
    check("MySQL: in one batch, in the migrations table", JSON.stringify((await live.table("migrations").orderBy("id").get()).map(row => row.batch)) == "[1,1,1]");

    const types = await readFile(join(base, "database", "tables.d.ts"), "utf8");
    check("MySQL: the types written, without the migrations table", types.includes('    coven_m_invoices: {\n      id: Generated<number>;\n      number: string;\n      contact_id: number;\n      status: Default<"draft" | "sent" | "paid">;') && types.includes("issued_at: Default<string>;") && !types.includes("    migrations: {"), types);

    check("MySQL: a foreign key from foreignId()->constrained(), cascading", await live.table("coven_m_contacts").insertGetId({ name: "Ama" }) > 0 && await live.table("coven_m_invoices").insert({ number: "INV-1", contact_id: 1, total: 100 }) === undefined && await live.table("coven_m_contacts").delete(1) === 1 && await live.table("coven_m_invoices").count() === 0);

    check("MySQL: migrate again: nothing to migrate", (await coven(["migrate"])).out == "Nothing to migrate.\n");

    const status = await coven(["migrate:status"]);
    check("MySQL: migrate:status", /\| 2026_11_02_000000_create_coven_m_invoices_table +\| 1 +\|/.test(status.out), status.out);

    const rolled = await coven(["migrate:rollback", "--step=1"]);
    check("MySQL: migrate:rollback --step=1 rolls back the last migration alone", rolled.code == 0 && rolled.out.includes("2026_11_03_000000_add_due_on_to_coven_m_invoices_table") && !rolled.out.includes("create_coven_m_invoices") && !await builder.hasColumn("coven_m_invoices", "due_on"));
    check("MySQL: …and its status is pending", /\| 2026_11_03_000000_add_due_on_to_coven_m_invoices_table +\| Pending +\|/.test((await coven(["migrate:status"])).out));

    await coven(["migrate", "--step"]);
    check("MySQL: migrate --step: a batch for each", JSON.stringify((await live.table("migrations").orderBy("id").pluck("batch"))) == "[1,1,2]");

    const rollback = await coven(["migrate:rollback"]);
    check("MySQL: migrate:rollback rolls back the last batch", rollback.out.split("DONE").length == 2 && (await live.table("migrations").count()) == 2);

    const seeded = await coven(["migrate", "--seed"]);
    check("MySQL: migrate --seed seeds after: each seeder done, called ones first", seeded.code == 0 && /ContactSeeder \.+ [\d.]+ms DONE\n  DatabaseSeeder/.test(seeded.out) && await live.table("coven_m_contacts").count() == 2, seeded.out + seeded.err);

    const refreshed = await coven(["migrate:refresh"]);
    check("MySQL: migrate:refresh rolls everything back and runs it again", refreshed.code == 0 && refreshed.out.split("DONE").length == 7 && await live.table("coven_m_contacts").count() == 0);

    check("MySQL: db:seed --class", (await coven(["db:seed", "--class=ContactSeeder"])).code == 0 && await live.table("coven_m_contacts").count() == 2);
    check("MySQL: a seeder there isn't", (await coven(["db:seed", "--class=Nope"])).err == "There's no seeder Nope in database/seeders.\n");

    await live.statement("create table coven_m_stray (id int)");
    const fresh = await coven(["migrate:fresh", "--seed"]);
    check("MySQL: migrate:fresh drops every table, a stray one too, and migrates and seeds", fresh.code == 0 && fresh.out.startsWith("Dropped every table.\n") && !await builder.hasTable("coven_m_stray") && await live.table("coven_m_contacts").count() == 2, fresh.out + fresh.err);

    const production = await coven(["migrate:fresh"], "production");
    check("MySQL: in production, without --force: refused", production.code == 1 && production.err == "The app is running in production; run the command again with --force to go ahead.\n" && await live.table("coven_m_contacts").count() == 2);
    check("MySQL: …with it, run", (await coven(["migrate", "--force"], "production")).code == 0);

    check("MySQL: --database names the connection", (await coven(["migrate:status", "--database=other"])).code == 0 && (await coven(["migrate:status", "--database=nope"])).err.startsWith('Error: There\'s no database connection named "nope"'));

    const reset = await coven(["migrate:reset"]);
    check("MySQL: migrate:reset rolls back everything", reset.code == 0 && (await builder.getTables()).join() == "migrations");

    const made = await coven(["make:migration", "create_coven_m_items_table"]);
    const madeFile = (await readdir(join(base, "database", "migrations"))).find(name => name.endsWith("_create_coven_m_items_table.ts"));
    const stub = await readFile(join(base, "database", "migrations", madeFile), "utf8");
    check("MySQL: make:migration writes a migration creating the table its name says", made.code == 0 && /^Made database\/migrations\/\d{4}_\d\d_\d\d_\d{6}_create_coven_m_items_table\.ts\.\n$/.test(made.out) && stub.includes('await Schema.create("coven_m_items", (table) => {') && stub.includes('await Schema.dropIfExists("coven_m_items");'));
    const changing = await coven(["make:migration", "add_notes_to_coven_m_items_table"]);
    const changingFile = (await readdir(join(base, "database", "migrations"))).find(name => name.endsWith("_add_notes_to_coven_m_items_table.ts"));
    check("MySQL: …changing the table its name says", changing.code == 0 && (await readFile(join(base, "database", "migrations", changingFile), "utf8")).includes('await Schema.table("coven_m_items", (table) => {'));
    check("MySQL: …and refuses a name it has, or one that isn't snake case", (await coven(["make:migration", "create_coven_m_items_table"])).err == "There's a migration named create_coven_m_items_table already.\n" && (await coven(["make:migration", "CreateItems"])).code == 1);
    await rm(join(base, "database", "migrations", madeFile));
    await rm(join(base, "database", "migrations", changingFile));

    const modelMade = await coven(["make:model", "Category", "--ulid", "--migration"]);
    const modelFile = await readFile(join(base, "app", "Models", "Category.ts"), "utf8");
    const modelMigration = (await readdir(join(base, "database", "migrations"))).find(name => name.endsWith("_create_categories_table.ts"));
    check("MySQL: make:model (H50): a model for the plural table, its key a ULID with --ulid, and with --migration the migration that creates it", modelMade.code == 0 && modelFile.includes('Model.table("categories", { keyType: "ulid" })') && modelMigration !== undefined && (await readFile(join(base, "database", "migrations", modelMigration), "utf8")).includes('table.ulid("id").primary()'), modelMade.out);
    check("…its name's table: students, categories, boxes; --table says another; a model there is kept; a key both ways is refused", (await coven(["make:model", "Student"])).out.includes("for the table students.") && (await coven(["make:model", "Box"])).out.includes("table boxes.") && (await coven(["make:model", "Grade", "--table=marks"])).out.includes("table marks.") && (await coven(["make:model", "Student"])).code == 1 && (await coven(["make:model", "Both", "--ulid", "--uuid"])).code == 1);
    const seeder = await coven(["make:seeder", "ItemSeeder"]);
    check("MySQL: make:seeder", seeder.code == 0 && (await readFile(join(base, "database", "seeders", "ItemSeeder.ts"), "utf8")).includes("export default class ItemSeeder extends Seeder {") && (await coven(["make:seeder", "ItemSeeder"])).code == 1);

    await coven(["migrate"]);
    await rm(join(base, "database", "tables.d.ts"));
    check("MySQL: db:types writes the types on its own", (await coven(["db:types"])).out == "Wrote the tables' types to database/tables.d.ts.\n" && (await readFile(join(base, "database", "tables.d.ts"), "utf8")).includes("coven_m_contacts: {"));

    const facade = db();
    check("MySQL: Schema, the facade, on the app that registered the database", await Schema.hasTable("coven_m_contacts") && !await Schema.hasTable("nope"));
    await facade.disconnect();

    // The school system's schema (its planning documents): single-current markers, composite keys that cascade, a session
    // that is anonymous until someone signs in, and CHECKs on marks and money.
    await schema_dropSchool(builder);
    await builder.create("coven_sch_schools", table => {
      table.id();
      table.string("code", 30).unique();
    });
    await builder.create("coven_sch_users", table => {
      table.id();
      table.bigInteger("school_id").unsigned();
      table.string("username", 60);
      table.foreign("school_id").references("id").on("coven_sch_schools");
      table.unique(["school_id", "id"], "uq_sch_users_tenant");
      table.unique(["school_id", "username"]);
    });
    await builder.create("coven_sch_years", table => {
      table.id();
      table.bigInteger("school_id").unsigned();
      table.date("start_date");
      table.date("end_date");
      table.tinyInteger("is_current").default(0);
      table.tinyInteger("current_marker").nullable().storedAs("if(is_current = 1, 1, null)");
      table.foreign("school_id").references("id").on("coven_sch_schools");
      table.unique(["school_id", "current_marker"], "uq_sch_years_current");
      table.check("ck_sch_years_dates", "end_date > start_date");
    });
    await builder.create("coven_sch_guardians", table => {
      table.bigInteger("school_id").unsigned();
      table.bigInteger("student_id").unsigned();
      table.bigInteger("guardian_id").unsigned();
      table.tinyInteger("is_primary").default(0);
      table.tinyInteger("primary_marker").nullable().storedAs("if(is_primary = 1, 1, null)");
      table.primary(["school_id", "student_id", "guardian_id"]);
      table.unique(["school_id", "student_id", "primary_marker"], "uq_sch_primary");
    });
    await builder.create("coven_sch_sessions", table => {
      table.string("id", 64).primary();
      table.bigInteger("school_id").unsigned().nullable();
      table.bigInteger("user_id").unsigned().nullable();
      table.foreign(["school_id", "user_id"]).references("school_id", "id").on("coven_sch_users").cascadeOnDelete();
    });
    await builder.create("coven_sch_bands", table => {
      table.id();
      table.decimal("min_score", 5, 2);
      table.decimal("max_score", 5, 2);
      table.check("ck_sch_bands_range", "min_score >= 0 and max_score <= 100 and min_score <= max_score");
    });
    await builder.create("coven_sch_payments", table => {
      table.id();
      table.bigInteger("amount_pesewas").unsigned();
      table.enum("method", ["cash", "momo"]);
      table.string("momo_network", 20).nullable();
      table.check("ck_sch_payments_amount", "amount_pesewas > 0");
      table.check("ck_sch_payments_network", "method = 'momo' or momo_network is null");
    });

    const school = await live.table("coven_sch_schools").insertGetId({ code: "brightstars" });
    const insert = (table, row) => live.table(table).insert(row).then(() => null, error => error.message);
    await live.table("coven_sch_users").insert({ school_id: school, username: "ama" });
    await insert("coven_sch_years", { school_id: school, start_date: "2026-09-01", end_date: "2027-07-31", is_current: 1 });
    check("MySQL: a generated marker is filled by the database; a second current year for the school is refused, a non-current one isn't", (await live.table("coven_sch_years").first()).current_marker === 1 && String(await insert("coven_sch_years", { school_id: school, start_date: "2027-09-01", end_date: "2028-07-31", is_current: 1 })).includes("Duplicate entry") && await insert("coven_sch_years", { school_id: school, start_date: "2027-09-01", end_date: "2028-07-31", is_current: 0 }) === null && await insert("coven_sch_years", { school_id: school, start_date: "2028-09-01", end_date: "2029-07-31", is_current: 0 }) === null);
    check("MySQL: a table CHECK refuses what it forbids", String(await insert("coven_sch_years", { school_id: school, start_date: "2030-09-01", end_date: "2030-01-01" })).includes("ck_sch_years_dates") && String(await insert("coven_sch_bands", { min_score: 50, max_score: 40 })).includes("ck_sch_bands_range") && await insert("coven_sch_bands", { min_score: 40, max_score: 49.99 }) === null && String(await insert("coven_sch_payments", { amount_pesewas: 1000, method: "cash", momo_network: "mtn" })).includes("ck_sch_payments_network") && await insert("coven_sch_payments", { amount_pesewas: 1000, method: "momo", momo_network: "mtn" }) === null);
    check("MySQL: a column's check()", String(await insert("coven_sch_payments", { amount_pesewas: 0, method: "cash" })).includes("ck_sch_payments_amount"));
    check("MySQL: a composite primary key, and one primary guardian for a student by a generated marker", await insert("coven_sch_guardians", { school_id: school, student_id: 1, guardian_id: 1, is_primary: 1 }) === null && String(await insert("coven_sch_guardians", { school_id: school, student_id: 1, guardian_id: 2, is_primary: 1 })).includes("Duplicate entry") && await insert("coven_sch_guardians", { school_id: school, student_id: 1, guardian_id: 2, is_primary: 0 }) === null && String(await insert("coven_sch_guardians", { school_id: school, student_id: 1, guardian_id: 1 })).includes("Duplicate entry"));
    const user = await live.table("coven_sch_users").first();
    check("MySQL: a composite foreign key that cascades, null while a session is anonymous", await insert("coven_sch_sessions", { id: "a", school_id: null, user_id: null }) === null && await insert("coven_sch_sessions", { id: "b", school_id: school, user_id: user.id }) === null && String(await insert("coven_sch_sessions", { id: "c", school_id: school, user_id: 999 })).includes("foreign key constraint") && await live.table("coven_sch_users").delete(user.id) == 1 && await live.table("coven_sch_sessions").count() == 1);
    check("MySQL: dropCheck() lifts a check", await builder.table("coven_sch_bands", table => table.dropCheck("ck_sch_bands_range")).then(() => null) === null && await insert("coven_sch_bands", { min_score: 50, max_score: 40 }) === null);
    const schoolTypes = await tableTypes(live.connection());
    check("MySQL: tableTypes() reads a generated column as Generated<>, so it can't be written", schoolTypes.includes("current_marker: Generated<number | null>;") && schoolTypes.includes("primary_marker: Generated<number | null>;"), schoolTypes.slice(0, 600));

    // Views and triggers (H57): a view of a builder's query, read through a read-only model; triggers that run whoever writes.
    {
      await builder.create("coven_sch_grades", table => {
        table.id();
        table.string("student", 40);
        table.integer("score");
        table.boolean("archived").default(false);
      });
      await builder.create("coven_sch_grade_audits", table => {
        table.id();
        table.bigInteger("grade_id");
        table.integer("old_score");
        table.integer("new_score");
      });
      await live.table("coven_sch_grades").insert([{ student: "Ama", score: 72 }, { student: "Kofi", score: 41 }, { student: "Esi", score: 90, archived: 1 }]);

      await builder.createView("coven_sch_passing", live.table("coven_sch_grades").where("score", ">=", 50).where("archived", 0).select("id", "student", "score"));
      check("MySQL: createView() of a builder's query, its values written into the view; hasView(), getViews() — and a view isn't a table", await builder.hasView("coven_sch_passing") && (await builder.getViews()).join() == "coven_sch_passing" && !await builder.hasTable("coven_sch_passing") && (await live.table("coven_sch_passing").pluck("student")).join() == "Ama");
      check("MySQL: a view that already exists is an error; createOrReplaceView() changes it", String(await rejection(builder.createView("coven_sch_passing", "select 1 as id"))).includes("already exists")
        && await builder.createOrReplaceView("coven_sch_passing", live.table("coven_sch_grades").where("score", ">=", 40).select("id", "student", "score"), { check: true }).then(() => true) && await live.table("coven_sch_passing").count() == 3);

      // The models read through the database of the app that last registered it: this one's, which is closed with the rest.
      const modelsDb = db();

      class Passing extends Model.table("coven_sch_passing", { timestamps: false, readOnly: true }) {}
      class Grade extends Model.table("coven_sch_grades", { timestamps: false }) {}
      const reached = await Passing.where("score", ">", 50).orderBy("score").get();
      check("MySQL: a model over a view reads, as any", reached.map(grade => grade.student).join() == "Ama,Esi" && reached[0].score === 72);
      const refused = async run => String((await rejection(run())).message);
      check("MySQL: …and, read-only, refuses every write: save(), create(), update(), delete(), a query's writes", await refused(() => new Passing({ student: "Yaw", score: 60 }).save()) == "Passing is read-only: it can't be saved."
        && await refused(() => Passing.create({ student: "Yaw", score: 60 })) == "Passing is read-only: it can't be saved." && await refused(() => reached[0].update({ score: 1 })) == "Passing is read-only: it can't be saved."
        && await refused(() => reached[0].delete()) == "Passing is read-only: it can't be deleted." && await refused(() => Passing.where("score", ">", 1).update({ score: 1 })) == "Passing is read-only: it can't be written to."
        && await refused(() => Passing.query().delete()) == "Passing is read-only: it can't be written to." && await refused(() => Passing.query().insert({ student: "Yaw", score: 60 })) == "Passing is read-only: it can't be written to.");
      check("MySQL: …a view's column is Generated<> in the types, so the query builder can't be told to write one either", (await tableTypes(live.connection())).includes("coven_sch_passing: {\n      id: Generated<number>;\n      student: Generated<string>;\n      score: Generated<number>;"));

      await builder.createTrigger("coven_sch_grades_audit", "coven_sch_grades", "after update", "insert into coven_sch_grade_audits (grade_id, old_score, new_score) values (OLD.id, OLD.score, NEW.score)");
      await builder.createTrigger("coven_sch_grades_clean", "coven_sch_grades", "before insert", ["set NEW.student = trim(NEW.student)", "set NEW.score = least(NEW.score, 100)"]);
      check("MySQL: createTrigger(); hasTrigger(), getTriggers()", await builder.hasTrigger("coven_sch_grades_audit") && (await builder.getTriggers()).join() == "coven_sch_grades_audit,coven_sch_grades_clean" && !await builder.hasTrigger("nope"));
      const ama = await Grade.where("student", "Ama").firstOrFail();
      await ama.update({ score: 75 });
      await live.table("coven_sch_grades").where("student", "Kofi").update({ score: 44 });
      await live.statement("update coven_sch_grades set score = score + 1 where student = 'Esi'");
      const audits = await live.table("coven_sch_grade_audits").orderBy("id").get();
      check("MySQL: a trigger runs whoever writes — a model, a query, a plain statement — and sees OLD and NEW", audits.length == 3 && audits[0].old_score == 72 && audits[0].new_score == 75 && audits[1].new_score == 44 && audits[2].new_score == 91, JSON.stringify(audits));
      await Grade.create({ student: "  Yaw  ", score: 140 });
      const yaw = await Grade.where("score", 100).first();
      check("MySQL: …a before-insert trigger of several statements changes what's written (trimmed, capped)", yaw?.student == "Yaw");

      await builder.dropTrigger("coven_sch_grades_audit");
      await builder.dropTriggerIfExists("coven_sch_grades_audit");
      await builder.dropView("coven_sch_passing");
      check("MySQL: dropTrigger(), dropView(); a trigger's name is the database's, so one made twice is refused", (await builder.getTriggers()).join() == "coven_sch_grades_clean" && !await builder.hasView("coven_sch_passing")
        && String(await rejection(builder.createTrigger("coven_sch_grades_clean", "coven_sch_grade_audits", "before insert", "set @a = 1"))).includes("already exists"));

      await builder.createView("coven_sch_left", "select id from coven_sch_grades");
      await builder.dropAllTables();
      await modelsDb.disconnect();
      check("MySQL: dropAllTables() — migrate:fresh's — drops views too, and a table's triggers go with it", (await builder.getViews()).length == 0 && (await builder.getTables()).length == 0 && (await builder.getTriggers()).length == 0);
    }

    await schema_dropSchool(builder);

    await builder.dropAllTables();
    await live.disconnect();
  } finally {
    await rm(base, { recursive: true, force: true });
  }
}

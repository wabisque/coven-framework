// The query builder (H9), step 2: what it compiles each call to — names quoted, values bound in order — what it
// refuses, its builders handed on by select() and joins, and its results; then the same on MySQL, with
// tableTypes() reading its tables, when there's MySQL at DB_HOST (as database.test.mjs says), skipped otherwise.
import { test } from "node:test";
import { check } from "@coven-js/suite/check";

const { DatabaseManager, Expression, MultipleRecordsFoundError, QueryError, RecordsNotFoundError, tableTypes } = await import("@coven-js/database");

const rejection = promise => promise.then(() => null, error => error);
const failure = run => {
  try {
    run();
    return null;
  } catch(error) {
    return error;
  }
};

const settings = {
  driver: "mysql",
  host: "127.0.0.1",
  port: 3306,
  database: "ledger",
  username: "root",
  password: "",
};

// A driver that keeps each query and answers from `answer(sql)`.
const log = [];
let answer = () => ({ rows: [] });
const fake = () => ({
  async query(sql, bindings) {
    log.push({ sql, bindings });
    return answer(sql, bindings);
  },
  async acquire() {
    return { query: this.query, release() {} };
  },
  async close() {},
});
const db = new DatabaseManager({ default: "x", connections: { x: settings } }, { driver: fake });
const sql = builder => {
  const { sql, bindings } = builder.toSql();
  return `${sql} | ${JSON.stringify(bindings)}`;
};
const last = () => `${log.at(-1).sql} | ${JSON.stringify(log.at(-1).bindings)}`;

// ---------- Selecting ----------
check("a table: every column", sql(db.table("invoices")) == "select * from `invoices` | []");
check("columns, qualified and aliased, and a table's star", sql(db.table("invoices as i").select("i.id", "contacts.name as customer", "i.*")) == "select `i`.`id`, `contacts`.`name` as `customer`, `i`.* from `invoices` as `i` | []");
check("a name with a backtick in it can't end its quoting", sql(db.table("invoices").select("a`b")) == "select `a``b` from `invoices` | []");
check("distinct, addSelect() and selectRaw() with its bindings, in their place", sql(db.table("invoices").distinct().select("id").addSelect("number").selectRaw("? as one", [1]).where("total", ">", 5)) == "select distinct `id`, `number`, ? as one from `invoices` where `total` > ? | [1,5]");
check("addSelect() with nothing selected selects only it, as Laravel's", sql(db.table("invoices").addSelect("id")) == "select `id` from `invoices` | []");

// ---------- Joins ----------
check("joins: inner, with or without an operator, left and cross", sql(db.table("invoices").join("contacts", "contacts.id", "invoices.contact_id").leftJoin("accounts as a", "a.id", "<>", "invoices.account_id").crossJoin("periods")) == "select * from `invoices` inner join `contacts` on `contacts`.`id` = `invoices`.`contact_id` left join `accounts` as `a` on `a`.`id` <> `invoices`.`account_id` cross join `periods` | []");

// ---------- Wheres ----------
check("where(): a value, an operator, null as `is null`, an object", sql(db.table("t").where("a", 1).where("b", "!=", "x").where("c", null).where("d", "<>", null).orWhere({ e: true, f: undefined, g: 2 })) == "select * from `t` where `a` = ? and `b` != ? and `c` is null and `d` is not null or (`e` = ? and `g` = ?) | [1,\"x\",true,2]");
check("…a group, and a group negated", sql(db.table("t").where("a", 1).where(query => query.where("b", 2).orWhere("c", 3)).orWhereNot(query => query.where("d", 4))) == "select * from `t` where `a` = ? and (`b` = ? or `c` = ?) or not (`d` = ?) | [1,2,3,4]");
check("…an empty group is left out", sql(db.table("t").where(() => {}).where("a", 1)) == "select * from `t` where `a` = ? | [1]");
check("whereIn() and whereNotIn(); an empty list matches nothing, or everything", sql(db.table("t").whereIn("a", [1, 2]).orWhereNotIn("b", ["x"]).whereIn("c", []).orWhereNotIn("d", [])) == "select * from `t` where `a` in (?, ?) or `b` not in (?) and 0 = 1 or 1 = 1 | [1,2,\"x\"]");
check("whereNull(), whereBetween(), whereColumn(), whereRaw() and the date parts", sql(db.table("t").whereNull("a").orWhereNotNull("b").whereBetween("c", [1, 9]).whereNotBetween("d", [2, 3]).whereColumn("e", "f").orWhereColumn("g", ">", "h").whereRaw("lower(i) = ?", ["x"]).whereDate("j", "2026-11-21").whereYear("k", ">=", 2026).whereMonth("l", 11)) == "select * from `t` where `a` is null or `b` is not null and `c` between ? and ? and `d` not between ? and ? and `e` = `f` or `g` > `h` and lower(i) = ? and date(`j`) = ? and year(`k`) >= ? and month(`l`) = ? | [1,9,2,3,\"x\",\"2026-11-21\",2026,11]");
check("an Expression compared with is SQL, its bindings in their place", sql(db.table("t").where("a", 1).where("b", new Expression("c + ?", [2])).where("d", 3)) == "select * from `t` where `a` = ? and `b` = c + ? and `d` = ? | [1,2,3]");
check("an operator is checked, as it's written into the SQL", failure(() => db.table("t").where("a", "= 1 or 1 =", 1))?.message.startsWith('"= 1 or 1 =" isn\'t an operator a query compares with'));
check("…as is a direction", failure(() => db.table("t").orderBy("a", "sideways"))?.message == 'A query is ordered "asc" or "desc", not "sideways".');
check("null by an operator that's never true for it: an error", failure(() => db.table("t").where("a", ">", null).toSql())?.message.startsWith('a is compared with null by ">"'));
check("an array or object compared with: an error (whereIn() takes a list)", failure(() => db.table("t").where("a", [1, 2]).toSql())?.message == "The where() on a was given an array, which isn't a value a query binds.");

// ---------- Groups, orders, limits, locks ----------
check("groupBy(), having() on an alias, orderBy() and its kin, limit and offset", sql(db.table("t").select("a").selectRaw("sum(b) as total").groupBy("a").groupByRaw("c").having("total", ">", 0).orHaving("a", "=", 1).havingRaw("count(*) > ?", [2]).orderBy("total", "DESC").orderByDesc("a").latest().oldest("d").orderByRaw("field(a, ?)", [3]).limit(10).offset(20)) == "select `a`, sum(b) as total from `t` group by `a`, c having `total` > ? or `a` = ? and count(*) > ? order by `total` desc, `a` desc, `created_at` desc, `d` asc, field(a, ?) limit 10 offset 20 | [0,1,2,3]");
check("an offset with no limit, as MySQL writes it; forPage()", sql(db.table("t").skip(5)) == "select * from `t` limit 18446744073709551615 offset 5 | []" && sql(db.table("t").forPage(3, 10)) == "select * from `t` limit 10 offset 20 | []");
check("reorder(), inRandomOrder(), and the locks", sql(db.table("t").orderBy("a").reorder().inRandomOrder().lockForUpdate()) == "select * from `t` order by rand() for update | []" && sql(db.table("t").sharedLock()) == "select * from `t` for share | []");
check("a limit that isn't a whole number from 0, or a page from 1: an error", failure(() => db.table("t").limit(-1))?.message == "A query's limit is a whole number from 0; it was -1." && failure(() => db.table("t").forPage(0))?.message == "A page is a whole number from 1; it was 0.");

// ---------- Building ----------
const base = db.table("t").where("a", 1);
const copy = base.clone().where("b", 2);
check("clone() is changed apart from what it was cloned from", sql(base) == "select * from `t` where `a` = ? | [1]" && sql(copy) == "select * from `t` where `a` = ? and `b` = ? | [1,2]");

const searched = db.table("t").when("ab", (query, search) => query.where("name", "like", `${search}%`)).when(0, () => { throw new Error("called"); }, query => query.where("x", 0));
check("when() calls its callback for a truthy value, with it, and otherwise for the rest", sql(searched) == "select * from `t` where `name` like ? and `x` = ? | [\"ab%\",0]");

const original = db.table("t").where("a", 1);
const selected = original.select("a");
check("select() hands the builder on: the one it was called on can't be used again, and says why", sql(selected) == "select `a` from `t` where `a` = ? | [1]" && failure(() => original.where("b", 2))?.message.startsWith("This query builder was changed into another by select()"));

const kept = db.table("t").where("a", 1);
const joinedCopy = kept.clone().join("u", "u.id", "t.u_id");
check("…so clone() first keeps both", sql(kept) == "select * from `t` where `a` = ? | [1]" && sql(joinedCopy).startsWith("select * from `t` inner join `u`"));

// ---------- Reading ----------
answer = sql => sql.startsWith("select exists") ? { rows: [{ exists: 1 }] } : sql.includes("as `aggregate`") ? { rows: [{ aggregate: sql.includes("sum") ? "12345" : 7 }] } : { rows: [{ id: 1, coven_value: "v" }, { id: 2, coven_value: "w" }] };

check("get() gives the rows", (await db.table("t").get()).length == 2 && last() == "select * from `t` | []");
const first = await db.table("t").orderBy("id").first();
check("first(): the first row, by `limit 1`, without changing the builder", first.id == 1 && last() == "select * from `t` order by `id` asc limit 1 | []");
check("find(): by the table's `id`, its alias's if it has one", (await db.table("t as x").find(4)).id == 1 && last() == "select * from `t` as `x` where `x`.`id` = ? limit 1 | [4]");
check("value() and pluck(): a column's", await db.table("t").value("name") == "v" && last() == "select `name` as `coven_value` from `t` limit 1 | []" && (await db.table("t").pluck("t.name")).join() == "v,w" && last() == "select `t`.`name` as `coven_value` from `t` | []");
check("sole() with two rows: a MultipleRecordsFoundError", (await rejection(db.table("t").sole())) instanceof MultipleRecordsFoundError && last() == "select * from `t` limit 2 | []");
check("exists()", await db.table("t").where("a", 1).orderBy("a").exists() === true && last() == "select exists(select * from `t` where `a` = ?) as `exists` | [1]");
check("count(), with or without a column", await db.table("t").where("a", 1).count() === 7 && last() == "select count(*) as `aggregate` from `t` where `a` = ? | [1]" && await db.table("t").count("b") == 7 && last() == "select count(`b`) as `aggregate` from `t` | []");
await db.table("t").select("a").groupBy("a").count();
check("…of a grouped query, its groups counted", last() == "select count(*) as `aggregate` from (select `a` from `t` group by `a`) as `coven_aggregate` | []");
await db.table("t").groupBy("a").limit(5).count();
check("…a grouped query selecting nothing counted by its groups; a limit inside", last() == "select count(*) as `aggregate` from (select `a` from `t` group by `a` limit 5) as `coven_aggregate` | []");
check("sum(): 0 for no rows, and a whole sum's digits a number", await db.table("t").sum("total") === 12345 && last() == "select coalesce(sum(`total`), 0) as `aggregate` from `t` | []");
await db.table("t").orderBy("a").limit(3).max("total");
check("max() of a limited query, from a subquery", last() == "select max(`coven_value`) as `aggregate` from (select `total` as `coven_value` from `t` limit 3) as `coven_aggregate` | []");
check("sum() of a grouped query: an error, as it's no one value", (await rejection(db.table("t").groupBy("a").sum("b")))?.message.startsWith("sum() of a grouped query isn't one value"));

answer = () => ({ rows: [] });
check("sole() with none: a RecordsNotFoundError; first() null", (await rejection(db.table("t").sole())) instanceof RecordsNotFoundError && await db.table("t").first() === null);

// ---------- Writing ----------
answer = () => ({ write: { affectedRows: 2, insertId: 41 } });
await db.table("t").insert([{ a: 1, b: "x" }, { a: 2, c: null }]);
check("insert(): the rows' columns in order, a row without one given its default", last() == "insert into `t` (`a`, `b`, `c`) values (?, ?, default), (?, default, ?) | [1,\"x\",2,null]");
await db.table("t as x").insert({ meta: { lines: [1, 2] }, tags: ["a"], at: new Expression("now()"), bytes: new Uint8Array([1]) });
check("…an object or array written as JSON, an Expression as SQL, into the table not its alias", log.at(-1).sql == "insert into `t` (`meta`, `tags`, `at`, `bytes`) values (?, ?, now(), ?)" && log.at(-1).bindings[0] == '{"lines":[1,2]}' && log.at(-1).bindings[1] == '["a"]' && log.at(-1).bindings[2] instanceof Uint8Array);
check("insert() of no rows runs nothing", await db.table("t").insert([]) === undefined && !last().startsWith("insert into `t` () "));
check("insertGetId() gives the id", await db.table("t").insertGetId({ a: 1 }) === 41);
check("insertOrIgnore(): `insert ignore`, how many it added", await db.table("t").insertOrIgnore([{ a: 1 }]) === 2 && last() == "insert ignore into `t` (`a`) values (?) | [1]");
await db.table("t").upsert([{ id: 1, a: 2 }], ["a"]);
check("upsert(): on duplicate key, the columns named updated from the new row", last() == "insert into `t` (`id`, `a`) values (?, ?) as `coven_new` on duplicate key update `a` = `coven_new`.`a` | [1,2]");
await db.table("t").upsert({ id: 1, a: 2 });
check("…every column, when none is named", last() == "insert into `t` (`id`, `a`) values (?, ?) as `coven_new` on duplicate key update `id` = `coven_new`.`id`, `a` = `coven_new`.`a` | [1,2]");
check("update(): the rows matched, ordered and limited", await db.table("t").where("a", 1).orderBy("b").limit(1).update({ c: 2, d: undefined, meta: { x: 1 } }) === 2 && last() == "update `t` set `c` = ?, `meta` = ? where `a` = ? order by `b` asc limit 1 | [2,\"{\\\"x\\\":1}\",1]");
await db.table("t").join("u", "u.id", "t.u_id").where("u.b", 1).update({ c: 2, "u.d": 3 });
check("…with joins, a column named alone being the table's", last() == "update `t` inner join `u` on `u`.`id` = `t`.`u_id` set `t`.`c` = ?, `u`.`d` = ? where `u`.`b` = ? | [2,3,1]");
check("…and MySQL can't limit one with joins: an error", (await rejection(db.table("t").join("u", "u.id", "t.u_id").limit(1).update({ c: 1 })))?.message == "MySQL can't order or limit an update with joins.");
await db.table("t").where("id", 1).increment("total", 5, { status: "sent" });
check("increment(), and other columns with it", last() == "update `t` set `status` = ?, `total` = `total` + ? where `id` = ? | [\"sent\",5,1]");
await db.table("t").decrement("total");
check("decrement()", last() == "update `t` set `total` = `total` + ? | [-1]");
check("delete(): the rows matched", await db.table("t").where("a", 1).delete() === 2 && last() == "delete from `t` where `a` = ? | [1]");
await db.table("t as x").join("u", "u.id", "x.u_id").where("u.gone", true).delete();
check("…with joins, the table's rows, by its alias", last() == "delete `x` from `t` as `x` inner join `u` on `u`.`id` = `x`.`u_id` where `u`.`gone` = ? | [true]");
await db.table("t").delete(9);
check("…or the row with an id", last() == "delete from `t` where `t`.`id` = ? | [9]");
await db.table("t as x").truncate();
check("truncate()", last() == "truncate table `t` | []");
check("an update with no columns: an error", (await rejection(db.table("t").update({ a: undefined })))?.message == "An update of t was given no columns.");

// ---------- MySQL ----------
const live = new DatabaseManager({ default: "mysql", connections: { mysql: {
  ...settings,
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
} } });
const reachable = await live.select("select 1").then(() => true, error => error);

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
  await live.disconnect();
} else {
  await live.statement("drop table if exists coven_query_lines, coven_query_invoices, coven_query_contacts");
  await live.statement(`create table coven_query_contacts (
    id bigint unsigned auto_increment primary key,
    name varchar(100) not null,
    email varchar(255) null unique
  )`);
  await live.statement(`create table coven_query_invoices (
    id bigint unsigned auto_increment primary key,
    number varchar(20) not null unique,
    contact_id bigint unsigned not null,
    status enum('draft', 'sent', 'paid', 'it''s void') not null default 'draft',
    total bigint not null,
    rate decimal(8, 4) null,
    meta json null,
    sent_at datetime null,
    created_at timestamp not null default current_timestamp,
    foreign key (contact_id) references coven_query_contacts (id)
  )`);

  const contacts = () => live.table("coven_query_contacts");
  const invoices = () => live.table("coven_query_invoices");

  const ama = await contacts().insertGetId({ name: "Ama", email: "ama@example.com" });
  const kofi = await contacts().insertGetId({ name: "Kofi" });
  await invoices().insert([
    { number: "INV-1", contact_id: ama, status: "sent", total: 125000, rate: "0.0725", meta: { lines: 2 }, sent_at: "2026-11-01 09:00:00" },
    { number: "INV-2", contact_id: ama, total: 5000 },
    { number: "INV-3", contact_id: kofi, status: "paid", total: 70000, rate: "1.5000", sent_at: "2026-10-15 12:30:00" },
  ]);
  check("MySQL: insertGetId() and a many-row insert, defaults filled in", ama > 0 && kofi == ama + 1 && await invoices().count() == 3 && (await invoices().where("number", "INV-2").value("status")) == "draft");

  const rows = await invoices().join("coven_query_contacts as c", "c.id", "coven_query_invoices.contact_id").where("coven_query_invoices.total", ">", 10000).select("number", "c.name as customer", "total", "meta").orderBy("total", "desc").get();
  check("MySQL: a join, where, select with an alias, order", JSON.stringify(rows) == JSON.stringify([{ number: "INV-1", customer: "Ama", total: 125000, meta: { lines: 2 } }, { number: "INV-3", customer: "Kofi", total: 70000, meta: null }]));

  const owed = await invoices().select("contact_id").selectRaw("sum(total) as owed").groupBy("contact_id").having("owed", ">", 100000).get();
  check("MySQL: grouped, with having on an alias", owed.length == 1 && owed[0].contact_id == ama && owed[0].owed == "130000");

  check("MySQL: sum() of a BIGINT a number, of a DECIMAL its digits; avg(), min(), max()", await invoices().sum("total") === 200000 && await invoices().sum("rate") === "1.5725" && await invoices().avg("total") > 66666 && await invoices().min("sent_at") == "2026-10-15 12:30:00" && await invoices().max("number") == "INV-3");
  check("MySQL: sum() of no rows is 0; count() of groups counts them", await invoices().where("total", "<", 0).sum("total") === 0 && await invoices().groupBy("contact_id").count() === 2);
  check("MySQL: whereIn(), whereNull(), whereBetween(), whereDate()", await invoices().whereIn("status", ["sent", "paid"]).count() == 2 && await invoices().whereNull("sent_at").count() == 1 && await invoices().whereBetween("total", [5000, 70000]).count() == 2 && await invoices().whereDate("sent_at", "2026-11-01").value("number") == "INV-1");
  check("MySQL: exists(), first(), find(), pluck()", await invoices().where("number", "INV-9").doesntExist() && (await invoices().orderBy("number").first()).number == "INV-1" && (await invoices().find(1))?.id === 1 && (await invoices().orderBy("number").pluck("number")).join() == "INV-1,INV-2,INV-3");
  check("MySQL: sole()", (await invoices().where("number", "INV-2").sole()).total == 5000 && (await rejection(invoices().where("number", "INV-9").sole())) instanceof RecordsNotFoundError);

  const left = await contacts().leftJoin("coven_query_invoices as i", "i.contact_id", "coven_query_contacts.id").where("i.status", "paid").orWhereNull("i.id").select("name", "i.number").orderBy("name").get();
  check("MySQL: a left join", left.length == 1 && left[0].name == "Kofi" && left[0].number == "INV-3");

  check("MySQL: update() and increment()", await invoices().where("number", "INV-2").update({ status: "sent", sent_at: new Expression("utc_timestamp()") }) === 1 && await invoices().where("number", "INV-2").increment("total", 250) === 1 && await invoices().where("number", "INV-2").value("total") === 5250 && await invoices().where("number", "INV-2").whereNotNull("sent_at").exists());
  await invoices().join("coven_query_contacts as c", "c.id", "coven_query_invoices.contact_id").where("c.name", "Kofi").update({ meta: { checked: true } });
  check("MySQL: an update with a join, writing JSON", JSON.stringify(await invoices().where("number", "INV-3").value("meta")) == '{"checked":true}');

  check("MySQL: insertOrIgnore() leaves a duplicate out", await contacts().insertOrIgnore([{ name: "Again", email: "ama@example.com" }, { name: "Yaw", email: "yaw@example.com" }]) === 1);
  await contacts().upsert({ name: "Ama Mensah", email: "ama@example.com" }, ["name"]);
  check("MySQL: upsert() updates a row a unique key already has", await contacts().where("email", "ama@example.com").value("name") == "Ama Mensah" && await contacts().count() == 3);

  const duplicate = await rejection(invoices().insert({ number: "INV-1", contact_id: ama, total: 1 }));
  check("MySQL: a builder's failing query is a QueryError", duplicate instanceof QueryError && duplicate.code == "ER_DUP_ENTRY");

  // The builder in a transaction, a row locked.
  await live.transaction(async () => {
    const locked = await invoices().where("number", "INV-1").lockForUpdate().first();
    await invoices().where("id", locked.id).update({ total: locked.total + 1 });
  });
  check("MySQL: a transaction's builder queries, a row locked for update", await invoices().where("number", "INV-1").value("total") === 125001);

  check("MySQL: delete() with a join, and by id", await invoices().join("coven_query_contacts as c", "c.id", "coven_query_invoices.contact_id").where("c.name", "Kofi").delete() === 1 && await contacts().delete(kofi) === 1);

  // The types of its tables, written from the database.
  const types = await tableTypes(live.connection(), { exclude: ["coven_test_accounts"] });
  check("MySQL: tableTypes() declares CovenTables, importing only the markers it uses", types.includes('import type { Default, Generated, Json } from "@coven-js/coven";') && types.includes('declare module "@coven-js/coven" {\n  interface CovenTables {'));
  check("MySQL: …each column's type, null where it may be, Generated for an id, Default for a default", types.includes(`    coven_query_invoices: {
      id: Generated<number>;
      number: string;
      contact_id: number;
      status: Default<"draft" | "sent" | "paid" | "it's void">;
      total: number;
      rate: string | null;
      meta: Json;
      sent_at: string | null;
      created_at: Default<string>;
    };`), types);
  check("MySQL: …another module, when said", (await tableTypes(live.connection(), { module: "@coven-js/database" })).includes('declare module "@coven-js/database"'));

  await live.statement("drop table coven_query_invoices, coven_query_contacts");
  await live.disconnect();
}

// Pagination (H69): paginate() and simplePaginate() on the query builder, models and relations, and what a page says — checked on a fake driver that keeps each query and answers a count and a page's rows,
// so what's checked is what is asked of the database and what's made of the answers. (There's no MySQL needed: a count and a limit are the same SQL there.)
import { test } from "node:test";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, LengthAwarePaginator, Model, Paginator } = await import("@coven-js/database");
const { setPaginationRequest } = await import("@coven-js/database/internal/pagination");

const failure = async run => {
  try {
    await run();
    return null;
  } catch(error) {
    return error;
  }
};

const log = [];
let total = 45;
// A count is `total`; a page is as many rows as its limit asks, from its offset, of the `total` there are (ids 1, 2, …).
const answer = sql => {
  if(sql.startsWith("select count"))
    return { rows: [{ aggregate: total }] };

  const limit = Number(/ limit (\d+)/.exec(sql)?.[1] ?? total);
  const offset = Number(/ offset (\d+)/.exec(sql)?.[1] ?? 0);
  const rows = [];

  for(let id = offset + 1; id <= Math.min(offset + limit, total); id++)
    rows.push({ id, name: `n${id}`, email: `n${id}@example.com` });

  return { rows };
};
const fake = () => ({
  async query(sql, bindings) {
    log.push(`${sql} | ${JSON.stringify(bindings)}`);
    return answer(sql);
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});
const db = new DatabaseManager({ default: "x", connections: { x: { driver: "mysql", host: "h", port: 1, database: "d", username: "u", password: "" } } }, { driver: fake });
const app = new Application({ providers: [DatabaseServiceProvider], config: {} });

app.instance(DatabaseManager, db);

const asked = async run => {
  log.length = 0;
  const result = await run();

  return { result, log: [...log] };
};

// ---------- What is asked ----------
const first = await asked(() => db.table("contacts").where("a", 1).orderBy("name").paginate(10, { page: 3 }));
check("paginate(): a count with no order, then the page, ordered, with its limit and offset", first.log.join("\n") == "select count(*) as `aggregate` from `contacts` where `a` = ? | [1]\nselect * from `contacts` where `a` = ? order by `name` asc limit 10 offset 20 | [1]", first.log.join("\n"));

const limited = await asked(() => db.table("contacts").limit(5).offset(2).paginate(10, { page: 2 }));
check("…a limit and offset the caller set don't cap the count, and the page's own replace them", limited.log[0] == "select count(*) as `aggregate` from `contacts` | []" && limited.log[1] == "select * from `contacts` limit 10 offset 10 | []" && limited.result.total == 45, limited.log.join("\n"));

const grouped = await asked(() => db.table("contacts").select("class").groupBy("class").paginate(10));
check("…a grouped query's total is its groups", grouped.log[0] == "select count(*) as `aggregate` from (select `class` from `contacts` group by `class`) as `coven_aggregate` | []", grouped.log[0]);

const distinct = await asked(() => db.table("contacts").distinct().select("class").paginate(10));
check("…a distinct query's too", distinct.log[0].startsWith("select count(*) as `aggregate` from (select distinct `class` from `contacts`"), distinct.log[0]);

const having = await asked(() => db.table("contacts").select("class").selectRaw("count(*) as pupils").groupBy("class").having("pupils", ">", 3).paginate(10));
check("…and a query with a having is counted as a subquery, so the alias it names is still there", having.log[0] == "select count(*) as `aggregate` from (select `class`, count(*) as pupils from `contacts` group by `class` having `pupils` > ?) as `coven_aggregate` | [3]", having.log[0]);

const havingOnly = await asked(() => db.table("contacts").select("class").selectRaw("count(*) as pupils").having("pupils", ">", 3).paginate(10));
check("…a having with no group by too", havingOnly.log[0].startsWith("select count(*) as `aggregate` from (select `class`, count(*) as pupils from `contacts` having `pupils` > ?)"), havingOnly.log[0]);

// ---------- What a page is ----------
const page3 = first.result;
check("a page: its items, and what it's of", page3 instanceof LengthAwarePaginator && page3.items.length == 10 && page3.items[0].id == 21 && page3.total == 45 && page3.perPage == 10 && page3.currentPage == 3 && page3.lastPage == 5);
check("…from, to and the pages after and before it", page3.from() == 21 && page3.to() == 30 && page3.hasMorePages() && !page3.onFirstPage() && page3.count() == 10 && !page3.isEmpty());
check("…its links, with no path outside a request: the query string alone", JSON.stringify(page3.links()) == '{"first":"?page=1","last":"?page=5","prev":"?page=2","next":"?page=4"}', JSON.stringify(page3.links()));
check("…and what it says of itself, in snake case", JSON.stringify(page3.meta()) == '{"current_page":3,"from":21,"last_page":5,"path":"","per_page":10,"to":30,"total":45}', JSON.stringify(page3.meta()));
check("…as JSON, an API's answer: data, links, meta", JSON.stringify(Object.keys(JSON.parse(JSON.stringify(page3)))) == '["data","links","meta"]' && JSON.parse(JSON.stringify(page3)).data.length == 10);
check("…iterable over its items", [...page3].map(row => row.id).join() == "21,22,23,24,25,26,27,28,29,30");

const last = await asked(() => db.table("contacts").paginate(10, { page: 5 }));
check("the last page: what's left of the total, and no next", last.result.items.length == 5 && last.result.to() == 45 && !last.result.hasMorePages() && last.result.links().next === null && last.result.links().prev == "?page=4");

const past = await asked(() => db.table("contacts").paginate(10, { page: 9 }));
check("a page past the last: empty, no page read, and the page it was asked for kept", past.log.length == 1 && past.result.isEmpty() && past.result.currentPage == 9 && past.result.lastPage == 5 && past.result.from() === null && past.result.to() === null && past.result.links().prev == "?page=8", past.log.join("\n"));

total = 0;
const none = await asked(() => db.table("contacts").paginate(10));
check("no rows: one page, empty, and no page read", none.log.length == 1 && none.result.lastPage == 1 && none.result.isEmpty() && none.result.from() === null && none.result.links().next === null && !none.result.hasMorePages());
total = 45;

// ---------- What is typed in an address ----------
const pageOf = async raw => (await db.table("contacts").paginate(10, { page: raw })).currentPage;
const pages = await Promise.all(["abc", "0", "-1", "2.5", "1e20", "99999999999999999999", "", " 3", "03", ["1"], undefined, NaN, 0, -4, 1.5, "3", 3, "5"].map(pageOf));
check("a page that isn't a whole number from 1 is the first — what was typed isn't an error", pages.join() == "1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3,3,5", pages.join());

// ---------- What the developer says ----------
const bad = await Promise.all([0, -1, 2.5, NaN, Infinity, "10"].map(size => failure(() => db.table("contacts").paginate(size))));
check("how many to a page isn't a user's to give, so a bad one is an error", bad.every(error => error instanceof RangeError && error.message.startsWith("A page holds a whole number of items from 1")), bad.map(error => error?.message).join(" | "));
check("…and a page's key that isn't a name is too", (await failure(() => db.table("contacts").paginate(10, { pageName: "" })))?.message.startsWith("A paginator's pageName"));

// ---------- Its links ----------
const linked = await db.table("contacts").paginate(10, { page: 2, path: "/students", query: { search: "ama mensah", tag: ["a", "b"], page: "9" } });
check("links keep the query string, the page's own key set last, a list as repeated keys", linked.url(3) == "/students?search=ama+mensah&tag=a&tag=b&page=3" && linked.links().first == "/students?search=ama+mensah&tag=a&tag=b&page=1", linked.url(3));
check("…`query: false` keeps none, and `pageName` says its key", (await db.table("contacts").paginate(10, { page: 1, path: "/s", query: false })).url(2) == "/s?page=2" && (await db.table("contacts").paginate(10, { path: "/s", pageName: "p", query: { p: "4", q: "x" }, page: 2 })).url(3) == "/s?q=x&p=3");

setPaginationRequest(() => ({ path: "/api/students", query: { page: "4", search: "ama", tag: ["a", "b"] } }));
const asRequest = await db.table("contacts").paginate(10);
check("in a request: its page, its path and its query string", asRequest.currentPage == 4 && asRequest.url(2) == "/api/students?search=ama&tag=a&tag=b&page=2" && asRequest.meta().path == "/api/students");
check("…a page given wins over the request's", (await db.table("contacts").paginate(10, { page: 2 })).currentPage == 2);
setPaginationRequest(() => ({ path: "/x", query: { page: ["1", "2"] } }));
check("…a page given twice (`page[]=1`) is the first", (await db.table("contacts").paginate(10)).currentPage == 1);
setPaginationRequest(() => null);

// ---------- through() ----------
const mapped = page3.through(row => row.id * 2);
check("through(): the same page of other items", mapped instanceof LengthAwarePaginator && mapped.items[0] == 42 && mapped.total == 45 && mapped.currentPage == 3 && mapped.url(2) == page3.url(2));

// ---------- simplePaginate() ----------
const simple = await asked(() => db.table("contacts").orderBy("id").simplePaginate(10, { page: 2 }));
check("simplePaginate(): one query, a row more than a page, and no count", simple.log.length == 1 && simple.log[0] == "select * from `contacts` order by `id` asc limit 11 offset 10 | []", simple.log.join("\n"));
check("…a page of the rows, knowing there's more", simple.result instanceof Paginator && simple.result.items.length == 10 && simple.result.hasMorePages() && simple.result.items.at(-1).id == 20 && simple.result.links().next == "?page=3");
check("…its links and meta have no last page or total", JSON.stringify(simple.result.links()) == '{"first":"?page=1","prev":"?page=1","next":"?page=3"}' && JSON.stringify(simple.result.meta()) == '{"current_page":2,"from":11,"path":"","per_page":10,"to":20}', JSON.stringify(simple.result.meta()));

const end = await db.table("contacts").simplePaginate(10, { page: 5 });
check("…the last page has no next", end.items.length == 5 && !end.hasMorePages() && end.links().next === null);
const absurd = await asked(() => db.table("contacts").simplePaginate(15, { page: 9007199254740991 }));
check("…a page whose offset can't be counted is empty and asks nothing", absurd.log.length == 0 && absurd.result.isEmpty());
check("…through() keeps whether there's more", (await db.table("contacts").simplePaginate(10, { page: 1 })).through(row => row.id).hasMorePages());

// ---------- Models, scopes and relations ----------
class Contact extends Model.table("contacts", { timestamps: false }) {
  relations = { children: this.hasMany(() => Contact, { foreignKey: "parent_id" }) };

  static booted() {
    this.addGlobalScope("reachable", query => query.whereNotNull("email"));
  }
}

const modelPage = await asked(() => Contact.paginate(10, { page: 2 }));
check("a model's page: its global scope in the count and the page, the rows made into models", modelPage.log[0] == "select count(*) as `aggregate` from `contacts` where `email` is not null | []" && modelPage.log[1] == "select * from `contacts` where `email` is not null limit 10 offset 10 | []" && modelPage.result.items[0] instanceof Contact && modelPage.result.items[0].id == 11, modelPage.log.join("\n"));

const withScope = await asked(() => Contact.query().withoutGlobalScope("reachable").where("name", "like", "n%").paginate(10));
check("…a scope left out is left out of the count too, and a query's conditions are in both", withScope.log[0] == "select count(*) as `aggregate` from `contacts` where `name` like ? | [\"n%\"]" && withScope.log[1].startsWith("select * from `contacts` where `name` like ? limit 10 offset 0"), withScope.log.join("\n"));

const eager = await asked(() => Contact.query().with("children").paginate(10));
check("…the relations with() names are loaded for the page only, not the count", eager.log[0].startsWith("select count(*)") && !eager.log[0].includes("parent_id") && eager.log.length == 3 && eager.log[2].includes("`parent_id` in (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)") && eager.log[2].endsWith("| [1,2,3,4,5,6,7,8,9,10]"), eager.log.join("\n"));

const staticSimple = await Contact.simplePaginate(10);
check("…Contact.simplePaginate(), and the paginators' classes", staticSimple instanceof Paginator && staticSimple.items[0] instanceof Contact);

const parent = new Contact();
parent.id = 7;
const related = await asked(() => parent.related("children").paginate(10, { page: 2 }));
check("a relation's page: its own condition in the count and the page", related.log[0].startsWith("select count(*) as `aggregate` from `contacts` where") && related.log[0].includes("`parent_id`") && related.log[1].includes("`parent_id`") && related.log[1].includes("limit 10 offset 10"), related.log.join("\n"));

// ---------- On MySQL, when there's one at DB_HOST (as database.test.mjs says) ----------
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
  const tables = ["coven_page_grades", "coven_page_students"];

  try {
    for(const name of tables)
      await builder.dropIfExists(name);

    await builder.create("coven_page_students", table => {
      table.id();
      table.string("name");
      table.string("class");
      table.boolean("active").default(true);
    });
    await builder.create("coven_page_grades", table => {
      table.id();
      table.foreignId("student_id").constrained("coven_page_students");
      table.integer("mark");
    });

    // 45 students in three classes of 15, the last five of each class inactive; the first ten of the 45 have two grades, the rest one.
    const students = [];

    for(let number = 1; number <= 45; number++)
      students.push({ name: `Student ${String(number).padStart(2, "0")}`, class: ["5A", "5B", "5C"][(number - 1) % 3], active: number <= 30 });

    await live.connection().table("coven_page_students").insert(students);

    const grades = [];

    for(let id = 1; id <= 45; id++)
      for(let mark = 0; mark < (id <= 10 ? 2 : 1); mark++)
        grades.push({ student_id: id, mark: 50 + mark });

    await live.connection().table("coven_page_grades").insert(grades);

    class Student extends Model.table("coven_page_students", { timestamps: false }) {
      relations = { grades: this.hasMany(() => Grade, { foreignKey: "student_id" }) };
    }

    class Grade extends Model.table("coven_page_grades", { timestamps: false }) {}

    class ActiveStudent extends Model.table("coven_page_students", { timestamps: false }) {
      static booted() {
        this.addGlobalScope("active", query => query.where("active", 1));
      }
    }

    const page = await live.connection().table("coven_page_students").orderBy("id").paginate(10, { page: 3 });
    check("MySQL: a page of 45 rows: the third page of ten, in order, with the total and the last page", page.items.map(row => row.id).join() == "21,22,23,24,25,26,27,28,29,30" && page.total === 45 && page.lastPage === 5 && page.from() === 21 && page.to() === 30);

    const last = await live.connection().table("coven_page_students").orderBy("id").paginate(10, { page: 5 });
    const past = await live.connection().table("coven_page_students").orderBy("id").paginate(10, { page: 6 });
    check("MySQL: …the last page what's left; one past it empty, with the total still said", last.items.length == 5 && !last.hasMorePages() && past.items.length == 0 && past.total === 45 && past.currentPage === 6);

    const capped = await live.connection().table("coven_page_students").limit(7).offset(3).paginate(10, { page: 2 });
    check("MySQL: a limit and offset the caller set cap neither the count nor the page", capped.total === 45 && capped.items.map(row => row.id).join() == "11,12,13,14,15,16,17,18,19,20");

    const grouped = await live.connection().table("coven_page_students").select("class").groupBy("class").orderBy("class").paginate(2);
    check("MySQL: a grouped query's total is its groups (3 classes), paged by them", grouped.total === 3 && grouped.lastPage === 2 && grouped.items.map(row => row.class).join() == "5A,5B");

    const distinct = await live.connection().table("coven_page_students").distinct().select("class").paginate(10);
    check("MySQL: a distinct query's total is its distinct rows", distinct.total === 3 && distinct.items.length == 3);

    const having = await live.connection().table("coven_page_students").select("class").selectRaw("count(*) as pupils").groupBy("class").having("pupils", ">", 14).orderBy("class").paginate(10);
    check("MySQL: a grouped query with a having is counted with its alias still there", having.total === 3 && having.items.length == 3 && Number(having.items[0].pupils) === 15);

    const onlyHaving = await live.connection().table("coven_page_students").selectRaw("count(*) as pupils").having("pupils", ">", 3).paginate(10);
    check("MySQL: …a having with no group by too (counted unwrapped, MySQL would refuse the alias)", onlyHaving.total === 1 && onlyHaving.items.length == 1 && Number(onlyHaving.items[0].pupils) === 45);

    const counted = await Student.query().withCount("grades").having("grades_count", ">", 1).orderBy("id").paginate(4);
    check("MySQL: withCount() with a having on its count: the 10 with two grades, paged", counted.total === 10 && counted.lastPage === 3 && counted.items.length == 4 && counted.items[0].grades_count === 2);

    const eager = await Student.query().with("grades").orderBy("id").paginate(5, { page: 3 });
    check("MySQL: with(): the page's models have their relation loaded — for the page only", eager.items.length == 5 && eager.items[0].id === 11 && eager.items.every(student => student.grades.length == 1) && eager.total === 45);

    const scoped = await ActiveStudent.query().orderBy("id").paginate(10, { page: 3 });
    check("MySQL: a global scope is in the count and the page: 30 active, three pages", scoped.total === 30 && scoped.lastPage === 3 && scoped.items.length == 10 && scoped.items.at(-1).id === 30);

    const sorted = await Student.query().whereIn("class", ["5A", "5B"]).orderBy("name", "desc").paginate(10);
    check("MySQL: conditions in both the count and the page, and a descending order", sorted.total === 30 && sorted.items[0].name == "Student 44");

    const related = await Student.query().find(1);
    const mine = await related.related("grades").paginate(1, { page: 2 });
    check("MySQL: a relation's page: its own rows only", mine.total === 2 && mine.items.length == 1 && mine.items[0].mark === 51);

    const simple = await Student.query().orderBy("id").simplePaginate(20, { page: 3 });
    const simpleMiddle = await Student.query().orderBy("id").simplePaginate(20, { page: 2 });
    check("MySQL: simplePaginate(): knows there's a next page by reading one more; none on the last", simple.items.length == 5 && !simple.hasMorePages() && simpleMiddle.items.length == 20 && simpleMiddle.hasMorePages() && simpleMiddle.items.at(-1).id === 40);

    const absurd = await Student.query().orderBy("id").paginate(10, { page: 9007199254740991 });
    check("MySQL: a page too far to count to is an empty page, not an error", absurd.items.length == 0 && absurd.total === 45 && absurd.currentPage === 9007199254740991);

    const empty = await Student.query().where("name", "nobody").paginate(10);
    check("MySQL: no rows: one empty page", empty.total === 0 && empty.lastPage === 1 && empty.isEmpty());
  } finally {
    for(const name of tables)
      await builder.dropIfExists(name);

    await live.disconnect();
  }
}

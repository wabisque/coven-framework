// Pagination in a request (H69): a route that paginates reads `?page=` and keeps the query string in its links; a paginator it gives back is its JSON (data, links, meta), and a resource collection of one is the same —
// a collection's own toArray() and additional() keys still working, and a page nested in an answer — checked through the real server, on a fake driver; what's typed in an address never makes an error.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, Model } = await import("@coven-js/database");
const { JsonResource, ResourceCollection, request } = await import("@coven-js/http");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { createTestClient } = await import("@coven-js/testing");

const TOTAL = 45;
const log = [];
const fake = () => ({
  async query(sql, bindings) {
    log.push(sql);

    if(sql.startsWith("select count"))
      return { rows: [{ aggregate: TOTAL }] };

    const limit = Number(/ limit (\d+)/.exec(sql)?.[1] ?? TOTAL);
    const offset = Number(/ offset (\d+)/.exec(sql)?.[1] ?? 0);
    const rows = [];

    for(let id = offset + 1; id <= Math.min(offset + limit, TOTAL); id++)
      rows.push({ id, name: `Student ${id}`, secret: "hidden" });

    return { rows };
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});

const app = new Application({ providers: [RoutingServiceProvider, DatabaseServiceProvider], config: {} });

app.instance(DatabaseManager, new DatabaseManager({ default: "x", connections: { x: { driver: "mysql", host: "h", port: 1, database: "d", username: "u", password: "" } } }, { driver: fake }));

class Student extends Model.table("students", { timestamps: false }) {}

class StudentResource extends JsonResource {
  toArray() {
    return { id: this.resource.id, name: this.resource.name };
  }
}

class RosterCollection extends ResourceCollection {
  collects = StudentResource;

  toArray() {
    return { students: this.collection, on_page: this.collection.length };
  }
}

Route.get("/students", async () => StudentResource.collection(await Student.query().orderBy("id").paginate(10)));
Route.get("/students/raw", async () => Student.query().orderBy("id").paginate(10));
Route.get("/students/capped", async () => StudentResource.collection(await Student.query().paginate(Math.max(1, Math.min(request().integer("per_page", 15), 20)))));
Route.get("/students/roster", async () => new RosterCollection(await Student.paginate(10)).additional({ term: "autumn" }));
Route.get("/students/nested", async () => ({ roster: StudentResource.collection(await Student.paginate(5)), term: "autumn" }));
Route.get("/students/resources", async () => (await Student.paginate(10)).through(student => new StudentResource(student)));
Route.get("/students/resources/nested", async () => ({ roster: (await Student.paginate(5)).through(student => new StudentResource(student)), term: "autumn" }));
Route.get("/students/simple", async () => StudentResource.collection(await Student.query().simplePaginate(10)));
Route.get("/students/plain", async () => StudentResource.collection(await Student.all()));

const client = await createTestClient(app);

try {
  const page = await client.get("/students?page=2&search=ama%20m&tag=a&tag=b");
  check("a resource collection of a page: data, links, meta — the resources worked out", page.status == 200 && Object.keys(page.json()).join() == "data,links,meta" && page.json("data").length == 10 && page.json("data.0.id") == 11 && page.json("data.0.secret") === undefined, page.body);
  check("…the page the request asked for, and how many there are", page.json("meta.current_page") == 2 && page.json("meta.last_page") == 5 && page.json("meta.total") == 45 && page.json("meta.from") == 11 && page.json("meta.to") == 20 && page.json("meta.per_page") == 10 && page.json("meta.path") == "/students", page.body);
  check("…its links the request's path and query string, the page's key last — a filter isn't lost on the next page", page.json("links.next") == "/students?search=ama+m&tag=a&tag=b&page=3" && page.json("links.prev") == "/students?search=ama+m&tag=a&tag=b&page=1" && page.json("links.first") == "/students?search=ama+m&tag=a&tag=b&page=1" && page.json("links.last") == "/students?search=ama+m&tag=a&tag=b&page=5", page.body);

  const typed = await Promise.all(["abc", "0", "-1", "2.5", "1e20", "99999999999999999999", "", "%00", "[1]"].map(value => client.get(`/students?page=${value}`)));
  check("what's typed into an address for `page` is the first page, never an error", typed.every(response => response.status == 200 && response.json("meta.current_page") == 1 && response.json("data.0.id") == 1), typed.map(response => `${response.status}`).join());

  const twice = await client.get("/students?page=3&page=4");
  check("…a page given twice too (the query's value is then a list)", twice.status == 200 && twice.json("meta.current_page") == 1 && twice.json("data.0.id") == 1, twice.body);

  const bracket = await client.get("/students?page[]=3");
  check("…and one given as `page[]`, which is another key", bracket.status == 200 && bracket.json("meta.current_page") == 1, bracket.body);

  const beyond = await client.get("/students?page=99");
  check("a page past the last: empty data, the meta of the page asked for, and no links beyond it", beyond.status == 200 && beyond.json("data").length == 0 && beyond.json("meta.current_page") == 99 && beyond.json("meta.from") === null && beyond.json("links.next") === null, beyond.body);

  const raw = await client.get("/students/raw?page=3");
  check("a paginator given back as it is: the same answer, its items as the models' JSON", raw.status == 200 && Object.keys(raw.json()).join() == "data,links,meta" && raw.json("data.0.id") == 21 && raw.json("meta.path") == "/students/raw" && raw.json("links.next") == "/students/raw?page=4", raw.body);

  log.length = 0;
  const capped = await client.get("/students/capped?per_page=1000&page=2");
  const odd = await Promise.all(["0", "-1", "abc", "2.5", "1e9", ""].map(value => client.get(`/students/capped?per_page=${value}`)));
  check("…a per_page typed as 0, -1, text or a fraction is no error: the route's clamp makes it a page of 1 or the default", odd.every(response => response.status == 200 && response.json("data").length >= 1), odd.map(response => response.status).join());

  check("how many to a page is the route's to cap: a user's own, `min`'d, is what's read", capped.json("meta.per_page") == 20 && capped.json("data").length == 20 && log.some(sql => sql.includes("limit 20 offset 20")), capped.body);

  const roster = await client.get("/students/roster?page=2");
  check("a collection class of its own: its toArray()'s keys, with the page's links and meta beside them, and additional() keys beside those", Object.keys(roster.json()).join() == "students,on_page,links,meta,term" && roster.json("students").length == 10 && roster.json("on_page") == 10 && roster.json("meta.current_page") == 2 && roster.json("term") == "autumn", roster.body);

  const nested = await client.get("/students/nested?page=2");
  check("a page of resources in an answer of other keys: its data, links and meta inside it", Object.keys(nested.json()).join() == "roster,term" && Object.keys(nested.json("roster")).join() == "data,links,meta" && nested.json("roster.data.0.id") == 6 && nested.json("roster.links.next") == "/students/nested?page=3", nested.body);

  const through = await client.get("/students/resources?page=2");
  check("a page made into resources with through(): the resources worked out, with links and meta", through.status == 200 && Object.keys(through.json()).join() == "data,links,meta" && through.json("data.0.id") == 11 && through.json("data.0.secret") === undefined && through.json("meta.current_page") == 2 && through.json("links.next") == "/students/resources?page=3", through.body);

  const throughNested = await client.get("/students/resources/nested");
  check("…and one in an answer of other keys", throughNested.status == 200 && Object.keys(throughNested.json("roster")).join() == "data,links,meta" && throughNested.json("roster.data.0.id") == 1 && throughNested.json("roster.data.0.secret") === undefined && throughNested.json("term") == "autumn", throughNested.body);

  const simple = await client.get("/students/simple?page=2");
  check("a simple page: data, links and meta with no last page or total", simple.status == 200 && Object.keys(simple.json("links")).join() == "first,prev,next" && simple.json("meta.total") === undefined && simple.json("links.next") == "/students/simple?page=3" && simple.json("data").length == 10, simple.body);

  const plain = await client.get("/students/plain");
  check("a collection of resources of no page is as it was: a list", Array.isArray(plain.json()) && plain.json().length == 45, plain.body.slice(0, 60));
} finally {
  await client.close();
}

// The router (H3): routes by method and path through the Route facade, params from the path, groups, names
// and URLs, controllers, and what's answered when nothing fits.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Request, Response, serve } = await import("@coven-js/http");
const { Route, RouteDefinition, Router, RoutingServiceProvider } = await import("@coven-js/routing");

const failure = run => {
  try {
    run();
    return null;
  } catch(error) {
    return error;
  }
};

check("Route before any app has registered routing: an error that says what to do", failure(() => Route.get("/", () => null))?.message == "Route has no app to add to: register RoutingServiceProvider with the app first.");
check("serve() with neither a handler nor routing: an error that says what to do", await serve(new Application(), { port: 0 }).then(() => null, error => error.message) == "serve() has nothing to answer requests with: register RoutingServiceProvider, or give it a handler.");

// ---------- An app's routes ----------
class Greeter {
  constructor(greeting) {
    this.greeting = greeting;
  }
}

class InvoiceController {
  index(request) {
    return { controller: this instanceof InvoiceController, path: request.path };
  }

  show(request, params) {
    return { invoice: params.invoice, fromRequest: request.route("invoice") };
  }
}

class GreetingController {
  constructor(greeter) {
    this.greeter = greeter;
  }

  greet() {
    return { greeting: this.greeter.greeting };
  }
}

const app = new Application({ providers: [RoutingServiceProvider] });
let made = 0;
app.scoped(Greeter, () => new Greeter(`hello ${++made}`));

Route.get("/", () => "home");
Route.get("/invoices", [InvoiceController, "index"]).name("invoices.index");
Route.get("/invoices/{invoice}", [InvoiceController, "show"]).name("invoices.show").whereNumber("invoice");
Route.get("/files/{name}", (request, { name }) => ({ name }));
Route.get("/pages/{page?}", (request, params) => ({ page: params.page ?? null }));
Route.post("/invoices", request => ({ created: request.input("number") }));
Route.match(["PUT", "PATCH"], "/invoices/{invoice}", (request, { invoice }) => ({ updated: invoice, method: request.method }));
Route.delete("/invoices/{invoice}", () => null);
Route.get("/orders/{order}", (request, { order }) => ({ order })).where("order", "[0-9]+");
Route.get("/notes/{note}", (request, { note }) => ({ note })).whereUuid("note");
Route.get("/tickets/{ticket}", (request, { ticket }) => ({ ticket })).whereUlid("ticket");
Route.any("/anything", request => ({ method: request.method }));

// A controller the app binds is made by the request's scope; one it doesn't (InvoiceController), with `new`.
app.scoped(GreetingController, scope => new GreetingController(scope.make(Greeter)));
Route.get("/greet", [GreetingController, "greet"]);

Route.prefix("/api").name("api.").middleware("auth").group(() => {
  Route.get("/health", () => ({ ok: true })).name("health").middleware("throttle:60,1");
  Route.group({ prefix: "organisations/{organisation}", name: "organisations.", where: { organisation: "[a-z]+" } }, router => {
    router.get("/books", request => ({ organisation: request.route("organisation") })).name("books");
  });
});

// The middleware the groups below name, passing everything through (H4 has its own suite).
const router = app.make(Router);
router.aliasMiddleware("auth", (request, next) => next(request)).aliasMiddleware("throttle", (request, next) => next(request));

const server = await serve(app, { port: 0, host: "127.0.0.1" });
const base = `http://127.0.0.1:${server.port}`;
const get = (path, init) => fetch(base + path, init);
const json = (path, init) => get(path, init).then(response => response.json());

check("serve(app) answers with the router RoutingServiceProvider bound", await get("/").then(response => response.text()) == "home");
check("a controller's method, the controller made with `new` when it isn't bound", JSON.stringify(await json("/invoices")) == '{"controller":true,"path":"/invoices"}');
check("…given the path's params, decoded, and the request has them too", JSON.stringify(await json("/invoices/42")) == '{"invoice":"42","fromRequest":"42"}');
check("…made by the request's scope when it's bound: each request its own, with what the scope makes", (await json("/greet")).greeting == "hello 1" && (await json("/greet")).greeting == "hello 2");
check("params decoded", (await json("/files/annual%20report.pdf")).name == "annual report.pdf");
check("an optional param, given or left out", (await json("/pages/3")).page == "3" && (await json("/pages")).page === null);
check("a trailing slash matches as well", (await json("/invoices/")).path == "/invoices/");
check("POST, and PUT and PATCH through match()", (await json("/invoices", { method: "POST", headers: { "content-type": "application/json" }, body: '{"number":"INV-1"}' })).created == "INV-1" && (await json("/invoices/7", { method: "PATCH" })).method == "PATCH" && (await json("/invoices/7", { method: "PUT" })).updated == "7");
check("DELETE, and any()", (await get("/invoices/7", { method: "DELETE" })).status == 204 && (await json("/anything", { method: "PATCH" })).method == "PATCH");

const head = await get("/invoices", { method: "HEAD" });
check("a GET route answers HEAD, with no body", head.status == 200 && await head.text() == "");

// ---------- When nothing fits ----------
const notFound = await get("/nowhere");
check("a path no route has: 404", notFound.status == 404 && (await notFound.json()).message == "Not Found");
check("whereUuid() and whereUlid(): only an id of that kind matches, in either case; another kind, or a number, is a 404", (await json("/notes/0191a2b4-7c3d-7e5f-8a9b-0c1d2e3f4a5b")).note == "0191a2b4-7c3d-7e5f-8a9b-0c1d2e3f4a5b" && (await get("/notes/01ARZ3NDEKTSV4RRFFQ69G5FAV")).status == 404 && (await get("/notes/12")).status == 404 && (await json("/tickets/01ARZ3NDEKTSV4RRFFQ69G5FAV")).ticket == "01ARZ3NDEKTSV4RRFFQ69G5FAV" && (await json("/tickets/01arz3ndektsv4rrffq69g5fav")).ticket == "01arz3ndektsv4rrffq69g5fav" && (await get("/tickets/8ZZZZZZZZZZZZZZZZZZZZZZZZZ")).status == 404 && (await get("/tickets/0191a2b4-7c3d-7e5f-8a9b-0c1d2e3f4a5b")).status == 404);
check("a param its constraint turns down doesn't match: 404", (await get("/orders/abc")).status == 404 && (await json("/orders/12")).order == "12");
const notAllowed = await get("/", { method: "POST" });
check("a path some route has, by a method none has: 405, with what's allowed", notAllowed.status == 405 && notAllowed.headers.get("allow") == "GET, HEAD, OPTIONS");
const options = await get("/invoices/7", { method: "OPTIONS" });
check("…and OPTIONS answered with them, 204", options.status == 204 && options.headers.get("allow") == "GET, HEAD, PUT, PATCH, DELETE, OPTIONS", options.headers.get("allow"));
check("a param that doesn't decode: 400", (await get("/files/%E0%A4%A")).status == 400);

// ---------- Groups ----------
const health = router.routes().find(route => route.path == "/api/health");
check("a group's prefix, name prefix and middleware, before the route's own", health?.name() == "api.health" && health.middleware().join() == "auth,throttle:60,1");
check("groups nest, a param in a prefix and its constraint with them", (await json("/api/organisations/acme/books")).organisation == "acme" && (await get("/api/organisations/ACME1/books")).status == 404);
check("…a nested group's routes are named by both prefixes", router.url("api.organisations.books", { organisation: "acme" }) == "/api/organisations/acme/books");

// ---------- Names and URLs ----------
check("url(): a named route's path, its params filled in and encoded", Route.url("invoices.show", { invoice: 12 }) == "/invoices/12" && Route.url("invoices.index") == "/invoices");
check("…params its path doesn't have go in the query string", Route.url("invoices.index", { page: 2, sort: "due date" }) == "/invoices?page=2&sort=due+date");
check("…a required param left out, one its constraint turns down, or a name no route has: errors that say so", failure(() => Route.url("invoices.show"))?.message == 'The route "invoices.show" needs {invoice} to make its URL.' && failure(() => Route.url("invoices.show", { invoice: "x" }))?.message == 'The route "invoices.show" constrains {invoice} to "[0-9]+", which "x" doesn\'t fit.' && failure(() => Route.url("nope"))?.message == 'No route is named "nope".');
check("a name is one route's", failure(() => Route.get("/other", () => null).name("invoices.index"))?.message == 'The route name "invoices.index" is already GET /invoices\'s.');

// ---------- Paths it won't take ----------
check("a param written the Express way", failure(() => Route.get("/users/:id", () => null))?.message == 'The route "/users/:id" writes a param as ":id"; Coven writes params Laravel\'s way: "{id}".');
check("…a param that isn't a whole segment, or one twice", failure(() => Route.get("/files/{name}.{ext}", () => null))?.message.includes("a param is a whole segment") && failure(() => Route.get("/{id}/{id}", () => null))?.message == 'The route "/{id}/{id}" has {id} twice; each param needs its own name.');
check("…a constraint that isn't a regular expression", failure(() => Route.get("/{id}", () => null).where("id", "[0-9"))?.message == 'The route "/{id}" constrains {id} with "[0-9", which isn\'t a regular expression.');

await server.close();

// ---------- The matched route ----------
const probe = new Router();
probe.get("/x/{id}", (request, params) => params.id);
const probeApp = new Application();
const scope = probeApp.scope();
const fake = { method: "GET", path: "/x/9" };
const result = await probe.handle(Object.assign(Object.create(Request.prototype), fake), scope);
const matched = scope.make(RouteDefinition);
check("the matched route is bound in the request's scope, and handle() gives back a Response", result instanceof Response && result.status() == 200 && matched.path == "/x/{id}");

// ---------- A test's fresh app ----------
const fresh = new Application({ providers: [RoutingServiceProvider] });
Route.get("/fresh", () => "fresh");
check("Route adds to the app that last registered routing: a test's fresh app takes over", fresh.make(Router).routes().length == 1 && router.routes().every(route => route.path != "/fresh"));

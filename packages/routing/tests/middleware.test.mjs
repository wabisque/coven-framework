// Middleware (H4): Laravel's onion — global, by group and per route, by alias with parameters, as classes or
// functions — each getting the rest as a Response from next(), and terminable ones run once the response
// has gone.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ErrorHandler, HttpError, Response, serve } = await import("@coven-js/http");
const { Route, Router, RoutingServiceProvider } = await import("@coven-js/routing");

const steps = [];
const reported = [];

// A middleware that notes when the request passes in and the response out.
const noting = label => class {
  handle(request, next, ...params) {
    steps.push(`${label}${params.length ? `(${params.join(",")})` : ""}>`);

    return next(request).then(response => {
      steps.push(`<${label}`);

      return response;
    });
  }
};

const Global = noting("global");
const Auth = noting("auth");
const Role = noting("role");
const Api = noting("api");

class Stamp {
  async handle(request, next) {
    const response = await next(request);

    return response.header("x-stamp", "stamped").status(response.status() == 200 ? 203 : response.status());
  }
}

class Gate {
  handle(request, next) {
    return request.query("key") == "open" ? next(request) : { refused: true };
  }
}

class Clock {
  constructor() {
    this.started = Date.now();
  }
}

class Timer {
  constructor(clock) {
    this.clock = clock;
  }

  handle(request, next) {
    return next(request).then(response => response.header("x-clock", this.clock instanceof Clock ? "bound" : "none"));
  }
}

let terminated = [];
let resolveTerminated;
const terminatedOnce = new Promise(resolve => resolveTerminated = resolve);

class Audit {
  handle(request, next) {
    this.seen = request.path;

    return next(request);
  }

  async terminate(request, response) {
    terminated.push({ seen: this.seen, path: request.path, status: response.status() });
    resolveTerminated();
  }
}

class Failing {
  handle(request, next) {
    return next(request);
  }

  terminate() {
    throw new Error("terminate failed");
  }
}

class Rescue {
  async handle(request, next) {
    const response = await next(request);

    return response.status() == 404 ? Response.json({ rescued: response.status() }, 200) : response;
  }
}

const app = new Application({ providers: [RoutingServiceProvider] });
app.scoped(Clock, () => new Clock());
app.scoped(Timer, scope => new Timer(scope.make(Clock)));

const router = app.make(Router);
router.globalMiddleware(Global);
router.aliasMiddleware("auth", Auth).aliasMiddleware("role", Role).aliasMiddleware("stamp", Stamp).aliasMiddleware("throttle", (request, next, ...params) => next(request).then(response => response.header("x-throttle", params.join("/"))));
router.middlewareGroup("api", [Api, "auth"]);
router.middlewareGroup("loop", ["loop"]);

Route.middleware("api").group(() => {
  Route.get("/onion", () => {
    steps.push("action");

    return { ok: true };
  }).middleware("auth", "role:admin,owner", (request, next) => {
    steps.push("fn>");

    return next(request);
  });
  Route.get("/without", () => ({ ok: true })).middleware("role:admin").withoutMiddleware("auth", "role");
});
Route.get("/stamped", () => ({ ok: true })).middleware("stamp", "throttle:60,1");
Route.get("/gated", () => "through").middleware(Gate);
Route.get("/timed", () => null).middleware(Timer);
Route.get("/audited", () => ({ ok: true })).middleware(Audit, Failing);
Route.get("/unknown", () => null).middleware("nope");
Route.get("/looping", () => null).middleware("loop");
Route.get("/missing-inside", () => {
  throw new HttpError(404);
}).middleware(Rescue);

app.instance(ErrorHandler, new ErrorHandler({ log: error => reported.push(error) }));

const server = await serve(app, { port: 0, host: "127.0.0.1" });
const base = `http://127.0.0.1:${server.port}`;
const get = path => fetch(base + path);

// ---------- The onion ----------
steps.length = 0;
await get("/onion");
check("each middleware wraps the rest: global, then the route's group, then its own, in order, around the action", steps.join(" ") == "global> api> auth> role(admin,owner)> fn> action <role <auth <api <global", steps.join(" "));

steps.length = 0;
await get("/without");
check("…a group's middleware a route leaves out with withoutMiddleware(), by name, whatever its parameters", steps.join(" ") == "global> api> <api <global", steps.join(" "));

steps.length = 0;
const missing = await get("/nowhere");
check("global middleware runs for a path no route has, the 404's response passing back out through it", missing.status == 404 && steps.join(" ") == "global> <global", steps.join(" "));

// ---------- What next() gives ----------
const stamped = await get("/stamped");
check("next() gives a Response, whatever the route gave back: a middleware sets its status and headers", stamped.status == 203 && stamped.headers.get("x-stamp") == "stamped" && (await stamped.json()).ok);
check("…an alias's parameters reach a function too", stamped.headers.get("x-throttle") == "60/1");

const refused = await get("/gated");
const through = await get("/gated?key=open");
check("a middleware can answer instead of the route, a value as any route's", JSON.stringify(await refused.json()) == '{"refused":true}' && await through.text() == "through");

const rescued = await get("/missing-inside");
check("…and an error the route throws reaches it from next() as its response, rendered by the error handler (H5)", JSON.stringify(await rescued.json()) == '{"rescued":404}');

const timed = await get("/timed");
check("a middleware's class is made from the request's scope when it's bound, with what it needs", timed.status == 204 && timed.headers.get("x-clock") == "bound");

// ---------- Terminable middleware ----------
const audited = await get("/audited");
await audited.text();
await terminatedOnce;
await new Promise(resolve => setTimeout(resolve, 20));
check("terminate() runs once the response has gone, on the instance that handled it, with the response", JSON.stringify(terminated) == '[{"seen":"/audited","path":"/audited","status":200}]', JSON.stringify(terminated));
check("…and an error in it is reported, not sent", reported.some(error => error.message == "terminate failed"));

// ---------- Names it can't use ----------
const unknown = await get("/unknown");
const looping = await get("/looping");
check("a name that's neither an alias nor a group: a 500, reported, saying how to give it", unknown.status == 500 && reported.some(error => error.message == 'No middleware is named "nope": alias it with router.aliasMiddleware(), or make a group of that name with router.middlewareGroup().'));
check("…a group that includes itself, likewise", looping.status == 500 && reported.some(error => error.message == 'The middleware group "loop" includes itself: loop → loop.'));

// ---------- The same middleware twice ----------
const once = new Router();
const twice = noting("twice");
once.aliasMiddleware("twice", twice).middlewareGroup("both", ["twice", twice]);
once.get("/", () => null).middleware("both", "twice", "twice:1");
steps.length = 0;
await once.handle(Object.assign(Object.create((await import("@coven-js/http")).Request.prototype), { method: "GET", path: "/" }), new Application().scope());
check("the same middleware with the same parameters runs once; with others, again", steps.join(" ") == "twice> twice(1)> <twice <twice", steps.join(" "));

await server.close();

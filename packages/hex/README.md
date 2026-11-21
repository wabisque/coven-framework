# @hex-js/hex

Hex is a framework for web server applications, written in TypeScript on Node, in the spirit of Laravel.
This package is all of Hex an app needs. It's being built: today it has the service container and the
application, configuration, HTTP requests and responses, a server, routing, middleware and the error
handler; validation and the database come next.

```sh
npm install @hex-js/hex
```

Hex runs on Node 22 or later.

## The application and its container

An application is a service container: a binding is keyed by a class, or by a key for what has no class of
its own, and `make()` gives what's bound to it, typed.

```ts
import { Application, bindingKey, ServiceProvider } from "@hex-js/hex";

import { Mailer, SmtpTransport } from "./mail.ts";

export interface MailConfig {
  host: string;
  from: string;
}

export const MAIL_CONFIG = bindingKey<MailConfig>("config.mail");

class MailProvider extends ServiceProvider {
  register() {
    this.app.instance(MAIL_CONFIG, { host: "smtp.ledger.test", from: "books@ledger.test" });
    this.app.singleton(SmtpTransport, app => new SmtpTransport(app.make(MAIL_CONFIG).host));
    this.app.singleton(Mailer, app => new Mailer(app.make(SmtpTransport), app.make(MAIL_CONFIG).from));
  }

  async boot() {
    await this.app.make(SmtpTransport).verify();
  }
}

const app = new Application({ providers: [MailProvider] });

await app.boot();
app.make(Mailer); // a Mailer
```

- `bind(key, factory)` makes a new value each time it's asked for; `singleton(key, factory)` makes it once;
  `instance(key, value)` binds a value as it is. A factory is given the container, to make what it needs.
- `scoped(key, factory)` makes it once per scope: `app.scope()` is a container over the app that keeps its
  own scoped values and can bind its own, such as the request it's for. A singleton is made by the app, so
  it can't hold on to a scope's values.
- Binding a key again replaces it, which is how a test swaps one: `app.instance(Mailer, fakeMailer)`.
- What can't be made — nothing bound, a binding that needs itself — throws a `ContainerError` that says so.

A service provider's `register()` only binds, since other providers may not have registered yet; its
`boot()` runs once all have, in the order they were registered, and the app waits for it. `app.terminating()`
asks for something to run when the app stops, and `app.terminate()` runs it all.

## Environment and configuration

As the app boots, it loads `.env` from its base path, then imports every file in `config/`, as Laravel does:
`config/database.ts` is `database`, its default export an object, reading the environment with `env()`.

```ts
// config/database.ts
import { env } from "@hex-js/hex";

export default {
  default: env("DB_CONNECTION", "mysql"),
  connections: {
    mysql: { host: env("DB_HOST", "127.0.0.1"), port: env("DB_PORT", 3306), password: env("DB_PASSWORD") },
  },
};
```

```ts
// src/config.d.ts: what the config files export, so config() is typed.
declare module "@hex-js/hex" {
  interface HexConfig {
    app: typeof import("../config/app.ts").default;
    database: typeof import("../config/database.ts").default;
  }
}
```

```ts
config("database.connections.mysql.port"); // 3306, a number
config("database.missing");               // a type error
app.make(Config).get("app.debug");        // the same, from the container
app.environment("local", "testing");      // whether app.env (else APP_ENV) is one of them
```

- `.env.{APP_ENV}` is loaded first when APP_ENV is set, then `.env`; neither overrides the environment's own
  values, so the real environment wins. Node reads them (`process.loadEnvFile()`).
- `env(key)` is the text, or undefined; with a fallback, its type: a boolean reads `true`/`(true)`/`1` and
  `false`/`(false)`/`0`, a number reads a number, and anything else is the fallback. `null` is nothing,
  `empty` an empty string.
- Configuration is there from the providers' `boot()`, and in the factories they bind; their `register()`
  runs before it's loaded. `config()` reads the app that booted last.
- `config/` is in the base path unless `configPath` says otherwise (`build/config` for a built app); `.ts`
  files need Node's type stripping (Node 22.18 and later). `new Application({ config: { … } })` gives the
  configuration as it is, loading nothing, for a test or a script.

## HTTP requests and responses

Until routing is added, `serve()` takes the request handler directly. It boots the application before
listening, gives each request its own container scope, and closes with the application:

```ts
import { Application, Response, serve } from "@hex-js/hex";

const app = new Application();
const server = await serve(app, {
  port: 3000,
  handler: request => Response.json({ path: request.path })
});

await server.close();
```

`Request` reads JSON and form-urlencoded bodies before the handler runs. `input()` is `unknown` until
validated, by dot paths (`input("lines.0.amount")`); `string()`, `integer()` and `boolean()` provide typed
access, `only()` gives input nested as it was, and repeated query or form keys are arrays. Bodies are limited
to 1 MB by default (`maxBodyBytes`); JSON that doesn't parse, or isn't an object or array, returns 400,
oversized bodies 413, and unsupported non-empty body types 415. A handler can return a `Response`, bytes,
JSON data, a string (`text/html`), or `null`/`undefined` (204), or throw an `HttpError`
(`throw new HttpError(404)`); any other error is a 500 that's reported, and says nothing to the client —
see [Errors](#errors).
`HEAD` sends the response headers without a body.

`serve()` returns the actual `port` and an idempotent `close()` function. The server closes when
`app.terminate()` runs. Pass `host` to choose an interface; otherwise Node's default listen behavior is used.

## Routes

With `RoutingServiceProvider`, the app answers requests with its router, and the `Route` facade adds to it,
as Laravel's does. `serve(app)` then needs no handler.

```ts
import type { Request, RouteParams } from "@hex-js/hex";
import { Application, Route, RoutingServiceProvider, serve } from "@hex-js/hex";

class InvoiceController {
  index(request: Request) {
    return { page: request.integer("page", 1) };
  }

  show(_request: Request, { invoice }: RouteParams<"/invoices/{invoice}">) {
    return { invoice };
  }
}

const app = new Application({ providers: [RoutingServiceProvider] });

Route.prefix("/api").name("api.").middleware("auth").group(() => {
  Route.get("/invoices", [InvoiceController, "index"]).name("invoices.index");
  Route.get("/invoices/{invoice}", [InvoiceController, "show"]).name("invoices.show").whereNumber("invoice");
  Route.post("/invoices/{invoice}/lines/{line?}", (request, { invoice, line }) => ({ invoice, line }));
});

await serve(app, { port: 3000 });

Route.url("api.invoices.show", { invoice: 12 }); // "/api/invoices/12"
```

- `Route.get()`, `post()`, `put()`, `patch()`, `delete()`, `options()`, `any()` and `match([...], …)`. A GET
  route answers HEAD too. Routes are tried in the order they're added.
- A param is a whole segment: `{invoice}`, or `{line?}` when it may be left out. TypeScript reads them from
  the path, so a handler's `params` are typed (`RouteParams<"/invoices/{invoice}">`), and a controller's
  method is checked to take them. `request.route("invoice")` reads one too.
- `.where("invoice", "[0-9]+")`, or `whereNumber()`, `whereAlpha()`, `whereAlphaNumeric()`, `whereUuid()`:
  a path that doesn't fit doesn't match.
- `.name()` names a route for `Route.url()`, which fills in its params; others go in the query string.
- Groups: `Route.group({ prefix, name, middleware, where }, () => { … })`, or the same a piece at a time as
  above. They nest.
- A controller is made for each request: from the request's scope if its class is bound
  (`app.scoped(InvoiceController, app => new InvoiceController(app.make(Mailer)))`), otherwise with `new`.
- A path no route has is 404; one some route has, asked with another method, 405 with `Allow` (OPTIONS
  is answered with it, 204).
- `Route` adds to the app that last registered `RoutingServiceProvider`, so a test's fresh app takes over.

## Middleware

A middleware wraps the rest of a request, as Laravel's: it can act before `next()`, after it, or instead of
it. `next()` always gives a `Response`, whatever the route gave back.

```ts
import type { Middleware, Next, Request, Response } from "@hex-js/hex";
import { HttpError, Route, Router, ServiceProvider } from "@hex-js/hex";

class EnsureRole implements Middleware {
  handle(request: Request, next: Next, ...roles: string[]) {
    if(!roles.includes(request.header("x-role")?.toString() ?? ""))
      throw new HttpError(403);

    return next(request);
  }
}

class Timing implements Middleware {
  private started = 0;

  async handle(request: Request, next: Next) {
    this.started = performance.now();

    const response = await next(request);

    return response.header("server-timing", `app;dur=${performance.now() - this.started}`);
  }

  terminate(request: Request, response: Response) {
    console.log(request.path, response.status());
  }
}

// Registered after RoutingServiceProvider, which binds the Router.
class MiddlewareProvider extends ServiceProvider {
  override boot() {
    this.app.make(Router)
      .globalMiddleware(Timing)
      .aliasMiddleware("role", EnsureRole)
      .middlewareGroup("api", ["throttle:60,1"]);
  }
}

Route.get("/settings", () => ({ ok: true })).middleware("role:owner,admin");
```

- **Global** middleware wraps every request, a 404 or 405 included; **groups** (`middlewareGroup()`) are a
  list used by one name, and can name other groups; **aliases** (`aliasMiddleware()`) name a class or a
  function, with parameters after a colon (`role:owner,admin` gives `"owner", "admin"`).
- A route runs its groups' middleware, then its own (`.middleware()`), by name, class or function;
  `.withoutMiddleware("throttle")` leaves out one its group has. The same middleware with the same
  parameters runs once.
- A middleware's class is made for each request: from the request's scope if it's bound, otherwise with
  `new`. A function `(request, next, ...params) => …` works too.
- A middleware with `terminate(request, response)` has it run once the response has gone, on the same
  instance; an error there is reported.
- A name that's neither an alias nor a group is an error when a request reaches it, saying how to give it.

## Errors

Every error a request throws is the app's `ErrorHandler`'s, as Laravel's: it reports it, then renders
it, always as JSON. Bind one to teach it your own errors; otherwise a default one serves.

```ts
import { abort, config, ErrorHandler, Response, ServiceProvider, ValidationError } from "@hex-js/hex";

class InvoiceLocked extends Error {
  constructor(readonly number: string) {
    super(`${number} is locked.`);
  }
}

class ErrorsProvider extends ServiceProvider {
  override register() {
    this.app.singleton(ErrorHandler, () => new ErrorHandler({ debug: config("app.debug") })
      .renderable(InvoiceLocked, error => Response.json({ message: error.message }, 423))
      .reportable(InvoiceLocked, () => false));
  }
}

abort(403, "Not yours.");                                                   // 403 { message: "Not yours." }
throw new ValidationError({ email: ["The email field is required."] }); // 422 { message, errors }
```

- `HttpError` (or `abort()`) answers with its status, `{ message }` (the status's own text unless given)
  and its headers. `ValidationError` answers 422 with `{ message, errors }`, its message the first
  error's and how many more, as Laravel's.
- Anything else is a 500, `{ message: "Internal Server Error" }`; with `debug` on, its message, class and
  stack. Without a handler bound, the default one's `debug` is the configuration's `app.debug`.
- `renderable(Class, (error, request) => …)` renders an error of that class (and its subclasses); giving back
  `undefined` leaves it to the rest. An error with a `render(request)` method of its own renders itself.
- Reporting logs an error to the console (`log` says otherwise), except `HttpError`s, `ValidationError`s
  and the classes `dontReport()` lists. `reportable(Class, error => …)` runs first, and giving back `false`
  keeps it out of the log; an error with a `report()` method of its own reports itself.
- Inside the router, an error is rendered where it's thrown, so the middleware around it get its response from
  `next()`, as in Laravel.

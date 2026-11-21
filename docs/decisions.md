# Hex & Ledger's API — Decision log

_Last updated: 2026-11-21_

Each settled problem: what was decided, what was weighed, and why. Its status is in the [roadmap](roadmap.md).

## Contents
- [H0 — Foundations](#h0--foundations)
- The core: [H1 — The container](#h1--the-container), [H2 — Requests and responses](#h2--requests-and-responses), [H3 — Routes](#h3--routes), [H4 — Middleware](#h4--middleware), [H5 — Errors](#h5--errors), [H6 — Environment and configuration](#h6--environment-and-configuration), [H7 — Validation](#h7--validation), [H8 — Testing](#h8--testing)

---

### H0 — Foundations
Mana was published (its N1–N9, 2026-11-15), and Wesley's order put a real backend for Ledger next. Ledger's front end runs on `src/api/stub.ts`: about 5,000 lines answering every call in memory — sign-in and registration, organisations and members, the books, entries, reports, contacts, invoices, bills and credit notes — whose functions and types are what the API must meet. Its errors are `ApiError`: a message, and the field it's about, if any.
*Decided 2026-11-15, with Wesley:*
- **Built with:** Hex, a framework of Wesley's own modelled after Laravel, as Mana is after Vue, with Ledger's API as its test bed. *Weighed:* Laravel itself (Wesley's core stack, Ledger's naming already follows it); a Node server on established libraries.
- **Language:** TypeScript on Node, Node 22 or later, as Mana: one language for both frameworks, and the API's types can be shared with Ledger's front end. *Weighed:* PHP, Laravel's own.
- **Database:** MySQL 8 first, then PostgreSQL. *Weighed:* PostgreSQL first, for its deferred constraints, exact NUMERIC and row-level security; so Hex's database layer is written for more than one from the start.
- **What Hex builds itself:** everything — its HTTP layer on `node:http`, routing, middleware, validation, the query builder, models, migrations — but the database drivers: `mysql2`, later `pg`. Nothing else comes in unless Wesley says so, as with Mana. *Weighed:* the drivers too (MySQL's wire protocol is large and security-sensitive); leaning on libraries.
- **Where:** `innova-ghx/hex-framework`, the package `@ighx/hex` as `@ighx/mana` is, and `hex-project`, Ledger's API, as `mana-project` is Ledger's front end. *Weighed:* `ledger-api`; an `api/` folder in Ledger's repository.
- *Amended 2026-11-16, with Wesley, as step 1 began:* Hex is npm workspaces under `@hex-js`, as Mana ended up (its M1–M11, as `@mana-js`): `@hex-js/container`, `@hex-js/foundation` and `@hex-js/hex`, the one an app installs, with a package for each part as it comes (http, routing, the database), released together at one version. Node 22 or later, TypeScript 7, no dependencies; the old `@ighx/util` dependency is gone. *Weighed:* one `@hex-js/hex` package, split later (as Mana was, which took five steps); keeping `@ighx/hex`.
- **Starting afresh:** `hex-framework` had been emptied on 2026-06-07 ("[reset] dummy want to take things piece by piece"); its history keeps the earlier Hex — an `Application`, configuration, its own `.env` reader, an error handler, facades, a route facade, middleware (JSON bodies, query strings, trimming strings, static files), providers, a server-side template engine, and on the `ledger` branch a container keyed by class with factories and cycle detection. Anything worth keeping comes back as a decision, not wholesale.

## The core

### H1 — The container
*Decided 2026-11-15, with Wesley:* Laravel's model — a service container, filled by service providers that register their bindings, then boot once all are registered. A binding is keyed by a class (`app.make(Mailer)`) or by a typed key, like Mana's `injectionKey()`, for what has no class of its own (`app.make(CONFIG)`), so what comes out is typed without a cast. A binding is a factory given the container; a singleton is made once; an instance is bound as it is. Constructor dependencies are written out in factories (`app.singleton(Mailer, app => new Mailer(app.make(Transport)))`); tests swap a binding.
*Weighed:* no container — `createApp()` and plugins, as Mana does, with modules importing what they need; autowiring constructors, as Laravel does, which TypeScript can only do with decorators and `reflect-metadata`, a package.
*Settled 2026-11-16, with Wesley, as it was built:*
- **`make()` stays synchronous,** as Laravel's: what needs to wait (a connection, a cache warmed) waits in a provider's `boot()`, which the app awaits before it serves, or happens on first use (a pool connecting on its first query). *Weighed:* async factories, made with `await app.makeAsync(Pool)`, two ways to resolve.
- **Scopes now:** `scoped(key, factory)` makes a value once per scope, and `app.scope()` is a container over the app that reads its bindings, keeps its own scoped values and can bind its own, the request it's for; step 2 opens one per request. A singleton is made by the container it's bound in, so it can't hold on to a scope's values (a scoped binding made outside a scope is an error). *Weighed:* designing scopes with requests, in step 2.
- **As built (step 1):** `@hex-js/container` has `Container` — `bind()`, `singleton()`, `scoped()`, `instance()`, `has()`, `make()`, `scope()` — and `bindingKey<T>(description)`, as Mana's `injectionKey()`: a key's type is carried by it, so `make(KEY)` is typed, and a class key types `make()` by its instances; an abstract class can be bound to one that extends it. Binding a key again replaces it and what was made from it, so a test swaps one. `ContainerError` says what can't be made: nothing bound ("Nothing is bound to Mailer."), a scoped binding outside a scope, or a cycle, named from where it starts ("B needs itself to be made: B → C → B."). The container finds a binding by its key in a map, and a type predicate (`bindingOf()`, `madeOf()`, `src/internal/container.ts`) types what it finds by the key it was stored under, not a cast. `@hex-js/foundation` has `Application`, a container bound to `Application` and `Container`, with `basePath` and its providers (`{ basePath, providers }`); `register()` makes and registers a provider (once; not after booting has begun); `boot()` boots them in order, each awaited, once; `terminating()`/`terminate()` for what runs when it stops. `ServiceProvider` is abstract, `register()` and `boot()` optional. Verified with 37 checks on Node 22, 24 and 26, and each package's `tests/types.ts` type-checked, its `@ts-expect-error`s included.

### H2 — Requests and responses
*Decided 2026-11-15, with Wesley:* Hex's own `Request` and `Response`, over `node:http`'s `IncomingMessage` and `ServerResponse`, with Laravel's conveniences — `input()`, `query()`, `route()` for parameters, `cookie()`, `header()`, `user()` — and a handler returning a response or a value (an object or array becoming JSON).
*Weighed:* the app as `handle(Request) => Promise<Response>` over the web-standard objects Node 22 has, with a thin adapter onto `node:http` — tests could call it with no socket. As decided, tests run the app on a port (H8).

**Step 2's plan, 2026-11-16, with Wesley, who builds it.** Each choice is proposed, the first option recommended; it's settled as it's built, and recorded here as built.
- **The package:** `@hex-js/http`, a workspace depending on `container` and `foundation`, re-exported by `hex`. Routing (step 3) goes there too, or in a `routing` package of its own.
- **The body, read before the handler:** the kernel awaits `request.load()`, so `input()` stays synchronous, as Laravel's. *Weighed:* reading it when asked, `await request.json()`, as the Fetch API does, which every handler would await.
- **Input, typed as `unknown`:** `input(key)` gives `unknown`, as there are no casts; typed getters as Laravel has them — `string(key)`, `integer(key)`, `boolean(key)`, `has(key)` — and validation (H7) types the rest.
- **Query strings, flat:** a key given twice is an array (`?tag=a&tag=b`). PHP's nesting (`a[b]=1`) waits until something needs it; Ledger's front end sends JSON bodies.
- **What a handler gives back:** a `Response` as it is; an object or array as JSON, 200; a string as `text/html`, 200; `null` or `undefined` as 204, no content.
- **Limits:** a body is 1 MB at most unless the kernel's options say otherwise; more is 413. JSON that doesn't parse is 400.
- **Serving:** `const server = await serve(app, { port })` gives `{ port, close() }`; port 0 picks a free one, as H8's tests need. `close()` is registered with `app.terminating()`.
- **Layout:** `src/http/Request.ts` (over `IncomingMessage`), `Response.ts` (status, headers and body; `send(outgoing)`), `HttpKernel.ts`, and `index.ts` for the types (`RequestHandler`, `ServeOptions`); `src/internal/http.ts` for `readBody()`, `parseCookies()`, `dataGet()` (dot keys) and `toResponse()`; `src/utilities/http.ts` for `serve()`.
- **A request, through the kernel:** `const scope = app.scope()`; `const request = new Request(incoming)`, then `await request.load()`; `scope.instance(Request, request)`; `const result = await handler(request, scope)`, the router taking the handler's place in step 3; then `toResponse(result).send(outgoing)`. Anything thrown is a plain 500 in JSON for now, from one method, `renderError()`, which step 5's error handler replaces.
- **`Request`:** `method`, `path`, `url` (a `URL`); `header(name)`, `headers()`; `query(key?, fallback?)`; `input(key?, fallback?)` — the body over the query, as Laravel's, with dot keys (`input("lines.0.amount")`); `all()`, `only(...keys)`; `cookie(name)`; `route(name)`, a route's parameters, set by the router through an internal setter in step 3; `ip()`; `expectsJson()`, from `Accept`.
- **`Response`:** `new Response(body, { status, headers })`, `.status()` and `.header()` to chain; `Response.json(data, status?)`, `Response.noContent()`, `Response.redirect(url, status = 302)`.
- **To watch for:**
  - `incoming.url` is only the path and query: the URL is made against a fixed base, `new URL(incoming.url ?? "/", "http://localhost")`, never `Host`.
  - Header names arrive lowercased, and a value can be a `string[]` (`set-cookie`): `header()` says which it gives.
  - `JSON.parse` gives `any`, which is assigned to `unknown`, not cast. Input is kept in objects made by `Object.create(null)`, or `__proto__` refused, so a body can't reach a prototype.
  - Bytes are counted as chunks arrive, and reading stops at the limit; the body isn't buffered whole first.
  - JSON's content type with an empty body is `{}`, not 400.
  - `HEAD` gets the headers and `Content-Length`, no body.
  - `Content-Length` and a charset are always set (`application/json; charset=utf-8`).
  - Stopping is graceful: `server.close()`, then `server.closeIdleConnections()`.
- **Its suites:** the server on port 0, asked with `fetch`:
  - a JSON body, a form's, a repeated query key, input by dot keys;
  - JSON that doesn't parse (400), a body too large (413);
  - each kind of value a handler gives back, and `HEAD` with no body;
  - headers whatever their case, and cookies;
  - a scoped binding the same throughout one request and different between two at once;
  - a thrown error as a 500 that doesn't say what it was;
  - `close()` stopping the server;
  - `tests/types.ts`: `input()` is `unknown`, `string()` a `string`.

  On Node 22, 24 and 26.
- **Afterwards:** what was settled recorded here as built; the roadmap's milestone, its Next moved to step 3; the architecture's section for `http`.

**Built 2026-11-16 by Wesley, as step 2 of 8; reviewed and amended with Claude 2026-11-21.**
- **The package:** `@hex-js/http`, a workspace depending on `container` and `foundation`, re-exported by `hex`. It exports `./internal/*` for the router (H3).
- **Serving before routing exists:** `serve(app, { handler, port, host, maxBodyBytes, report })` takes a `RequestHandler`, which H3 replaces with the router. `port` is 3000 unless said, 0 for a free one; `serve()` awaits `app.boot()` before listening and gives back an `HttpServer`, `{ port, close() }`, with the port it listens on. `close()` stops it once however often it's called, closes idle connections at once and waits for requests being answered; the app runs it when it terminates.
- **A request, through the kernel:** a scope; a `Request` over `IncomingMessage`; its body read (`load()`, bounded); the request bound in the scope; the handler, given `(request, scope)`; what it gives back sent. A response node:http won't send (a header with a line break) becomes a 500.
- **Bodies:** JSON (`application/json`, `+json`) and forms (`application/x-www-form-urlencoded`) are read before the handler. Empty JSON is `{}`; a JSON array is its items by index (`input("0.amount")`), as Laravel's; JSON that doesn't parse, that's neither an object nor an array, or that's nested more than 256 deep is 400. Any other non-empty type is 415. Over the limit (1 MB unless said) is 413 — refused by its Content-Length before a byte is read, or as it grows past the limit — with `Connection: close`, the rest left unread. A client that goes away mid-body ends the request quietly.
- **Input:** the query with the body over it, made once, frozen, in objects without prototypes and without `__proto__` keys, so a handler can neither change it nor reach a prototype through it. Query strings are flat, a key given twice an array. `input()` is `unknown`, by dot paths; `only()` gives input nested as it was, as Laravel's (`{ lines: [{ amount }] }`); `string()`, `integer()`, `boolean()` and `has()` read what they can.
- **`Request`:** `method`, `path`, `url`, `header()` (any case; a header sent twice is an array), `headers()`, `query()`, `input()`, `all()`, `only()`, `string()`, `integer()`, `boolean()`, `has()`, `cookie()`, `route()`, `ip()`, `expectsJson()`. Route parameters are set by `setRouteParameters(request, parameters)` in `internal/http.ts`, not on `Request`, so setting them isn't part of its API. `user()` waits for authentication.
- **`Response`:** text, bytes or no body; `status()` and `header()` to chain; `json()`, `noContent()`, `redirect()`. Text and JSON types get `charset=utf-8`; Content-Length is worked out, except for 1xx, 204 and 304; `HEAD` gets its Content-Length and no body.
- **What a handler gives back:** a `Response` as it is; bytes (`Uint8Array`, `Buffer`) as `application/octet-stream`; a string as HTML; `null` or `undefined` as 204; anything else as JSON.
- **Errors, ahead of H5:** `HttpError(status, message?, { headers })`, exported — is answered with its status, `{ message }` (the status's own text unless given) and its headers, and isn't reported. Anything else is a 500 that says nothing of it, reported first, to the console unless `report` says otherwise. H5's error handler takes over `renderError()` and `report`.
- *Weighed in review:* `only()` flat (`{ "lines.0.amount": … }`), as first built; dropping a JSON array body; `setRouteParameters()` as a public method on `Request`; `HttpError` unexported until H5.
- Verified with 34 checks of its own (71 in all) on Node 22, 24 and 26, and `tests/types.ts`.

### H3 — Routes
*Decided 2026-11-15, with Wesley:* a `Route` facade, as Laravel's `Route::get()` and the earlier Hex's: `Route.get("/invoices/{invoice}", [InvoiceController, "show"]).name("invoices.show").middleware("auth")`, groups (prefix, middleware, name, `where`), and the `{param}` and `{param?}` syntax Mana's router has. A handler is a function, or a controller class and the name of one of its methods, checked by TypeScript. A facade needs the app held at module level, as Laravel's `Facade::setFacadeApplication()` does; tests point it at a fresh app.
*Weighed:* a router instance handed to the routes file (`export default (router) => …`), with no module-level state.

*Settled 2026-11-21, with Wesley, as step 3 began:*
- **Its own package,** `@hex-js/routing`, on `container`, `foundation` and `http`, as Laravel's `illuminate/routing` is on its HTTP layer. `RoutingServiceProvider` binds the `Router` and makes it the app's HTTP handler — `HTTP_HANDLER`, a key `@hex-js/http` declares — so `serve(app)` needs no handler; `serve()`'s `handler` stays, for tests and small servers. *Weighed:* routing inside `@hex-js/http`, `serve()` using the router directly.
- **A handler gets `(request, params)`, typed from the path:** TypeScript reads `"/invoices/{invoice}/lines/{line?}"` as `{ invoice: string; line?: string }` (`RouteParams<TPath>`), for a function, and checks a controller's method (`[InvoiceController, "show"]`) is one that takes them. *Weighed:* `(request)` only, params read with `request.route()`, as `string | undefined`.
- **Controllers are made per request,** from the request's scope if their class is bound there (a controller with dependencies, bound in a provider), otherwise with `new`. *Weighed:* every controller bound; a controller given the scope to make what it needs.
- **`Route` adds to the app that last registered `RoutingServiceProvider`:** its `register()` points the facade at its app, so a routes file needs nothing handed to it, and a test's fresh app takes over when it's made. *Weighed:* `Route.setApplication(app)`, called by the app's own setup.

**Built 2026-11-21, as step 3 of 8.**
- **`Router`** (`@hex-js/routing`): `get()` (answering HEAD too), `post()`, `put()`, `patch()`, `delete()`, `options()`, `any()`, `match(methods, …)`, each giving back a `RouteDefinition`; routes tried in the order added. `handle(request, scope)` is a `RequestHandler`: the first route whose path and method fit has its params set on the request (`setRouteParameters()`, step 2's internal setter) and is bound in the request's scope as `RouteDefinition`, then runs. A path no route has is 404; one some route has, by another method, 405 with `Allow`, and OPTIONS is answered with it, 204. A param that doesn't decode is 400.
- **Paths,** as Mana's router reads them: a param is a whole segment, `{name}` or `{name?}`; it matches one segment, or what its constraint says, whole; a trailing slash is optional. An Express-style `:id`, a param that isn't a whole segment, one twice, or a constraint that isn't a regular expression is an error when the route is added, saying so.
- **`RouteDefinition`:** `name()`, `where(name, pattern)` or `where({ … })`, `whereNumber()`, `whereAlpha()`, `whereAlphaNumeric()`, `whereUuid()`, `middleware(...names)` (recorded for H4); `methods`, `path`. A name is one route's: naming a second the same is an error.
- **Groups:** `group({ prefix, name, middleware, where }, define)`, or a piece at a time, `prefix("/api").name("api.").middleware("auth").group(define)` (`RouteGroup`). Groups nest; a prefix may hold params (`organizations/{organization}`), which `request.route()` reads, since a handler's typed `params` come from its own path.
- **URLs:** `url(name, params)` fills in a named route's params, encoded; an optional one may be left out, a required one left out or one its constraint turns down is an error, and the rest go in the query string.
- **The facade:** `Route` has the router's methods as static ones, and `url()`; without an app that has registered routing, it says so.
- *Not yet:* resource routes (`Route.resource()`), fallback routes, redirect and view routes, and route caching — each when Ledger's API needs it. Async route files are imported before `serve()`; `group()` takes a function that adds routes as it runs.
- Verified with 29 checks of its own (100 in all) on Node 22, 24 and 26, and `tests/types.ts`: params typed from paths, controllers' methods checked, a method that needs a param the path doesn't give refused.

### H4 — Middleware
*Decided 2026-11-15, with Wesley:* Laravel's onion — a class whose `handle(request, next)` can act before and after the rest, and so wrap it (a transaction, a timer). Global middleware, groups (`api`), and per route by alias with parameters (`role:admin,owner`, as Mana's router middleware takes them); terminable middleware runs after the response has gone.
*Weighed:* separate hooks before routing and after responding, as Fastify has, which can't wrap the rest.

*Settled 2026-11-21, with Wesley, as step 4 began:*
- **On the Router:** Laravel's router methods, `aliasMiddleware(name, middleware)`, `middlewareGroup(name, entries)` and `pushMiddlewareToGroup()`, and `globalMiddleware(...)`, which wraps all of `handle()` — a 404 or 405 included — as Laravel's kernel middleware does. An app sets them in a provider of its own. *Weighed:* a `Middleware` registry in `@hex-js/http`, bound by a new `HttpServiceProvider`, the kernel running the global list, so it would work without routing.
- **Classes and functions:** a class with `handle(request, next, ...params)` (and `terminate()` if it's terminable), made per request as controllers are — from the request's scope if bound, otherwise with `new` — or a function `(request, next, ...params) => …`, as Laravel takes closures. *Weighed:* classes only.
- **`next()` always gives a Response:** whatever the route gave back is made one on its way out, so a middleware can set headers or the status; a middleware may give back a value, which becomes one. *Weighed:* the raw value, made a response only at the end.

**Built 2026-11-21, as step 4 of 8,** in `@hex-js/routing`:
- **Names:** an entry is an alias or a group's name (parameters after a colon, `role:admin,owner`, split at commas), a class or a function. Groups stand for their entries and can name other groups; one that includes itself is an error, as is a name that's neither — both said when a request reaches them, as a 500 that's reported. The same middleware with the same parameters runs once, where it first appears.
- **A route's middleware:** its groups' (`Route.middleware("api").group(…)`), then its own (`.middleware(…)`), less what `.withoutMiddleware(…)` names — by name whatever its parameters, class or function — which the global list isn't a route's to leave, as in Laravel.
- **The stack:** `Router.handle()` runs the global list around `dispatch()`, which matches the route, sets its params, binds it, and runs its middleware around its action. Each layer's answer becomes a `Response` (`toResponse()`), so `next()` gives one. An error thrown inside passes out through the middleware, which can catch it around `next()`; until H5, one not caught is the kernel's to render, so the middleware outside it don't see a response for it — the error handler (H5) is to render inside the stack, as Laravel's does, so they will. *Since H5:* it does; an error is rendered where it's thrown, and `next()` gives its response.
- **Terminable middleware:** a class with `terminate(request, response)` is kept, once per request, and run with the final response once it has gone — the kernel waits for the response to finish (`onTerminate()`, `terminatorsOf()` in `@hex-js/http`'s internals) — on the same instance that handled the request; an error there is reported. `HttpKernel.handle()` resolves after them.
- `Router.handle()` now gives back a `Promise<Response>`.
- Verified with 13 checks of their own (113 in all) on Node 22, 24 and 26, and `tests/types.ts`.

### H5 — Errors
*Decided 2026-11-15, with Wesley:* Laravel's exception handler. `HttpError` carries its status (404, 403…); a `ValidationError` is 422, `{ message, errors: { field: [messages] } }`, Laravel's shape, which Ledger's front end maps onto its `ApiError`; a model not found is 404; anything else is 500, with the error's details only when `APP_DEBUG` is on. An app reports errors (logs them) and renders its own exceptions as it likes.
*Weighed:* errors as values, a success or a failure returned from each handler.

*Settled 2026-11-21, with Wesley, as step 5 began* (the names as renamed after it was built: **Error, not Exception** — `HttpError`, `ValidationError`, `ErrorHandler` — as JavaScript names them):
- **Always JSON:** Hex serves Ledger's API, so every error is rendered as JSON; HTML error pages can come with views, if Hex ever renders pages. *Weighed:* JSON or HTML by `Accept`, as Laravel.
- **`debug`, a handler option until H6:** `new ErrorHandler({ debug: true })`, off unless said; configuration (H6) sets it from `config("app.debug")`. *Weighed:* reading `APP_DEBUG` directly until then.
- **The handler replaces `serve()`'s `report`:** one way to report errors, the `ErrorHandler` the app binds (a default otherwise), whose `log` says where they go until Hex has logging. *Weighed:* keeping both, `report` overriding the handler's.

**Built 2026-11-21, as step 5 of 8,** in `@hex-js/http`:
- **`ErrorHandler`**, bound by the app as a class key (`app.singleton(ErrorHandler, …)`); without one, a default serves (`errorHandlerOf()`). `handle(error, request)` reports, then renders; a renderer that fails is reported too, and the answer is a plain 500.
- **Reporting** (`report()`): not for `HttpError`, `ValidationError` or the classes `dontReport()` lists; an error with a `report()` of its own reports itself; otherwise the `reportable(Class, callback)` callbacks for its class run in order, one giving back `false` ending it; then `log` (the console unless said). A reporter that fails is logged as well.
- **Rendering** (`render()`): the first `renderable(Class, callback)` for its class that gives back something, or its own `render(request)`, becomes the response (as a handler's value does); otherwise an `HttpError` is its status, `{ message }` and headers; a `ValidationError` 422, `{ message, errors }`; anything else a 500, `{ message: "Internal Server Error" }`, or with `debug`, `{ message, error, trace }` (the error's class). Classes match their subclasses.
- **`ValidationError(errors, message?)`**, for H7: each field's messages; its message the first error's, "(and N more errors)" after it, as Laravel's. Not an `HttpError`, as in Laravel.
- **`abort(status, message?, { headers })`**, as Laravel's: throws an `HttpError`.
- **Where errors are rendered:** inside the router's middleware stack, each layer's error where it's thrown (`runMiddleware()`), so the middleware around it get its response from `next()`, as Laravel's pipeline does; the kernel renders what reaches it (a body too large, a handler given to `serve()`, a response node:http won't send), and reports terminable middleware's errors through the handler.
- *Not yet:* a model not found's 404 comes with the database's models; `report()`'s destination with logging.
- Verified with 13 checks of their own (126 in all) on Node 22, 24 and 26, and `tests/types.ts`.

### H6 — Environment and configuration
*Decided 2026-11-15, with Wesley:* `.env` read by Node's own `process.loadEnvFile()` (Node's, not a package); configuration files (`config/app.ts`, `config/database.ts`) read it with `env("APP_DEBUG", false)`, and the app reads them with `config("database.default")`, typed from each file's export.
*Weighed:* Hex's own `.env` reader, as the earlier Hex had and as Laravel's phpdotenv does, with what Node's lacks (`${OTHER}` references).

*Settled 2026-11-21, with Wesley, as step 6 began:*
- **Config files are discovered, as Laravel's:** as the app boots, it loads `.env`, then imports every file in `config/` and takes each one's default export, a plain object that calls `env()`; nothing to list. It needs Node's type stripping for `.ts` files, or a build (`configPath`). *Weighed:* listed by the app, `new Application({ config: { app, database } })`, each file exporting a function Hex calls after `.env` is loaded (static imports run before any code that could load it) — explicit and bundler-friendly, but a list to keep.
- **Typed by an interface the app extends,** as Mana's `ManaInjections`: `declare module "@hex-js/hex" { interface HexConfig { app: typeof import("../config/app.ts").default; … } }`, from which `config()` and `Config` read dot paths, a key that isn't there an error. *Weighed:* `unknown`, with typed getters, as `Request`'s input.

**Built 2026-11-21, as step 6 of 8,** in `@hex-js/config`, with `Application` loading it:
- **`.env`:** `loadEnvironment(basePath)` reads `.env.{APP_ENV}` first, if APP_ENV is set and it's there, then `.env`, with `process.loadEnvFile()`, which doesn't override what's set — so the real environment wins, then the specific file, then the general one. (Laravel reads only the specific one; this fills in from `.env`.)
- **`env(key, fallback?)`:** the text, or undefined; `null`/`(null)` nothing, `empty`/`(empty)` an empty string. A fallback's type is the result's: a boolean reads `true`/`(true)`/`1` and `false`/`(false)`/`0`, a number a number, anything else the fallback (`EnvValue`).
- **Config files:** `loadConfiguration(configPath)` imports each `.js`, `.mjs`, `.cjs`, `.ts`, `.mts`, `.cts` file (not `.d.ts`), in alphabetical order, afresh each time (a query on its URL), so an app booted after the environment changes reads it as it is; a default export that isn't an object, or two files of one name, is an error naming them. A missing `config/` is no configuration.
- **`Config`:** `get(path, fallback?)`, `has()`, `set()` (making what's on the way), `all()`, by dot paths over own keys; typed by `HexConfig` through `ConfigKey`/`ConfigValue` (template-literal paths, stopping at arrays and functions), and any string, `unknown`, while it's empty.
- **`Application`:** binds an empty `Config` when made; `boot()` loads the environment and the configuration, binds it, points `config()` at it, then boots the providers — so configuration is there in their `boot()` and the factories they bind, not their `register()`. `{ config: { … } }` gives it as it is, loading nothing; `configPath` moves `config/`. `environment()`, and `environment(...names)`, from `app.env`, else APP_ENV, else "production".
- **`config(path?, fallback?)`:** the configuration of the app that booted last, as the `Route` facade's app; without a key, the `Config`. Before any app has booted, an error that says so.
- **The error handler:** without one bound, the default one's `debug` is the configuration's `app.debug`, one handler for each configuration.
- Verified with 21 checks of its own and 1 in the error handler's (147 in all) on Node 22, 24 and 26, and `tests/types.ts`.

### H7 — Validation
*Decided 2026-11-15, with Wesley:* Laravel's string rules — `request.validate({ email: "required|email|max:255", amount: "required|decimal:0,2|min:0" })` — with its rule names, messages and 422 shape. The validated data is typed from the rules by TypeScript itself (template-literal types reading the rules, for the rules Hex knows), so it needs no cast; that's to be proven before it's built on.
*Weighed:* typed rule builders (`rules.string().email().max(255)`), typed by construction but unlike Laravel.

*Settled 2026-11-21, with Wesley, as step 7 began:* the typing was proven first — TypeScript reads `{ email: "required|email", age: "nullable|integer", "lines.*.account": "required|integer" }` as `{ email: string; age?: number | null; lines: { account: number }[] }`, from template-literal types splitting the rule strings — so it's built on.
- **Laravel's common set of rules,** about 55 (listed below); `exists` and `unique` come with the database. *Weighed:* only what Ledger's stub needs, adding as its API calls for more.
- **Rule objects, in an array:** `{ code: ["required", "string", new UniqueCode()] }`, an object with `validate(attribute, value, fail, data)`, as Laravel's `ValidationRule`; the type comes from the strings in the array. *Weighed:* strings only for now.
- **Its own package,** `@hex-js/validation`, as Laravel's `illuminate/validation`: `Validator`, the rules, their messages and `ValidationError`, which moves there from `@hex-js/http`; `http` depends on it, for `request.validate()` and to render `ValidationError`. It validates any data, not only a request's. *Weighed:* validation inside `@hex-js/http`, for requests only.
- **Async,** decided as it was built: `exists` and `unique` (with the database) and an app's own rules look things up, which Node does asynchronously, so validation is async from the start — `await request.validate(…)` — rather than its API breaking later. Laravel's is synchronous, as PHP's database calls are.

**Built 2026-11-21, as step 7 of 8,** in `@hex-js/validation`:
- **The types** (`Validated<TRules>`, `src/validation/index.ts`): each top-level key, required (with `required`, `accepted`, `declined` or `present`) or optional; its children (`key.child`, `key.*`, `key.*.child`) making an object or an array; a leaf typed by its rules — boolean, then number, then array, then `in`'s values, then text, else `unknown` — and `| null` with `nullable`. `validate()`, `Validator` and `request.validate()` take the rules as a `const` type parameter, so the strings stay literal.
- **Running** (`Validator`): keys shallowest first, a `*` key expanded over the data (`expand()`), each field's rules in order; non-implicit rules skip a missing, undefined, blank or nullable-null field; `bail` stops a field at its first failure, as does a failed implicit rule; `sometimes` skips a missing field. Another field named in a rule takes the field's own index for a `*` (`lines.*.start`). A rule there's none of is an error.
- **Rules** (`src/internal/rules.ts`): accepted, after, after_or_equal, alpha, alpha_dash, alpha_num, array (and `array:keys`), bail, before, before_or_equal, between, boolean, confirmed, date, date_format (PHP's Y m d H i s), decimal, declined, different, digits, digits_between, distinct, email, ends_with, filled, gt, gte, in, integer, ip, json, lowercase, lt, lte, max, min, not_in, not_regex, nullable, numeric, present, prohibited, regex, required, required_if, required_unless, required_with, required_with_all, required_without, required_without_all, same, size, sometimes, starts_with, string, uppercase, url, uuid. Sizes measure a number (with a number rule), an array's items or text's characters; dates are ISO 8601, real ones, compared with a date, another field, `today`, `tomorrow`, `yesterday` or `now`. `regex`, `not_regex` and `date_format` take their parameter whole; a `|` in a regex needs the array form.
- **Messages** (`src/internal/messages.ts`): Laravel's English ones, a size rule's by what it measured; `:attribute`, `:Attribute`, `:other` (another field's name), `:values` and each rule's own. The app's: `messages` by `field.rule` (a `*` key's too) or by rule, `attributes` naming fields; a field's name is otherwise its path with underscores as spaces.
- **The validated data:** only the fields with rules, present, nested by their keys (`place()`), a parent with children rules built from them — so, unlike Laravel's, keys without rules inside it are left out — and, unlike Laravel's, coerced to what its type says: a number rule's value a number, a boolean rule's a boolean, `accepted` true, `declined` false. A type predicate (`isValidated()`) gives it the type, every field in it having passed.
- **`ValidationError`** moved here; `ErrorHandler` imports it. `request.validate(rules, options)` validates the request's input, the body over the query.
- Verified with 17 checks of its own (each holding several cases), 2 in the error handler's for `request.validate()`, 166 in all on Node 22, 24 and 26, and `tests/types.ts`.

### H8 — Testing
*Decided 2026-11-15, with Wesley:* Laravel-style HTTP tests on Node's test runner — `const response = await test.postJson("/login", { … })`, then `response.assertStatus(422).assertJsonPath("errors.email.0", "…")` — with each test file's app listening on a free port, since requests are Node's own (H2); later, tests that touch the database roll back after each.
*Weighed:* plain `node:test` with `fetch()` and `node:assert`, no helpers in Hex.

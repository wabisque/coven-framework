# Hex & Ledger's API — Decision log

_Last updated: 2026-11-16_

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

`user()` remains a planned request convenience; authentication is not part of H2.

**Step 2's plan, 2026-11-16, with Wesley, who builds it.** Each choice is proposed, the first option recommended; it's settled as it's built, and recorded here as built.
- **The package:** `@hex-js/http`, a workspace depending on `container` and `foundation`, re-exported by `hex`. Routing (step 3) goes there too, or in a `routing` package of its own.
- **The body, read before the handler:** the kernel awaits `request.load()`, so `input()` stays synchronous, as Laravel's. *Weighed:* reading it when asked, `await request.json()`, as the Fetch API does, which every handler would await.
- **Input, typed as `unknown`:** `input(key)` gives `unknown`, as there are no casts; typed getters as Laravel has them — `string(key)`, `integer(key)`, `boolean(key)`, `has(key)` — and validation (H7) types the rest.
- **Query strings, flat:** a key given twice is an array (`?tag=a&tag=b`). PHP's nesting (`a[b]=1`) waits until something needs it; Ledger's front end sends JSON bodies.
- **What a handler gives back:** a `Response` as it is; an object or array as JSON, 200; a string as `text/html`, 200; `null` or `undefined` as 204, no content.
- **Limits:** a body is 1 MB at most unless the kernel's options say otherwise; more is 413. JSON that doesn't parse is 400.
- **Serving:** `const server = await serve(app, { port })` gives `{ port, close() }`; port 0 picks a free one, as H8's tests need. `close()` is registered with `app.terminating()`.
- **Layout:** `src/http/Request.ts` (over `IncomingMessage`), `Response.ts` (status, headers and body; `send(outgoing)`), `HttpKernel.ts`, and `index.ts` for the types (`RequestHandler`, `ServeOptions`); `src/internal/http.ts` for `readBody()`, `parseCookies()`, `dataGet()` (dot keys) and `toResponse()`; `src/utilities/http.ts` for `serve()`.
- **A request, through the kernel:** `const scope = app.scope()`; `const request = new Request(incoming)`, then `await request.load()`; `scope.instance(Request, request)`; `const result = await handler(request, scope)`, the router taking the handler's place in step 3; then `toResponse(result).send(outgoing)`. Anything thrown is a plain 500 in JSON for now, from one method, `renderError()`, which step 5's exception handler replaces.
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

**Built 2026-11-16, with Wesley, as step 2 of 8.**
- **The package:** `@hex-js/http`, a workspace depending on `container` and `foundation`, re-exported by `hex`.
- **Serving before routing exists:** `serve(app, { handler, port, host, maxBodyBytes })` requires a temporary `RequestHandler`; H3 replaces it with the router. `port` defaults to 3000, accepts 0 for an ephemeral port, and the returned `{ port, close() }` uses the actual bound port. `serve()` awaits `app.boot()` before listening. `close()` is idempotent and registered with `app.terminating()`; closing calls `server.close()` and `server.closeIdleConnections()`.
- **Request lifecycle:** the kernel makes a scope, creates a `Request` from `IncomingMessage`, awaits its bounded `load()`, binds it in the scope, awaits the handler, converts the result, and sends the response. A handler receives `(request, scope)`.
- **Request input:** JSON (`application/json` and `+json`) and form-urlencoded bodies are parsed before the handler; an empty JSON body is `{}`. Unknown non-empty media types return 415, malformed JSON 400, and bodies over 1 MB (configurable) 413. Bytes are counted as chunks arrive; oversized content is not buffered.
- **Safe input:** JSON and form values are typed as `unknown` and stored in null-prototype objects; `__proto__` keys are discarded recursively. Query strings are flat, repeated keys become arrays, and body values override query values. Dot paths such as `input("lines.0.amount")` work.
- **`Request`:** exposes `method`, `path`, `url`, `header()`, `headers()`, `query()`, `input()`, `all()`, `only()`, `string()`, `integer()`, `boolean()`, `has()`, `cookie()`, `route()`, `ip()` and `expectsJson()`. `header()` is case-insensitive and preserves string-array values. `route()` has an internal setter for H3.
- **`Response`:** supports string, byte and empty bodies; status and chainable headers; JSON, no-content and redirect helpers. Text and JSON content types get UTF-8 charset; content length is calculated by default except on no-body statuses. `HEAD` keeps the representation's content length but sends no body.
- **Handler results and errors:** a `Response` passes through; strings become `text/html`; other JSON-serializable values become JSON; null/undefined become 204. Invalid body size/type and JSON parse failures have explicit HTTP statuses; other thrown errors become a generic JSON 500 with no details.
- **Tests:** 24 HTTP runtime checks plus compile-time type assertions for `input()` remaining `unknown`, typed getters, and handler/container types; all 61 checks passed on supported Node 22 and 26.

### H3 — Routes
*Decided 2026-11-15, with Wesley:* a `Route` facade, as Laravel's `Route::get()` and the earlier Hex's: `Route.get("/invoices/{invoice}", [InvoiceController, "show"]).name("invoices.show").middleware("auth")`, groups (prefix, middleware, name, `where`), and the `{param}` and `{param?}` syntax Mana's router has. A handler is a function, or a controller class and the name of one of its methods, checked by TypeScript. A facade needs the app held at module level, as Laravel's `Facade::setFacadeApplication()` does; tests point it at a fresh app.
*Weighed:* a router instance handed to the routes file (`export default (router) => …`), with no module-level state.

### H4 — Middleware
*Decided 2026-11-15, with Wesley:* Laravel's onion — a class whose `handle(request, next)` can act before and after the rest, and so wrap it (a transaction, a timer). Global middleware, groups (`api`), and per route by alias with parameters (`role:admin,owner`, as Mana's router middleware takes them); terminable middleware runs after the response has gone.
*Weighed:* separate hooks before routing and after responding, as Fastify has, which can't wrap the rest.

### H5 — Errors
*Decided 2026-11-15, with Wesley:* Laravel's exception handler. `HttpException` carries its status (404, 403…); a `ValidationException` is 422, `{ message, errors: { field: [messages] } }`, Laravel's shape, which Ledger's front end maps onto its `ApiError`; a model not found is 404; anything else is 500, with the error's details only when `APP_DEBUG` is on. An app reports errors (logs them) and renders its own exceptions as it likes.
*Weighed:* errors as values, a success or a failure returned from each handler.

### H6 — Environment and configuration
*Decided 2026-11-15, with Wesley:* `.env` read by Node's own `process.loadEnvFile()` (Node's, not a package); configuration files (`config/app.ts`, `config/database.ts`) read it with `env("APP_DEBUG", false)`, and the app reads them with `config("database.default")`, typed from each file's export.
*Weighed:* Hex's own `.env` reader, as the earlier Hex had and as Laravel's phpdotenv does, with what Node's lacks (`${OTHER}` references).

### H7 — Validation
*Decided 2026-11-15, with Wesley:* Laravel's string rules — `request.validate({ email: "required|email|max:255", amount: "required|decimal:0,2|min:0" })` — with its rule names, messages and 422 shape. The validated data is typed from the rules by TypeScript itself (template-literal types reading the rules, for the rules Hex knows), so it needs no cast; that's to be proven before it's built on.
*Weighed:* typed rule builders (`rules.string().email().max(255)`), typed by construction but unlike Laravel.

### H8 — Testing
*Decided 2026-11-15, with Wesley:* Laravel-style HTTP tests on Node's test runner — `const response = await test.postJson("/login", { … })`, then `response.assertStatus(422).assertJsonPath("errors.email.0", "…")` — with each test file's app listening on a free port, since requests are Node's own (H2); later, tests that touch the database roll back after each.
*Weighed:* plain `node:test` with `fetch()` and `node:assert`, no helpers in Hex.

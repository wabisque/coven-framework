# Hex & Ledger's API — Roadmap

_Last updated: 2026-11-22_

## Contents
- [Approach](#approach)
- [Where things stand](#where-things-stand) — [next](#next), [milestones](#milestones)
- [Framework problems](#framework-problems) — [foundations (H0)](#foundations-h0), [the core (H1–H8)](#the-core-h1h8), [the database (H9–H15)](#the-database-h9h15), [sessions and authentication (H16–H23)](#sessions-and-authentication-h16h23), [not yet surfaced](#not-yet-surfaced)

Each problem's question, its status, and — once decided — the decision in one line, with the full entry in the [log](decisions.md).

## Approach

Hex is a framework for web server applications, written in TypeScript on Node, modelled after Laravel as Mana is modelled after Vue. Ledger's API, `hex-project`, is its test bed, as Ledger's front end (`mana-project`) is Mana's: Ledger's front end runs today on `src/api/stub.ts`, an in-memory stand-in of about 5,000 lines whose functions and types are the contract the real API has to meet.

**How it's worked:** as Mana is — each problem is surfaced, from Ledger's needs and from how Laravel (and others) handle the same ground, then questioned, the options weighed, decided with Wesley, *then* built, in steps, each checked and approved before it's copied in.

**The same rules as Mana:** TypeScript without casts, `as const` or `!`; options objects; class files with only a default export, module-level helpers in `src/internal/`; `import type` before the value import of the same path; plain-English comments.

**Documents:**
- **This roadmap** — where things stand, and the problems with their status.
- **[Decision log](decisions.md)** — each settled problem: the decision, the options weighed, and why.
- **[Architecture](architecture.md)** — how Hex's code is laid out today.
- Mana's own documents are in `mana-framework/docs/`; Ledger's modules (A, D, G, T, S, K, P, I) are planned there.

IDs stay fixed: **H** Hex.

---

## Where things stand

### Next
Sessions and authentication (H16–H23), decided with Wesley 2026-11-22, in six steps — 1. sessions, cookies and CSRF (done); 2. the cache and rate limiting (done); 3. authentication, Laravel's `Auth` typed; 4. mail (logged, or kept for tests), the app's key and signed links, and password resets; 5. hex-project's auth API; 6. Ledger's module A off the stub. Next: step 3. Then Ledger's API module by module, the stub leaving as each arrives. Done before: the database's steps (H9–H15) — 1. connections, raw queries, transactions; 2. the typed query builder; 3. the schema builder, migrations and the `hex` command; 4. models; 5. relations and eager loading; 6. tests with the database, and `hex-project`'s first tables; the core's (H1–H8) — 1. the package, the container and the application (H1); 2. requests and responses over `node:http` (H2); 3. routing, with the `Route` facade, and controllers (H3); 4. middleware (H4); 5. the error handler (H5); 6. environment and configuration (H6); 7. validation with Laravel's string rules, typed (H7); 8. HTTP tests (H8), and `hex-project` answering Ledger's first request.

### Milestones
Newest first.

- 2026-11-22 · Progress — Sessions and authentication, step 2 (H18, with Wesley): `@hex-js/cache` — Laravel's `Cache` on a `cache` table (`make:cache-table`) or in memory, `remember()` typed by its callback, `add()` and `increment()` each one step, even many at once; `RateLimiter`, its counts in the cache, named limiters (`RateLimiter.for("login", …)`) and `Limit`; the `throttle` middleware, built in (`throttle:6,1`, `throttle:login`), 429 with Retry-After and the X-RateLimit headers. 33 new checks, 549 in all.
- 2026-11-22 · Progress — Sessions and authentication, step 1 (H16, H17, with Wesley): `@hex-js/session` — sessions kept in a `sessions` table (`make:session-table`), started and saved by `StartSession`, `request.session()` typed by what an app declares in `HexSession`, regenerated on sign-in, an id the app didn't give never taken up; `ValidateCsrfToken`, Laravel's XSRF-TOKEN cookie sent back as X-XSRF-TOKEN, 419 without it; cookies on responses; the test client keeping cookies as a browser does. hex-project's `api` group has them, and `GET /api/csrf-cookie`; Ledger's client sends the token, asking for it first. 32 new checks, 516 in all.
- 2026-11-22 · Progress — Sessions and authentication planned (H16–H23), with Wesley: sessions in a database table; Laravel's XSRF token, as Sanctum's SPAs use it; rate limits on a database cache; `@hex-js/session`, `cache`, `auth` and `mail`; Laravel's `Auth`, typed by the app's user model; Mailables, logged or kept, SMTP later; reset tokens hashed, confirmation links signed with the app's key; Ledger's module A first.
- 2026-11-21 · Progress — Relations' keys checked, with Wesley: a model's `this.belongsTo()`, `this.hasOne()`, `this.hasMany()` and `this.belongsToMany()`, as Laravel writes them, each key given checked against its table (the free functions gone); hex-project says "organisation" — tables, model, factory, seeder, tests.
- **2026-11-21 · Milestone** — **The database is done** (H9–H15), with Wesley, step 6 last: tests on real MySQL, each in a transaction rolled back — `useDatabase(app)` pins one connection that a request's handler's queries join too, as Laravel's `RefreshDatabase` — the test database migrated once by `npm test`; typed model factories (`UserFactory.new().count(3).create()`); `@hex-js/hashing` on Node's scrypt. hex-project has its first tables, models, factories and seeder — users, organisations and their members, in Ledger's shape. Hex: twelve packages, 484 checks with MySQL on Node 22, 24 and 26.
- 2026-11-21 · Progress — The database, step 5 (H10, with Wesley): relations — `belongsTo`, `hasOne`, `hasMany`, `belongsToMany` with pivots, declared in a model's `relations`, Laravel's keys by default; `Invoice.with("contact", "lines.account")`, each relation one query, typed only once loaded, so an unloaded one is a type error rather than a lazy query; `whereHas()`, `has()`, `withCount()`; `related()` to create, associate, attach and sync. 29 new checks, 465 in all.
- 2026-11-21 · Progress — The database, step 4 (H10, with Wesley): models — `class Invoice extends Model.table("invoices", { casts, hidden })`, typed by the generated tables, attributes as properties through their casts; `Invoice.where(…).get()` a `Collection` of models, `findOrFail()` a 404, `create()` typed by the columns' markers, `save()`, `update()`, `delete()` with their events and observers, timestamps; mass assignment guarded by types and validated input. The error handler answers an error's own `httpStatus`. 58 new checks, 436 in all.
- 2026-11-21 · Progress — The database, step 3 (H12, with Wesley): `@hex-js/console` — commands with Laravel's signatures, typed (`Command.signature("invoices:remind {organisation} {--dry-run}")`), and the kernel `hex.ts` hands the command line to, as Laravel's artisan; the schema builder (`Schema.create()`, `Blueprint`'s columns, modifiers, indexes and foreign keys); migrations and seeders, and `migrate`, `migrate:rollback`, `:reset`, `:refresh`, `:fresh`, `:status`, `make:migration`, `make:seeder`, `db:seed` and `db:types`, the tables' types written after each migrate. hex-project runs `npm run hex`. 56 new checks, 378 in all.
- 2026-11-21 · Progress — The database, step 2 (H9, with Wesley): the query builder — Laravel's names, typed through by the `HexTables` an app's database declares (`tableTypes()` writes it): columns and values checked, rows typed by what's selected and joined, inserts and updates by `Generated<T>` and `Default<T>`. Mutable, as Laravel's, `clone()` for a copy; select and joins hand on a builder of the new type. Wheres of every common kind, groups, orders, locks, aggregates, upserts, JSON written as JSON. 73 new checks, 19 on MySQL.
- 2026-11-21 · Progress — The database, step 1 (H9, H13, with Wesley): `@hex-js/database` over a `mysql2` pool — `DB.select()`, `selectOne()`, `scalar()`, `insert()`, `update()`, `delete()` and `statement()` with `?` bindings (an array a list), `QueryError` with the database's code, `listen()`; `DatabaseManager` and its connections from `config/database.ts`, checked; `DatabaseServiceProvider`; sessions in UTC, BIGINTs as safe numbers, DECIMALs as strings; `DB.transaction()` scoped by `AsyncLocalStorage`, savepoints inside, deadlocks retried. 67 new checks, 16 of them on MySQL.
- 2026-11-21 · Progress — The database planned (H9–H15), with Wesley: Laravel's query builder, typed by the tables an app declares; Eloquent-style models, typed; amounts as integers in minor units; Laravel's migrations and schema builder with a `hex` command; transactions scoped by async context; tests on real MySQL, rolled back; `@hex-js/database` and `@hex-js/console`; six steps.
- 2026-11-21 · Progress — Ledger's first call off the stub, with Wesley: its forgot-password page calls `hex-project` — `src/api/client.ts` (JSON, and a failure as ApiError, a 422 as its field's message) and `src/api/auth.ts`, the stub's `requestReset` gone; `/api` on the page's own origin, Vite's dev server and preview passing it on to `hex-project`; Ledger's suites answering it with a fake `fetch`. An email the API turns down shows under the field.
- **2026-11-21 · Milestone** — **Hex's core is done** (H1–H8), with Wesley, step 8 last: `@hex-js/testing` — HTTP tests as Laravel's on Node's test runner, `createTestClient(app)`, `postJson()` and the rest, and `TestResponse`'s assertions (statuses, headers, JSON paths, structure, validation errors). `hex-project`, Ledger's API, laid out as a Laravel app and run by Node's type stripping, answers its first request — `POST /api/forgot-password`, validated, 204 — with its tests. Hex: eight packages under `@hex-js`, 182 checks on Node 22, 24 and 26.
- 2026-11-21 · Progress — Hex's core, step 7 (H7, with Wesley): `@hex-js/validation` — Laravel's rules (about 55) and messages, `await request.validate({ … })`, `validate()` and `Validator`, the validated data typed by TypeScript from the rule strings themselves (required or optional, nullable, numbers, booleans, `in`'s values, nested keys and `*` arrays) and coerced to match; the app's own rule objects, async too, and messages and field names; `ValidationError` moved here. 166 checks on Node 22, 24 and 26.
- 2026-11-21 · Progress — Hex's core, step 6 (H6, with Wesley): `@hex-js/config` — `.env` files loaded by Node as the app boots (`.env.{APP_ENV}`, then `.env`, the real environment winning), then every file in `config/` discovered as Laravel's, read with `config("database.connections.mysql.port")` or `Config`, typed by the `HexConfig` an app declares from its files' exports; `env()` with fallbacks that type it; `app.environment()`; the default error handler's `debug` from `app.debug`. 147 checks on Node 22, 24 and 26.
- 2026-11-21 · Progress — Hex's errors renamed, with Wesley: Error, not Exception, as JavaScript names them — `HttpError`, `ValidationError`, `ErrorHandler` (`errorHandlerOf()`), and `error` for the class in a debug 500's JSON.
- 2026-11-21 · Progress — Hex's core, step 5 (H5, with Wesley): the `ErrorHandler`, as Laravel's — errors reported (`reportable()`, `dontReport()`, an error's own `report()`) and rendered, always as JSON (`renderable()`, an error's own `render()`): `HttpError` and `abort()` as their status, `ValidationError` as 422 with `{ message, errors }`, anything else a 500 with details only with `debug`; rendered inside the middleware stack, so middleware see the response. It replaces `serve()`'s `report`. 126 checks on Node 22, 24 and 26.
- 2026-11-21 · Progress — Hex's core, step 4 (H4, with Wesley): middleware, as Laravel's — global, groups and aliases with parameters (`role:admin,owner`) on the `Router`, per route with `middleware()` and `withoutMiddleware()`, classes made per request (from the container when bound) or functions, `next()` always giving a `Response`, and terminable middleware run once the response has gone. 113 checks on Node 22, 24 and 26.
- 2026-11-21 · Progress — Hex's core, step 3 (H3, with Wesley): `@hex-js/routing` — the `Router` and the `Route` facade, as Laravel's: methods, `{param}` and `{param?}` paths as Mana's router reads them, constraints, names and `url()`, nested groups with prefixes, name prefixes and middleware; a handler or a controller's method given the request and the path's params, typed by TypeScript from the path, the method checked; controllers made per request, from the container when bound; 404, 405 with `Allow`, OPTIONS. `RoutingServiceProvider` makes the router the app's handler, so `serve(app)` needs none. 100 checks on Node 22, 24 and 26.
- 2026-11-21 · Progress — Hex's core, step 2 reviewed (H2, with Wesley): Wesley's `@hex-js/http` reviewed and amended — errors reported before their 500; `HttpError`, H5's name, exported and answered with its status and headers; a JSON array body kept by index; a body over the limit refused by its Content-Length, with the connection closed; bytes sent as bytes; input frozen and nested in `only()`, as Laravel's; route parameters set outside `Request`'s API; comments, import order and docs brought to the house style. 71 checks on Node 22, 24 and 26.
- 2026-11-16 · Progress — Hex's core, step 2 (H2), built by Wesley: `@hex-js/http`, re-exported by `@hex-js/hex`. Each request in a container scope of its own, its JSON or form body read and bounded before the handler, input `unknown` with typed getters, safe from prototype keys; a handler's value turned into a response; `serve()` boots the app, listens and closes gracefully with it.
- 2026-11-16 · Progress — Hex's core, step 1 (H0, H1, with Wesley): Hex is npm workspaces under `@hex-js` — `container`, `foundation` and `hex` — on Node 22 or later and TypeScript 7, with no dependencies. The service container binds by class or typed key, made each time, once or once per scope, `make()` typed without a cast and synchronous; scopes keep their own values, for requests; cycles and scoped values outside a scope are errors that say so. `Application` is a container filled by service providers, registered then booted in order, once, and runs what's asked when it stops. 37 checks on Node 22, 24 and 26, and the types checked by TypeScript.
- 2026-11-15 · Progress — Hex's core planned (H1–H8), with Wesley: a typed service container with providers; Hex's own request and response over `node:http`; routes through a `Route` facade, with groups, names, `where` and Mana's `{param}` syntax; Laravel's middleware; an error handler; Node's `.env` with Laravel's `config()`; Laravel's string rules for validation, typed; Laravel-style HTTP tests.
- 2026-11-15 · Progress — Hex restarted (H0, with Wesley), after Mana was published: a framework for Ledger's real backend, modelled after Laravel, in TypeScript on Node; MySQL 8 first, PostgreSQL after; everything Hex's own but the database drivers; `hex-framework` (its old code removed in June, kept in its history) and `hex-project`, Ledger's API.

---

## Framework problems

### Foundations (H0)
| ID | Problem | Status | Decision |
|---|---|---|---|
| H0 | What is Ledger's backend built with, and where does it live? | Decided 2026-11-15 | Hex, Wesley's own framework modelled after Laravel, in TypeScript on Node (22 or later); MySQL 8 first, PostgreSQL after; all Hex's own but `mysql2` (later `pg`); `hex-framework`, started afresh, and `hex-project`, Ledger's API. *Amended:* npm workspaces under `@hex-js`, as Mana's. [log](decisions.md#h0--foundations) |

### The core (H1–H8)
Everything Ledger's API needs to answer one request end to end, before the database.

**Status:** Decided (2026-11-15), with Wesley; built in eight steps (see [Next](#next)): steps 1 and 2 done 2026-11-16, step 2 reviewed and steps 3 to 8 done 2026-11-21 — the core is done.

| ID | Problem | Status | Decision |
|---|---|---|---|
| H1 | How do Hex's parts find each other — the database, the mailer, the config, a controller's dependencies? | Decided 2026-11-15; built 2026-11-16 | A typed service container with service providers (register, then boot), keyed by a class or a typed key, so `app.make(Mailer)` is typed without a cast; dependencies written out in factories; `make()` synchronous, and scopes (`scoped()`, `app.scope()`) for what's made once per request. [log](decisions.md#h1--the-container) |
| H2 | What are a request and a response? | Decided 2026-11-15; built 2026-11-16 | Hex's own `Request` and `Response` over `node:http`, with Laravel's conveniences. [log](decisions.md#h2--requests-and-responses) |
| H3 | How are routes declared? | Decided 2026-11-15; built 2026-11-21 | A `Route` facade, as Laravel's: `Route.get("/invoices/{invoice}", [InvoiceController, "show"]).name("invoices.show")`, groups, `where`; a handler given `(request, params)` typed from the path; controllers made per request, from the container when bound; in `@hex-js/routing`. [log](decisions.md#h3--routes) |
| H4 | How does middleware work? | Decided 2026-11-15; built 2026-11-21 | Laravel's onion: `handle(request, next)`; global, grouped and per route by alias with parameters; terminable; registered on the `Router`, classes or functions, `next()` giving a `Response`. [log](decisions.md#h4--middleware) |
| H5 | How do errors become responses? | Decided 2026-11-15; built 2026-11-21 | An error handler, as Laravel's exception handler: HTTP errors, validation (422, `{ message, errors }`), not found, and 500s with details only in debug; apps report and render their own; always JSON, rendered inside the middleware stack, `debug` a handler option until H6. [log](decisions.md#h5--errors) |
| H6 | How are environment variables and configuration read? | Decided 2026-11-15; built 2026-11-21 | `.env` by Node's `process.loadEnvFile()`; config files read it with `env()`; the app reads them with `config("database.default")`, typed by the `HexConfig` an app declares; config files discovered in `config/` at boot, in `@hex-js/config`. [log](decisions.md#h6--environment-and-configuration) |
| H7 | How is a request's input validated? | Decided 2026-11-15; built 2026-11-21 | Laravel's string rules, `{ email: "required|email|max:255" }`, with its messages and 422 shape, the validated data typed from the rules by TypeScript; async; rule objects in arrays; in `@hex-js/validation`. [log](decisions.md#h7--validation) |
| H8 | How are apps, and Hex, tested? | Decided 2026-11-15; built 2026-11-21 | Laravel-style HTTP tests on Node's test runner: `test.postJson(…)` then `assertStatus()`, `assertJsonPath()`; the app on a free port; `@hex-js/testing`, a dev dependency; `hex-project` answers forgot-password with its tests. [log](decisions.md#h8--testing) |


### The database (H9–H15)
**Status:** Decided 2026-11-21, with Wesley; built in six steps, 2026-11-21 — connections, raw queries and transactions; the query builder; the schema builder, migrations and the `hex` command; models; relations; tests with the database and hex-project's first tables.

| ID | Problem | Status | Decision |
|---|---|---|---|
| H9 | How is the database queried? | Built 2026-11-21 | Laravel's query builder (`DB.table("invoices").where(…).get()`), typed by a `HexTables` interface the app declares; raw SQL beside it. [log](decisions.md#h9h15--the-database) |
| H10 | Models? | Built 2026-11-21 | Eloquent's flow, typed through: `Invoice.find(1)`, `invoice.save()`, relations with eager loading, casts, timestamps. [log](decisions.md#h9h15--the-database) |
| H11 | How are amounts stored? | Built 2026-11-21 | BIGINT minor units, read as safe integers; rates as DECIMAL strings. [log](decisions.md#h9h15--the-database) |
| H12 | How is the schema changed? | Built 2026-11-21 | Laravel's migrations on its schema builder, run by a `hex` command (migrate, rollback, fresh, seed, make:migration). [log](decisions.md#h9h15--the-database) |
| H13 | How do transactions work? | Built 2026-11-21 | `DB.transaction(async () => …)`, every query inside joining it through AsyncLocalStorage; nested ones savepoints. [log](decisions.md#h9h15--the-database) |
| H14 | What do tests run against? | Built 2026-11-21 | Real MySQL, each test rolled back. [log](decisions.md#h9h15--the-database) |
| H15 | Where does it live? | Built 2026-11-21 | `@hex-js/database` (mysql2 its one dependency); the CLI in `@hex-js/console`. [log](decisions.md#h9h15--the-database) |

### Sessions and authentication (H16–H23)
**Status:** Decided 2026-11-22, with Wesley; built in six steps (see [Next](#next)): steps 1 and 2 done 2026-11-22.

| ID | Problem | Status | Decision |
|---|---|---|---|
| H16 | Where are sessions kept? | Decided 2026-11-22; built 2026-11-22 | A `sessions` table, as Laravel 11's default; the browser holds a random id in an HttpOnly, SameSite=Lax cookie; `request.session()`, typed by `HexSession`; regenerated on sign-in. [log](decisions.md#h16h23--sessions-and-authentication) |
| H17 | How is CSRF stopped? | Decided 2026-11-22; built 2026-11-22 | Laravel's XSRF token, as Sanctum's SPAs use it: the XSRF-TOKEN cookie, sent back as X-XSRF-TOKEN on what changes something, 419 otherwise; `ValidateCsrfToken`. [log](decisions.md#h16h23--sessions-and-authentication) |
| H18 | Is signing in rate limited? | Decided 2026-11-22; built 2026-11-22 | Yes, as Breeze: 5 tries for an email from an IP, then 429; `@hex-js/cache` (database and array stores, `remember()` typed by its callback), `RateLimiter`, `throttle` built in. [log](decisions.md#h16h23--sessions-and-authentication) |
| H19 | Which packages? | Decided 2026-11-22 | One for each area, as Laravel's: `@hex-js/session`, `cache`, `auth`, `mail`. [log](decisions.md#h16h23--sessions-and-authentication) |
| H20 | How does authentication look? | Decided 2026-11-22 | Laravel's `Auth`, typed: guards and providers in `config/auth.ts`, the session guard now; `HexAuth` declares the user model, so `request.user()` is typed; `auth`, `guest`, `verified`. [log](decisions.md#h16h23--sessions-and-authentication) |
| H21 | How is mail sent? | Decided 2026-11-22 | Mailables, as Laravel's; `log` and `array` transports and `Mail.fake()` now, SMTP before Ledger goes live. [log](decisions.md#h16h23--sessions-and-authentication) |
| H22 | How do emails' links work? | Decided 2026-11-22 | Laravel's: reset tokens random, hashed, 60 minutes; confirmation links signed with `APP_KEY` (`URL.temporarySignedRoute()`). [log](decisions.md#h16h23--sessions-and-authentication) |
| H23 | Which of Ledger's calls first? | Decided 2026-11-22 | Module A: sign in and out, register, the user, reset a password, confirm an email and resend it; Ledger asks `GET /api/user` at start. [log](decisions.md#h16h23--sessions-and-authentication) |

### Not yet surfaced
To be surfaced and decided as their turn comes, each from what Ledger's API needs: invitations; Profile's changes and switching organisation; sending mail for real (SMTP); authorisation (Ledger's roles); tenancy (an organisation sees only its own books); logging; how Ledger's front end and API share the API's types; and Ledger's API module by module, the front end leaving the stub behind as each arrives.

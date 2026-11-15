# Hex & Ledger's API — Decision log

_Last updated: 2026-11-15_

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
- **Starting afresh:** `hex-framework` had been emptied on 2026-06-07 ("[reset] dummy want to take things piece by piece"); its history keeps the earlier Hex — an `Application`, configuration, its own `.env` reader, an error handler, facades, a route facade, middleware (JSON bodies, query strings, trimming strings, static files), providers, a server-side template engine, and on the `ledger` branch a container keyed by class with factories and cycle detection. Anything worth keeping comes back as a decision, not wholesale.

## The core

### H1 — The container
*Decided 2026-11-15, with Wesley:* Laravel's model — a service container, filled by service providers that register their bindings, then boot once all are registered. A binding is keyed by a class (`app.make(Mailer)`) or by a typed key, like Mana's `injectionKey()`, for what has no class of its own (`app.make(CONFIG)`), so what comes out is typed without a cast. A binding is a factory given the container; a singleton is made once; an instance is bound as it is. Constructor dependencies are written out in factories (`app.singleton(Mailer, app => new Mailer(app.make(Transport)))`); tests swap a binding.
*Weighed:* no container — `createApp()` and plugins, as Mana does, with modules importing what they need; autowiring constructors, as Laravel does, which TypeScript can only do with decorators and `reflect-metadata`, a package.

### H2 — Requests and responses
*Decided 2026-11-15, with Wesley:* Hex's own `Request` and `Response`, over `node:http`'s `IncomingMessage` and `ServerResponse`, with Laravel's conveniences — `input()`, `query()`, `route()` for parameters, `cookie()`, `header()`, `user()` — and a handler returning a response or a value (an object or array becoming JSON).
*Weighed:* the app as `handle(Request) => Promise<Response>` over the web-standard objects Node 22 has, with a thin adapter onto `node:http` — tests could call it with no socket. As decided, tests run the app on a port (H8).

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

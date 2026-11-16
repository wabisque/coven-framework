# Hex & Ledger's API — Roadmap

_Last updated: 2026-11-16_

## Contents
- [Approach](#approach)
- [Where things stand](#where-things-stand) — [next](#next), [milestones](#milestones)
- [Framework problems](#framework-problems) — [foundations (H0)](#foundations-h0), [the core (H1–H8)](#the-core-h1h8), [not yet surfaced](#not-yet-surfaced)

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
**Current next step (updated 2026-11-16):** Hex's core, step 3 of 8: routing, the `Route` facade and controllers (H3).

**Original next-step entry, retained as recorded before H2 was built:**
Hex's core, step 2 of 8, which Wesley builds: requests and responses over `node:http` (H2), in `@hex-js/http`, each request in a container scope of its own — the body read before the handler, input as `unknown` with typed getters, a handler's value turned into a response, `serve(app, { port })`; the plan, its choices and its checks are in the [log](decisions.md#h2--requests-and-responses). The steps — 1. the package, the container and the application (H1); 2. requests and responses over `node:http` (H2); 3. routing, with the `Route` facade, and controllers (H3); 4. middleware (H4); 5. the exception handler (H5); 6. environment and configuration (H6); 7. validation with Laravel's string rules, typed (H7); 8. HTTP tests (H8), and `hex-project` answering Ledger's first request. Then the database, then sessions and auth, then Ledger's API module by module.

### Milestones
Newest first.

- 2026-11-16 · Progress — Hex's core, step 1 (H0, H1, with Wesley): Hex is npm workspaces under `@hex-js` — `container`, `foundation` and `hex` — on Node 22 or later and TypeScript 7, with no dependencies. The service container binds by class or typed key, made each time, once or once per scope, `make()` typed without a cast and synchronous; scopes keep their own values, for requests; cycles and scoped values outside a scope are errors that say so. `Application` is a container filled by service providers, registered then booted in order, once, and runs what's asked when it stops. 37 checks on Node 22, 24 and 26, and the types checked by TypeScript.
- 2026-11-16 · Progress — Hex's core, step 2 (H2): added `@hex-js/http`, re-exported by `@hex-js/hex`. Requests load bounded JSON/form bodies before handling, get per-request container scopes, and expose typed accessors while keeping `input()` unknown; responses convert handler results, and `serve()` boots and gracefully closes the Node HTTP server. The 37 existing checks and 24 HTTP checks pass on Node 22 and 26, including HTTP types.
- 2026-11-15 · Progress — Hex's core planned (H1–H8), with Wesley: a typed service container with providers; Hex's own request and response over `node:http`; routes through a `Route` facade, with groups, names, `where` and Mana's `{param}` syntax; Laravel's middleware; an exception handler; Node's `.env` with Laravel's `config()`; Laravel's string rules for validation, typed; Laravel-style HTTP tests.
- 2026-11-15 · Progress — Hex restarted (H0, with Wesley), after Mana was published: a framework for Ledger's real backend, modelled after Laravel, in TypeScript on Node; MySQL 8 first, PostgreSQL after; everything Hex's own but the database drivers; `hex-framework` (its old code removed in June, kept in its history) and `hex-project`, Ledger's API.

---

## Framework problems

### Foundations (H0)
| ID | Problem | Status | Decision |
|---|---|---|---|
| H0 | What is Ledger's backend built with, and where does it live? | Decided 2026-11-15 | Hex, Wesley's own framework modelled after Laravel, in TypeScript on Node (22 or later); MySQL 8 first, PostgreSQL after; all Hex's own but `mysql2` (later `pg`); `hex-framework`, started afresh, and `hex-project`, Ledger's API. *Amended:* npm workspaces under `@hex-js`, as Mana's. [log](decisions.md#h0--foundations) |

### The core (H1–H8)
Everything Ledger's API needs to answer one request end to end, before the database.

**Status:** Decided (2026-11-15), with Wesley; built in eight steps (see [Next](#next)): step 1 done 2026-11-16.

**Status update (2026-11-16):** Steps 1 and 2 are now done.

| ID | Problem | Status | Decision |
|---|---|---|---|
| H1 | How do Hex's parts find each other — the database, the mailer, the config, a controller's dependencies? | Decided 2026-11-15; built 2026-11-16 | A typed service container with service providers (register, then boot), keyed by a class or a typed key, so `app.make(Mailer)` is typed without a cast; dependencies written out in factories; `make()` synchronous, and scopes (`scoped()`, `app.scope()`) for what's made once per request. [log](decisions.md#h1--the-container) |
| H2 | What are a request and a response? | Decided 2026-11-15; step 2 planned 2026-11-16 | Hex's own `Request` and `Response` over `node:http`, with Laravel's conveniences. [log](decisions.md#h2--requests-and-responses) |
| H3 | How are routes declared? | Decided 2026-11-15 | A `Route` facade, as Laravel's: `Route.get("/invoices/{invoice}", [InvoiceController, "show"]).name("invoices.show")`, groups, `where`. [log](decisions.md#h3--routes) |
| H4 | How does middleware work? | Decided 2026-11-15 | Laravel's onion: `handle(request, next)`; global, grouped and per route by alias with parameters; terminable. [log](decisions.md#h4--middleware) |
| H5 | How do errors become responses? | Decided 2026-11-15 | An exception handler: HTTP exceptions, validation (422, `{ message, errors }`), not found, and 500s with details only in debug; apps report and render their own. [log](decisions.md#h5--errors) |
| H6 | How are environment variables and configuration read? | Decided 2026-11-15 | `.env` by Node's `process.loadEnvFile()`; config files read it with `env()`; the app reads them with `config("database.default")`, typed. [log](decisions.md#h6--environment-and-configuration) |
| H7 | How is a request's input validated? | Decided 2026-11-15 | Laravel's string rules, `{ email: "required|email|max:255" }`, with its messages and 422 shape, the validated data typed from the rules by TypeScript. [log](decisions.md#h7--validation) |
| H8 | How are apps, and Hex, tested? | Decided 2026-11-15 | Laravel-style HTTP tests on Node's test runner: `test.postJson(…)` then `assertStatus()`, `assertJsonPath()`; the app on a free port. [log](decisions.md#h8--testing) |

**H2 status update (2026-11-16):** `@hex-js/http` is built, with bounded request parsing, request-scoped handling, typed accessors, responses and `serve()`. See the H2 milestone above and the implementation record in the [decision log](decisions.md#h2--requests-and-responses).

### Not yet surfaced
To be surfaced and decided as their turn comes, each from what Ledger's API needs: the database (connections and drivers, the query builder, models, migrations and seeding, transactions, exact money); sessions, cookies and CSRF; authentication (passwords, email verification, password resets, invitations) and mail; authorisation (Ledger's roles); tenancy (an organisation sees only its own books); a command line (`serve`, `migrate`, generators); logging; how Ledger's front end and API share the API's types; and Ledger's API module by module, the front end leaving the stub behind as each arrives.

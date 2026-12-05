# Issues

## 2026-12-01

- [x] There is no `coven migrate --seed` command. — *it exists; `npm run coven migrate --seed` gave the flag to npm. Use `node coven migrate --seed`*
- [x] There is no `hashed` cast. — *`casts: { password: "hashed" }`*
- [x] `npm run coven` is just too long. `node coven` seems nice. — *`node coven`*
- [x] `make:controller` does not exist. — *also `make:request`, `make:resource`, `make:command`, `make:model`*

## 2026-12-02

- [x] There needs to be a stronger way of binding form requests. — *forgetting to name one in `static requests` is now a type error at the route (run `npm run typecheck`); decorators can't be used with Node's type stripping. Earlier note: a controller names its form requests in `static readonly requests = { store: StoreRequest }`, and the router checks the method takes it. What should be stronger: binding by the method's parameter type (impossible once TypeScript's types are erased), a decorator-free way to name it at the route (`Route.post(…, [Controller, "store"])`), or an error when a method forgets to be named?*
- [x] `make:request` does not exists. — *`node coven make:request`*
- [x] There is no typing for form request rules. — *a rule string naming no rule (`"requird"`) is a type error. Earlier note: `FormRequest.rules({ … })` types `validated()` from the rules written (an `email` of `"required|email"` is a string, `"integer"` a number). What's missing is not clear: typing of the rule strings themselves (a typo in `"requird"`), or of rule objects?*
- [x] `FormRequest.safe` does not exist. — *`request.safe().only(…)`*
- [x] FormRequests do not have in-built authorisation. — *it exists as `authorise()` (British spelling)*
- [x] There is no `Response` Facade — *`Response` and `response()`*
- [x] There are no helper functions; eg. `response()`, `request()`, `auth()`, or `app()`. — *`response()`, `request()`, `auth()`, `app()`, `url()`, `route()`, `config()` and `env()` exist; `request()` and `auth()` only inside a request*
- [x] There is no URL generation functionality for features like signed urls and temporary signed urls. — *`URL.to()`, `URL.signed()`, `URL.temporarySigned()`, absolute routes, `url()` and `route()`*
- [x] Coven has no template engine. It's template engine should be mana. — *`view("name", data)` renders `resources/views/name.mana` on the server; Mana needs publishing first*
- [x] There is no way to specify views for mails. — *`this.view("mail.welcome", data)` in a Mailable*
- [x] There is no Rule facade to apply in-depth form validation rules. — *`Rule.unique()` and `Rule.exists()`*
- [x] There is no `DB.beginTransaction`, `DB.rollback`, and `DB.commit`. — *added; `DB.transaction()` already existed*
- [x] There is no type checking for request params. — *route params in handlers were typed from the path already; a form request's `input()`, `string()`, `integer()`, `boolean()`, `has()` and `only()` now take only the fields of its rules*
- [x] Resources cannot accept `null` values. `null` values should just make the resource null. — *a resource of null is null*
- [x] There is no type definitions for env variables. — *`config/env.ts` with `defineEnv()`, plus a `CovenEnv` declaration*

## 2026-12-05

- [ ] There is no guard mechanism for models—fillables, guarded. I am not sure if this is needed.
- [ ] There is no attribute casting for model columns. I'm not sure if a regular method counts; what do attribute casts really do?
- [ ] Resources don't normalise when put in a json response.
- [x] A user table whose password column is not `password` (the school system's `users.password_hash`) cannot sign in: Auth reads the `password` attribute only. — *`passwordColumn` on a provider in `config/auth.ts` (`passwordColumn: "password_hash"`); `Auth.attempt()` is still given `password`. Rehashing and the session's password fingerprint use it too*
- [x] The sessions table cannot hold anything of the app's own, so a multi-tenant app cannot have `school_id` on its sessions. Sessions exist before sign-in (the CSRF token), so the column must also allow null. — *`SessionManager.resolveColumnsWith((session) => ({ school_id: session.get("school_id") ?? null }))`, from a provider's `boot()`; the column is added to the sessions migration by the app, nullable*
- [x] There is no tenancy primitive: every query of a multi-tenant model must remember its `school_id`. — *`Model.table("students", { tenant: "school_id" })`, then `Student.forTenant(schoolId)` for the query (qualified by table) and `.create()`, `.firstOrCreate()`, `.updateOrCreate()` to make rows with the school filled in; another school's id is refused. Decided in H53, amending H26: explicit, nothing ambient*
- [ ] Models of a tenant still allow `Student.query()` and `Student.where(…)` without a tenant. A model that refuses an unscoped query would make forgetting impossible, but the session lookup, `Rule.unique()`, eager loading and factories all begin unscoped queries and would each need an escape (H53).

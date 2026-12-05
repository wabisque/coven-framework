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
- [ ] A session lasts only while it is used: it has an idle lifetime but no absolute one, so a busy session never ends. There is no way to end every session of a user (a password change, a disabled account).
- [ ] The database session driver stores the raw session id, so anyone who can read the sessions table can use its sessions.
- [ ] Hashing is scrypt only. There is no argon2id or bcrypt driver.
- [ ] Models have a single primary key, so a table whose key is several columns (`user_roles`, `student_guardians`) cannot be a model. I am undecided whether it should.
- [ ] A PDF with a name that has ɛ or ɔ in it needs a TrueType font registered, because the standard fonts are WinAnsi only; the renderer also has no flex, grid, float or `@font-face`.
- [ ] MySQL `DECIMAL` columns come back as strings (`"41.50"`), so a mark or an amount needs parsing before it is used as a number.
- [x] The schema builder cannot write the school schema's generated "marker" columns (one current year, one primary guardian) or its CHECK constraints. — *`storedAs()` and `virtualAs()` on a column, `table.check(name, sql)` and `.check(sql)` on a column, `table.dropCheck(name)`; checked against the school's tables on MySQL (H54)*
- [x] Backups keep only the newest N dumps and are not encrypted. — *`retention: { daily, weekly, monthly }` and `encryptionKey` in `config/backup.ts`; getting the files offsite is still the app's, and `health` already fails a backup more than 26 hours old (H54)*
- [x] There are no helpers for ordinals, money, phone numbers or SMS length. — *`Num.ordinal()`, `Num.currency()`, `Num.currencyFromMinor()`, `Phone.e164()` and `Sms.segments()` (H54)*

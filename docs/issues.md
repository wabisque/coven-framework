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

- [x] There is no guard mechanism for models—fillables, guarded. I am not sure if this is needed. — *Not added, by a decision that still stands (H10): `create()` and `fill()` take only the table's columns, checked by type, and request input is `unknown` until `validate()` gives only the fields that have rules, so a stray `is_admin` never reaches a model; a `fillable` list would be a second list to keep (H55)*
- [x] There is no attribute casting for model columns. I'm not sure if a regular method counts; what do attribute casts really do? — *Casts exist (`Model.table("t", { casts })`: one column read and written another way). The question was of custom attributes — a `full_name` of `first_name` and `last_name`: a getter on the class, a setter that writes the columns, `appends` to put it in the JSON (a name with no getter is now an error), and a generated column when it must be searched (H55)*
- [x] Resources don't normalise when put in a json response. — *A handler's returned object or array holding resources has each worked out, and `Response.json()` given a resource refuses it with a message to return it instead (H55)*
- [x] A user table whose password column is not `password` (the school system's `users.password_hash`) cannot sign in: Auth reads the `password` attribute only. — *`passwordColumn` on a provider in `config/auth.ts` (`passwordColumn: "password_hash"`); `Auth.attempt()` is still given `password`. Rehashing and the session's password fingerprint use it too*
- [x] A session lasts only while it is used: it has an idle lifetime but no absolute one, so a busy session never ends. There is no way to end every session of a user (a password change, a disabled account). — *`absoluteLifetime` in `config/session.ts`; `SessionManager.endUserSessions(userId, except?)`; a password change already ended the others (the password fingerprint), and a global scope on the user model ends a disabled account's (H56)*
- [x] The database session driver stores the raw session id, so anyone who can read the sessions table can use its sessions. — *the table keeps the SHA-256 of the id; live sessions ended when this came (H56)*
- [x] Hashing is scrypt only. There is no argon2id or bcrypt driver. — *`Hash.configure({ driver: "argon2id" })` on Node 24.7 or newer; scrypt hashes still check and are rehashed at sign-in (H56)*
- [ ] Models have a single primary key, so a table whose key is several columns (`user_roles`, `student_guardians`) cannot be a model. I am undecided whether it should. — *Left for now (2026-12-06): the school project will show whether it's needed; until then such a table is read and written with the query builder (`DB.table()`), which handles composite keys already.*
- [x] A PDF with a name that has ɛ or ɔ in it needs a TrueType font registered, because the standard fonts are WinAnsi only; the renderer also has no flex, grid, float or `@font-face`. — *`@font-face` (a `data:` address or the app's `resolveFont`; TrueType only), real flex rows, `grid-template-columns` grids and a narrow `float` (a row beside the next block); still no `flex-wrap`, `order`, text round a float, or WOFF/CFF fonts, and the standard fonts stay WinAnsi, so ɛ and ɔ still want a registered or `@font-face` TrueType font (H58)*
- [x] MySQL `DECIMAL` columns come back as strings (`"41.50"`), so a mark or an amount needs parsing before it is used as a number. — *kept as text on purpose, so no digit is lost; the `float` cast reads one as a number on a model, and money is better in integer minor units (H56)*
- [x] The schema builder cannot write the school schema's generated "marker" columns (one current year, one primary guardian) or its CHECK constraints. — *`storedAs()` and `virtualAs()` on a column, `table.check(name, sql)` and `.check(sql)` on a column, `table.dropCheck(name)`; checked against the school's tables on MySQL (H54)*
- [x] Backups keep only the newest N dumps and are not encrypted. — *`retention: { daily, weekly, monthly }` and `encryptionKey` in `config/backup.ts`; getting the files offsite is still the app's, and `health` already fails a backup more than 26 hours old (H54)*
- [x] There are no helpers for ordinals, money, phone numbers or SMS length. — *`Num.ordinal()`, `Num.currency()`, `Num.currencyFromMinor()`, `Phone.e164()` and `Sms.segments()` (H54)*
- [x] Models have no scopes. — *Local scopes `scopeInGrade(query, …)` called `Student.scope("inGrade", 3)`; global scopes as classes (`scopedBy` in the options, or `addGlobalScope()` in `booted()`), `withoutGlobalScope()`; observers in the options (`observedBy`) (H55)*
- [x] A migration can't create a view or a trigger, `db:types` doesn't read a view as a table, and `migrate:fresh` may not drop views. — *`Schema.createView()`, `createOrReplaceView()`, `createTrigger()` and their drops and `has…`; `db:types` writes a view's columns as `Generated<…>`; `readOnly: true` on a model over a view; `migrate:fresh` drops views (H57)*

## 2026-12-15

- [x] There are no ways to create pivot models using the cli tool. I don't even know whether pivot tables are possible. — *they were possible (`belongsToMany()`), and the guide now says how; `Model.pivot()`, `using` on the relation, and `node coven make:model StudentSubject -pm` (`-c`, `-r`) (H76)*
- [x] Chaining short options (`-mp`, `-mcr`) doesn't work. — *a token's letters are each an option now; `-mcr` is `-m -c -r` (H75); `make:model` has `-p`, `-c` and `-r` to run together (H76)*

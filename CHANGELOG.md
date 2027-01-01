# Changelog

Every package in this repository is released at the same version, so they share one changelog.
Changes go under **Unreleased** as they're made; a release moves them under its own version and date.

A change an app has to do something about (a renamed option, a migration to run, behaviour that now differs) also gets a bullet under **### Upgrading**: `coven upgrade` (the installer) shows those, and **Changed**, **Removed**, **Deprecated** and **Security**, for the versions between a project's and the one it moves to.

## [Unreleased]

## [0.9.0] - 2026-12-31

### Added

- **`firstOrNew()`, `firstOrCreate()` and `updateOrCreate()` on a query, and on a has-one or has-many relation (H79).** They were statics only (`Student.firstOrCreate(…)`); now `Student.where("active", true).firstOrCreate({ email }, { … })` looks among its own rows, and `country.related("regions").updateOrCreate({ key }, seed)` looks among the parent's, a model made having the parent's key. The statics are unchanged. Many-to-many and belongs-to relations don't have them yet.

## [0.8.0] - 2026-12-30

### Added

- **`node coven tinker` (H78).** A prompt in the app, as Laravel's: the app is booted, and in reach are `app`, the facades and helpers `@coven-js/coven` has (`DB`, `Hash`, `Cache`, `Schema`, …) and every model in `app/Models` by its name, `await` at the top level: `coven> await Student.where("grade", ">", 70).count()`. `--execute="…"` runs one expression, prints its value and ends. It refuses in production without `--force`, doesn't end on an error at the prompt (a thrown one, a rejected `await`, one nothing caught), and keeps a terminal session's history in `storage/framework/tinker_history`. A request's facades (`Auth`, `Token.create()`) don't work at it: there is no request. Where Node has a global of the name (`Storage`, `Request`, `Event`, …) Coven's is the one in reach, and the banner says so.
- **A model is shown by its attributes.** `console.log(student)` and a prompt show `Student { id: 1, name: 'Ama' }`, the hidden attributes left out, where it was `Proxy(Student {})`.
- **`ConsoleKernel` takes `stdin`,** a `Readable`, beside `stdout` and `stderr`: what a command that reads (`tinker`) reads, `process.stdin` unless said, and only a command that asks for it touches that.

## [0.7.0] - 2026-12-17

### Added

- **A token's own attributes (H77).** Columns the app added to the token table can be given to `Token.create(user, name, { abilities, attributes: { school_id: 3 } })`, written in the same insert that makes the token, and read back as `token.attributes` (from `Token.current()`, `Token.for()` or `AccessTokenRepository.find()`): the row's other columns, as the database gave them. The table's own columns (`id`, `user_id`, `name`, `token`, `abilities`, `last_used_at`, `expires_at`, `created_at`) are refused as attributes, an `undefined` is left out, and `toJSON()` doesn't carry them. A table with no extra columns, and a call with no attributes, are as before.

## [0.6.0] - 2026-12-15

### Added

- **Pivot models (H76).** `Model.pivot("student_subject")` is a model over a pivot table, its timestamps off unless said; `belongsToMany(() => Subject, { using: () => StudentSubject, pivot: ["term"] })` names it. Each related model's `pivot` is then an instance of it, typed as it, and `attach()`, `sync()`, `updateExistingPivot()` and `detach()` write through it (its casts, a ULID key, its observers), one row at a time; without `using` nothing changes. `node coven make:model StudentSubject -pm` writes the model for `student_subject` and a migration with its own `id`, the two keys and the pair unique; `-c` also makes a controller and `-r` a resource one (`-mcr` is all three). The database guide has a section on pivot tables.

### Fixed

- **Short options can be run together (H75).** `node coven make:model Student -mcr` is `-m -c -r`: a token's letters are each an option, a flag set and a letter that takes a value taking the rest of the token (`-tusers`, `-t=users`) or the next one. Before, the first letter was the option and the rest its value, so `-mcr` failed with `The "--migration" option takes no value.` An unknown letter in the run is named. Nothing that was given as before changes meaning; `-h` is still only the whole token.

## [0.5.0] - 2026-12-10

### Added

- **`Gate.define()` and the `can` middleware (H71).** An ability on no model: `Gate.define("view-reports", (user) => user.role == "admin")`, given the user and what it's asked with, answering `true`, `false` or an `AuthorisationResponse`; asked by name — `Gate.allows("view-reports")`, `Gate.authorise("close-term", term)` (also `denies()` and `inspect()`) — and declared once in `CovenAuth`'s `abilities` (`{ "view-reports": []; "close-term": [term: Term] }`), so a name or its arguments mistyped is a type error. A policy's method wins for a model whose policy has one by that name; a name never defined is an error, not a refusal; one is defined once; `Gate.has(name)`; shared by `forUser()`. `can:view-reports` (the `Authorise` middleware, aliased `can`; `can:view-term,2026` passes strings) and `.can("view-reports")` on a route, a group, a router and `Route`: 403 in the ability's words, 401 for no one signed in. Only abilities that take no model: a route's `can()` for a model's ability needs route-model binding, which isn't there. With policies declared and no `abilities`, defining an ability on no model is a type error until it's named.
- **`make:factory` and `make:test` (H72).** `node coven make:factory StudentFactory` (`--model=Student`, `--database=`) writes `database/factories/StudentFactory.ts` for a model with a `definition()` that gives each column an insert has to be given, read from the migrated table — none the database fills in (`id`, a default, a null), nor a ULID or UUID key or the timestamps the model makes — as a value of the column's type (`this.index` in text and numbers, so a unique column stays unique; an enum's first value; a date; `false` for a boolean cast), so the file compiles and saves. A foreign key is a `1` with a warning: make that row first. It refuses without the model, its table (migrate first), or for a view. `node coven make:test Students` writes `tests/Feature/Students.test.ts` (the app, a test client, `useDatabase()` and a `GET /up` that passes), `--unit` `tests/Unit/Students.test.ts`; a trailing `Test` is dropped.
- **`coven add <option>` (H73).** `npx @coven-js/installer add deployment` (or `realtime`, `backups`, `files`, a comma-separated list too) gives a project made without an option what `coven new --with=` would have: the option's files the project doesn't have, its lines at the starter's markers in `bootstrap/`, `config/` and `routes/`, its `.env` keys, and any scripts and packages. It never replaces a file the project has (one of the same name is left, and said), and a marker it can't find is said with the lines to add by hand. `--dry-run` changes nothing. A project made before the installer recorded its options has them worked out from its files.
- **An S3 disk for `@coven-js/storage` (H74).** `{ driver: "s3", bucket, region, key, secret }` in `config/filesystems.ts` keeps a disk's files in an S3 bucket, or in MinIO, Cloudflare R2, DigitalOcean Spaces or Backblaze B2 with an `endpoint`; nothing that uses `Storage` changes. The requests are signed (AWS Signature Version 4) and sent with `fetch`, so it asks for no package. A stream is sent as it's read, in parts of 8 MiB (`partSize`) when it's larger, and an upload that fails is abandoned; requests that fail on the network or with a 5xx are tried again (`retries`). `token`, `root` (a folder in the bucket), `usePathStyleEndpoint` and `timeout` are settings too. `S3Driver` and the `S3Settings` type are exported.

### Upgrading

- **`Gate.before()`'s callback is given `(user, ability, ...args)`**, not `(user, ability, model, ...rest)`: for an ability on no model the first argument isn't a model. A callback you wrote that reads `model` without saying what it is (`(user, ability, model) => model.id`) has `model` as `unknown` now: check it first (`model instanceof Student`). One that says `model: AnyModel` is unchanged.
- **`StorageError`'s `code` has a fourth value, `"failed"` (H74):** a disk that couldn't do what it was asked, which an S3 disk says when S3 refuses or can't be reached. A `switch` over `StorageError["code"]` that must name every case needs it. The `local` and `memory` disks never say it.

## [0.4.0] - 2026-12-09

### Added

- **`Gate.before()`, as Laravel's (H70).** A callback asked before a policy: `Gate.before((user) => user.role == "admin" ? true : null)` lets administrators do anything. `true` allows, `false` denies (a plain boolean for everyone denies everyone it gives `false`), an `AuthorisationResponse` does too in its words, and `null` or nothing leaves it to the policy. Callbacks run in order, the first to decide wins, `forUser()` shares them, and a guest is refused without one being called. It runs after the policy and the ability are found, so a model with no policy is still an error for an administrator.
- **Pagination, as Laravel's (H69).** `paginate(perPage, { page, pageName, path, query })` and `simplePaginate()` on the query builder, a model's query, a relation's and (as statics) `Model.paginate()`: a `LengthAwarePaginator` (items, `total`, `lastPage`, `from()`, `to()`, `nextPageUrl()` and the other links, `through()`) or a `Paginator` (a next page or none, with no count). The page is the request's `?page=` (a page that isn't a whole number from 1 is the first, never an error), links keep the request's query string, and a page as JSON — or `Resource.collection(page)` — is `{ data, links, meta }`. How many to a page must be a whole number from 1. `@coven-js/http` now depends on `@coven-js/database`.
- **More generators (H68).** `make:middleware`, `make:policy` (`--model=`), `make:job`, `make:event`, `make:listener` (`--event=`, `--queued`), `make:mail`, `make:notification`, `make:rule` and `make:provider`, beside `make:controller`, `make:request`, `make:resource` and `make:command`. Each writes a class in its folder (`app/Policies`, `app/Jobs`, …), never over a file that's there, and says what is left to do (none registers itself). A plain listener is in `app/Handlers`, a queued one in `app/Listeners`.
- **File uploads and storage, as Laravel's (H67).** A form with files (`multipart/form-data`) is read as it arrives: `request.file()`, `request.files()` and `request.hasFile()` give `UploadedFile`s, also found in `request.input()` and validated with the other fields. A file is judged by its bytes (`file.type`, `file.extension()`, a picture's `width` and `height`), never by the client's type or extension; one up to `uploads.memoryBytes` stays in memory, a larger one goes to a private temporary file, and temporary files are removed when the request has been answered. New rules: `file`, `image` (SVG only as `image:allow_svg`), `mimes`, `mimetypes`, `extensions`, `dimensions`; `max`, `min`, `size` and `between` on a file are kilobytes. New config `http.uploads` (`maxBytes`, `memoryBytes`, `maxFiles`, `tempPath`).
- **`@coven-js/storage`, a new package** (included in `@coven-js/coven`): `StorageServiceProvider`, the `Storage` facade and disks (`local`, on `storage/app` by default and never served, and `memory`), `file.store("avatars")`, `Storage.putFile()`, `get`, `put`, `download` and the rest of Laravel's, checked paths (no `..`, no leading slash, no symbolic link out of the disk), `Storage.fake()`, and `Storage.extend()` for another driver (S3). Not built: an S3 driver, a public disk, streamed downloads.
- **Testing:** `UploadedFile.fake(name, contents)`, `UploadedFile.fakeImage(name, width, height)` and `client.postMultipart(path, data)`.
- **The Coven guide**, in `docs/guide/`: task by task, with code that was run. Getting started, your first API (a students resource built and tested step by step, listed a page at a time), requests and validation, responses and resources, the database, signing in (sessions, CSRF and why a `419` happens, tokens for other domains, Postman), testing, troubleshooting by status code and by the words of the error, mail, queues and the scheduler, files (receiving and keeping an upload, and PDF, Excel and CSV), events and notifications, authorisation (with `Gate.before`), and putting it on a server. The READMEs lead with `coven new` and point to it.
- **Personal access tokens, as Laravel Sanctum's (H66).** A `token` guard (`{ driver: "token", provider: "users" }` in `config/auth.ts`) signs a client in by `Authorization: Bearer <token>`, for a front end on another domain, a mobile app or a script; `Token.create(user, name, { abilities, expiresAt })` makes one (the app's own endpoint calls it), `Token.current()`, `Token.can()`, `Token.for()`, `Token.revoke()` and `Token.revokeAll()` use them, the `abilities:` and `ability:` middleware check what a token may do, and `node coven make:token-table` writes the table's migration. The secret is shown once and only its SHA-256 is kept.
- `Auth.sessionGuard()`, the guard signing in and out is done through.

### Changed

- **A request with a bearer token and no session cookie gets no session and no CSRF check:** `StartSession` and `ValidateCsrfToken` pass it by, so a token client doesn't write a row of `sessions` a request or need a CSRF token. A request with the session cookie is as before (H66).

### Upgrading

- **A form with files was `415`; now it's read (H67).** An app that wants uploads registers `StorageServiceProvider`, adds `config/filesystems.ts` (`{ default: "local", disks: { local: { driver: "local", root: "storage/app" } } }`), and, behind nginx, raises `client_max_body_size` to match `http.uploads.maxBytes` (20 MB by default). A new project has all three; `coven upgrade` shows this note. The body is read before middleware runs, so a guest can send a file up to `maxBytes` before `auth` refuses it: set `maxBytes` to the largest upload the app accepts. Put `uploads.tempPath` on a disk with room if files are large (the system's temporary folder may be in memory). The new package's first release is published by hand (see `docs/publishing.md`).
- **`Auth.guard()` and `auth()` are typed as a session guard or a token guard (H66),** so `Auth.guard("web").login(user)` no longer compiles: use `Auth.sessionGuard("web")` (or the `Auth.login()` facade). Behaviour is the same for the session guard.
- **The starter has one kit, Auth (H65).** `coven new` no longer asks for a kit, and None and Organisations are gone; `coven upgrade` on a project made with either bumps its packages and shows this changelog, and says there is no starter to compare it with. The Auth kit is one `AuthenticationController` (`register`, `login`, `logout`, `user`, `forgotPassword`, `resetPassword`, `verifyEmail`, `resendVerification`) with no profile; a project made earlier keeps its controllers.
- **`config/cors.ts` allows the `Authorization` header** in a new project's `allowedHeaders`: add it to a project's own if a page on another origin is to send a token.

### Removed

- **The Organisations starter kit, the None kit and the kit choice in `coven new` (H65):** `--kit=none` and `--kit=organisations` are refused ("gone"); every project has the Auth kit. The Auth kit's profile (name, email change, password change) is gone with them: it was the starter's, not the framework's, and an app that wants one writes it.

### Fixed

- `createTestClient()` listens on `127.0.0.1`, where its client asks, not on every address: with test files running side by side, a port free on `::` could already be another process's on `127.0.0.1`, and a request went to that server (a stray 404, or no answer at all) (H62).

## [0.3.1] - 2026-12-06

### Fixed

- The publish script no longer asks for an `npm login` inside a GitHub Actions workflow that npm trusts (OIDC), which stopped the first attempt at 0.3.0's release before anything was sent. 0.3.0 was then published from the fixed commit, and 0.3.1 is the same contents again: use either.

## [0.3.0] - 2026-12-06

### Added

- `pdf(name, data, options)`: a view's PDF as a response, shown in the browser or (`inline: false`) saved under `filename` (H60).
- `View.pdf(name, data, options)`: a view laid out as a PDF document, with `Pdf.html()`'s options; `@coven-js/view` now depends on `@coven-js/pdf` (H59).
- PDF from HTML: `@font-face` (TrueType, from a `data:` address or the app's new `resolveFont(src)` option; nothing is read or fetched otherwise), `display: grid` with `grid-template-columns` (`fr`, lengths, `%`, `auto`, `repeat()`), `gap` and `grid-column: span n`, `float: left` and `right` beside the next block, and for flex rows `flex`, `flex-grow`, `flex-basis`, `justify-content`, `align-items`, `align-self`, `gap` and `row-reverse`. Not read: `flex-wrap`, `order`, text round a float (H58).
- Views and triggers in migrations: `Schema.createView()`, `createOrReplaceView()`, `dropView()`, `createTrigger()`, `dropTrigger()`, `hasView()`, `hasTrigger()`, `getViews()` and `getTriggers()`; models' `readOnly` option; `db:types` writes a view's columns as `Generated<…>`; `migrate:fresh` drops views (H57).
- Sessions: `absoluteLifetime`, and `SessionManager.endUserSessions()` (H56).
- `Hash.configure({ driver: "argon2id" })`, argon2id hashes in the standard form; scrypt hashes still check and are rehashed (H56).
- Scopes (H55): local scopes as `scope…` methods, called `Student.scope("inGrade", 3)`; global scopes as classes (`scopedBy`, or `addGlobalScope()` in `booted()`) with `withoutGlobalScope()` and `withoutGlobalScopes()`; observers in the options (`observedBy`). An appended name a model has no getter for is an error.
- A handler's returned object or array may hold resources: each is worked out for the request, and `Response.json()` refuses one with a message that says to return it (H55).
- Generated columns (`storedAs()`, `virtualAs()`) and CHECK constraints (`table.check()`, a column's `check()`, `dropCheck()`) in the schema builder (H54).
- `retention` (days, weeks and months) and `encryptionKey` for backups: encrypted dumps are `.sql.gz.enc`, and old plain ones stay readable beside them (H54).
- `Num` (`ordinal()`, `currency()`, `currencyFromMinor()`), `Phone.e164()` and `Sms.segments()` in `@coven-js/support` (H54).
- A provider's `passwordColumn` in `config/auth.ts`: where a user's password hash is, `password` unless said (H53).

### Changed

- **PDF from HTML: a `display: flex` row no longer shares its room over among its items.** Items are as wide as their content (or `width`, `flex-basis`), as in a browser; use `justify-content: space-between` or `flex: 1` where the old behaviour was wanted. A stretched flex item's background and border now fill the row's height (H58).
- The database session driver keeps the SHA-256 of a session's id, not the id: sessions already in the table end when this is deployed (H56).

### Fixed

- PDF from HTML: a rule for `body` (`body { font-family: … }`) now reaches markup that has no `<body>` tag, without the browser's margin (H58).
- PDF from HTML: a column holding a picture with a margin, or a nested table with bordered cells, is as wide as that needs; it was a few points short (H58).
- PDF from HTML: a box's background was drawn over the backgrounds of what was inside it (a shaded band in a shaded card, a shaded cell in a shaded table); it is behind them now (H58).
- A backup's file may not have been fully written when the dump program ended: the run waits for its last stage (H54).

## [0.2.0] - 2026-12-05

### Added

- `@coven-js/view`: Mana templates rendered on the server — `view()`, the `View` facade, `config/view.ts` — and `Mailable.view()` and `textView()` for a mail's body (H51). Needs Mana with `renderToString()`.
- `URL.to()`, `URL.frontend()`, absolute `route()`, `signedRoute()` and `temporarySignedRoute()`, and `URL.signed()` and `URL.temporarySigned()` for any path; the helpers `url()` and `route()` (H50).
- Models' `uniqueIds` option, UUIDs and ULIDs for columns beside the key; `create()` no longer asks for a generated key (H50).
- `make:controller`, `make:request`, `make:resource`, `make:command` and `make:model` (H50).
- The `hashed` cast, `Hash.isHashed()`, `FormRequest.safe()` (`ValidatedInput`), resources of `null`, and `DB.beginTransaction()`, `commit()` and `rollback()` (H50).
- The helpers `app()`, `request()` and `auth()` (H50).
- `response()` and `ResponseFactory`; `Response.make()`, `Response.file()`, and headers on `Response.json()`, `noContent()` and `redirect()` (H50).
- `Rule.unique()` and `Rule.exists()` (`UniqueRule`, `ExistsRule`), for a table or a model; rule strings are checked by TypeScript, so a typo like `"requird"` is an error where it's written; a form request a controller doesn't name is an error at the route (H50).
- Typed environment variables: `config/env.ts` with `defineEnv()`, checked at boot and read by `env()` as declared, typed through `CovenEnv` (H50).
- A form request's input methods take only the fields its rules name (`Request` is generic in its fields) (H50).
- The starter's `coven` file, so `node coven migrate --seed` works (H50).

## [0.1.0] - 2026-11-30

The first release.

### Added

- `@coven-js/container`: the service container. `bind()`, `singleton()`, `scoped()` and `instance()` by a
  class or a key from `bindingKey()`, and `make()`, typed by its key without a cast; `scope()`, a container
  over another, keeping its own scoped values; `ContainerError` for what it can't make, a cycle named.
- `@coven-js/foundation`: `Application`, a container filled by service providers (`ServiceProvider`'s
  `register()` and `boot()`), registered then booted in order, once; `terminating()` and `terminate()`.
- `@coven-js/http`: `Request`, `Response`, `HttpError`, `HttpKernel` and `serve()`, answering each request
  over `node:http` in a container scope of its own.
- `@coven-js/config`: `.env` files loaded by Node as the app boots, then every file in `config/`, read with
  `config("database.default")` or `Config`, typed by the `CovenConfig` an app declares; `env()` with typed
  fallbacks; `app.environment()`. The default error handler's `debug` is `app.debug`.
- `@coven-js/http`'s `ErrorHandler`: every error reported and rendered as JSON, with Laravel's `reportable()`,
  `renderable()` and `dontReport()`, errors' own `report()` and `render()`, and details on 500s only with
  `debug`; `abort()`. It replaces `serve()`'s `report`.
- `@coven-js/validation`: Laravel's rules and messages, `validate()`, `Validator` and `request.validate()`, the
  validated data typed from the rule strings; rule objects of an app's own; `ValidationError` (422,
  `{ message, errors }`), which the error handler renders.
- `@coven-js/routing`: `Router`, the `Route` facade, groups, names and `url()`, controllers made per request, and
  `RoutingServiceProvider`, which makes the router the app's HTTP handler (`HTTP_HANDLER`, `serve(app)`).
  Middleware, as Laravel's: global, groups and aliases with parameters on the `Router`, per route with
  `middleware()` and `withoutMiddleware()`, classes or functions, `next()` giving a `Response`, and
  terminable middleware run once the response has gone.
- `@coven-js/testing`: HTTP tests as Laravel's — `createTestClient(app)`, `get()`/`postJson()` and the rest, and
  `TestResponse`'s assertions (`assertStatus()`, `assertJsonPath()`, `assertJsonValidationErrors()`…).
- `@coven-js/database`: connections to MySQL over a `mysql2` pool, from `config/database.ts`, by
  `DatabaseManager`, `DatabaseServiceProvider` and the `DB` facade; `select()`, `selectOne()`, `scalar()`,
  `insert()`, `update()`, `delete()` and `statement()` with `?` bindings; `QueryError`; `listen()`;
  `transaction()`, joined by every query inside through `AsyncLocalStorage`, savepoints inside, a deadlock run
  again. Sessions in UTC; a BIGINT a safe number, a DECIMAL a string.
- `@coven-js/database`'s query builder: `DB.table()`, Laravel's names typed by the `CovenTables` the database
  declares — `tableTypes()` writes it — with `Generated<T>` and `Default<T>` for inserts; selects, joins, wheres,
  groups, orders, locks, aggregates, inserts, upserts, updates and deletes; `clone()`, `toSql()`,
  `DB.raw()`, `sole()`'s `RecordsNotFoundError` and `MultipleRecordsFoundError`.
- `@coven-js/console`: `Command` with Laravel's signatures, typed (`Command.signature("…")`), `CommandError`,
  `ConsoleKernel` — what an app's `coven.ts` hands the command line to, as Laravel's artisan — and
  `registerCommands()`; commands found in `app/Console/Commands/`, `list` and `--help`.
- `@coven-js/database`'s schema builder (`Schema`, `Blueprint`, Laravel's columns, modifiers, indexes and foreign
  keys), `Migration`, `Migrator` and `Seeder`, and the commands `migrate`, `migrate:rollback`, `migrate:reset`,
  `migrate:refresh`, `migrate:fresh`, `migrate:status`, `make:migration`, `make:seeder`, `db:seed` and
  `db:types`, the tables' types written after each migrate.
- `@coven-js/database`'s models: `Model.table()`, attributes as properties typed by the table and casts,
  statics and `ModelQuery` giving models, `create()`, `save()`, `update()`, `delete()`, events and observers,
  timestamps, `ModelNotFoundError` (a 404); `Collection`, an Array with Laravel's methods.
- `@coven-js/http`'s error handler answers an error with an `httpStatus` with that status, unreported.
- `@coven-js/database`'s relations: a model's `this.belongsTo()`, `this.hasOne()`, `this.hasMany()`,
  `this.belongsToMany()` in its `relations`, the keys given checked against their tables; `with()` and `load()`, typed only once loaded; `has()`, `whereHas()`, `whereDoesntHave()`,
  `withCount()`; `related()` with `create()`, `associate()`, `attach()`, `detach()`, `sync()`.
- `@coven-js/database`'s factories: `Factory.for(Model)`, typed by the model's `create()`; `count()`, `state()`,
  `sequence()`, `make()`, `create()`. `Connection.beginTestTransaction()` and `rollBackTestTransaction()`.
- `@coven-js/testing`'s `useDatabase(app)`: each test in a transaction rolled back, which the app's queries join.
- `@coven-js/hashing`: `Hash.make()`, `Hash.check()`, `Hash.needsRehash()`, on Node's scrypt.
- `@coven-js/http`'s cookies: `response.cookie()` and `withoutCookie()`, HttpOnly and SameSite=Lax unless said;
  `request.cookies()`; `request.session()` and `hasSession()`, typed by `RequestServices`.
- `@coven-js/session`: sessions kept in a table (`make:session-table`) or in memory, started and saved by the
  `StartSession` middleware, typed by `CovenSession`, regenerated and invalidated; `ValidateCsrfToken`, the
  session's token checked on what changes something and sent as the XSRF-TOKEN cookie; `SessionServiceProvider`
  and `config/session.ts`.
- `@coven-js/cache`: Laravel's `Cache` on a table (`make:cache-table`) or in memory, `remember()` typed by its
  callback, `add()` and `increment()` atomic; `cache:clear`; `RateLimiter`, `Limit` and named limiters; the
  `throttle` middleware, aliased by `CacheServiceProvider`, 429 with Retry-After and the X-RateLimit headers.
- `@coven-js/auth`: Laravel's `Auth`, its session guard and model provider from `config/auth.ts`, typed by the
  user model `CovenAuth` names; `attempt()`, `login()`, `logout()`, `user()`; a changed password signing other
  sessions out; the `auth`, `guest` (409) and `verified` middleware; `AuthenticationError` (401).
- `@coven-js/http`: each request run as the current request, through what it awaits; `await request.user()`;
  `USER_RESOLVER`. `throttle` counts a signed-in user by their key.
- `@coven-js/mail`: `Mailable`, written as Laravel's MailMessage and laid out as text and HTML; the `Mail` facade,
  `log` and `array` transports, `Mail.fake()` and its assertions.
- `@coven-js/schedule`'s `onOneServer()`: of the servers that run the schedule, one runs a task each minute it's due, by a lock in the shared cache; `schedule:list` has a Notes column.
- `@coven-js/http`: a request's id (`request.id`, `X-Request-Id` on every response, and on an error's record), and a line in the log for each request once it's answered —
  method, path (never the query), status, time, client — at the level its status calls for, `logging.requests` in the configuration.
- `@coven-js/queue`'s `queue:restart`: asks every worker, in any process or machine sharing the cache, to stop after its job, for a supervisor to start again.
- `@coven-js/events`: Laravel's events — `Event.dispatch()`, listeners as functions, classes with a `handle()` or queued listeners (jobs kept with the event's
  data), an app's `listen()` map in an `EventServiceProvider`, `Event.fake()` and its assertions.
- `@coven-js/notifications`: Laravel's notifications — `Notification`, `Notifications.send()`, the `mail` channel (built when sent, queued) and the `database`
  channel (`Notifications.for(user)`: list, unread count, mark read, delete), `extend()` for more, `make:notifications-table`, `Notifications.fake()`.
- `@coven-js/support`: `Str` — `uuid()` (v4), `orderedUuid()` (v7, sorting by when it was made, kept in order within a millisecond), `ulid()`, `isUuid()` and
  `isUlid()`. The database's models take `keyType: "uuid" | "ulid"` (the key made when it's created), the schema `foreignUuid()` and `foreignUlid()`,
  validation a `ulid` rule, routes `whereUlid()`; a notification has an id, an ordered UUID, for each notifiable it goes to.
- `@coven-js/websockets`: RFC 6455 on Node's `net` and `crypto` — the handshake (origin checks), the frame codec, and `WebSocketConnection`.
- `@coven-js/broadcasting`: Laravel's broadcasting, with a WebSocket server of its own — `coven websockets:start`, Coven's small JSON protocol, public and private
  channels, a private one signed by the app (`Broadcast.routes()`, `Broadcast.channel("user.{id}", …)` in `routes/channels.ts`); `Broadcast.event()` and
  events with `broadcastOn()` pushed through the queue to a signed `POST /apps/events`; the `websockets`, `log`, `array` and `null` connections; `Broadcast.fake()`.
- `@coven-js/notifications`'s `broadcast` channel: `toBroadcast()` (or `toDatabase()`, `toArray()`) as the event `notification` on the notifiable's private channel.
- `@coven-js/spreadsheets`: `Csv` (RFC 4180 `stringify`, `table`, `parse`; a byte order mark, delimiters, and a leading quote mark on text a spreadsheet would run as a formula) and `Workbook` /
  `Worksheet` (an .xlsx with its own ZIP: shared strings, numbers, dates, formulas, styles and number formats, column widths, merged cells, frozen headings, filters, printing; `Workbook.table()`).
- `@coven-js/pdf`: `Pdf` and `PdfDocument` — a builder (headings, text, runs, lists, tables with repeating headings, rules, images, boxes, headers and footers, page breaks) and HTML with CSS
  (`Pdf.html()`, `document.html()`: a tolerant parser, the cascade, `@media print` and `@page`, tables, lists, flex rows, pictures, links) laid out on pages; the standard fonts and TrueType
  families registered with `registerFont()`, embedded in part, with fallback for characters a face lacks; JPEG and PNG.
- `@coven-js/mail`: attachments (H44) — `attach(path, { as, mime })` and `attachData(bytes, name, { mime })` on a Mailable and a `MailMessage`; the message carries `attachments` (`{ name, type, content }`, base64, so a queued mail holds them in its payload); the SMTP transport sends a `multipart/mixed` with each file (non-ASCII names as RFC 2231); 10 MiB at most, a name or type that would write a header refused; the `log` transport names them.
- `@coven-js/support`: `Threads.run()` and `ThreadError` (H45) — a module's default function run on a worker thread of its own, with a timeout and a heap limit, the input and the answer copied; at most `Threads.limit()` at once.
- `@coven-js/http`'s `Response.download()`: a file for the browser to save, its type by extension, its name in ASCII and UTF-8 in `Content-Disposition`.
- `@coven-js/health`: `GET /up` and `GET /health` (503 when a check the app can't serve without fails; the detail only for a token's holder), checks for the database, cache, storage,
  queue, a worker and the scheduler (by `Heartbeat`), the WebSocket server and the last backup, `Health.check()` for an app's own; `coven health:check` and `coven doctor`, the audit of how an app is set up to run.
- `@coven-js/backup`: `backup:run` (`mysqldump`, compressed, checked, the newest kept, `latest.json`), `backup:list`, `backup:clean`, `backup:restore`; the password in a private options file, not on a command line.
- `@coven-js/http`: `trustedProxies` — `request.ip()` from `X-Forwarded-For` read from the right, `scheme()`, `secure()`, `host()`, `origin()`; `config/http.ts`'s timeouts and a graceful `close()`.
- `@coven-js/routing`'s `SecureHeaders` (HSTS only over HTTPS) and `Cors`, global middleware configured by `config("security")` and `config("cors")`.
- `@coven-js/testing`'s `TestResponse.bytes()`: a download's own bytes, which `body`, as text, can't be.
- `@coven-js/cache`'s `Heartbeat`; `@coven-js/config`'s `${VAR}` and `${VAR:-default}` in `.env` files.
- `@coven-js/mail`: `MailMessage`, a Mailable written inline.
- `@coven-js/schedule`: Laravel's task scheduler — `routes/console.ts` defining commands, jobs and functions with Laravel's frequencies (`daily()`,
  `weeklyOn()`, `at()`, `weekdays()`, `cron()`) narrowed by times of day, environments and conditions, in a time zone; `coven schedule:run` (a cron
  entry every minute), `schedule:work` and `schedule:list`; each task on its own, `withoutOverlapping()` through the cache, hooks.
- `@coven-js/log`'s `Log.handleUncaught()`: an unhandled rejection or an uncaught exception written as `critical`, then the process ends with 1.
- `@coven-js/queue`: Laravel's queues — `Job` (kept as JSON, made again by a worker), `Job.dispatch()`, the `Queue` facade, `sync`, `array`
  and `database` connections (one worker takes a job, whatever the number), `coven queue:work` with tries, backoff, a timeout and a
  graceful stop, failed jobs (`queue:failed`, `queue:retry`, `queue:forget`, `queue:flush`), `make:queue-table`, `Queue.fake()`.
- `@coven-js/mail`: `Mail.to(user).queue(mail)` — built now, sent by a worker, tried three times — and `Mail.fake()`'s queued mail and
  assertions.
- `@coven-js/log`: Laravel's `Log` — the eight levels of PSR-3, channels from `config/logging.ts` (`stack`, `single`,
  `daily` with old files removed, `stderr`, `array`, `null`), Laravel's text lines with an error's stack and causes,
  `Log.fake()` and its assertions. The default error handler logs the errors it reports to it, with the request's method and path.
- `@coven-js/mail`'s `smtp` transport: Coven's own SMTP client (Node's `net` and `tls`, no dependency) — TLS from the
  first byte or STARTTLS, `AUTH PLAIN` or `LOGIN`, a `multipart/alternative` message with encoded words for what
  isn't ASCII; `SmtpError`, with the server's code and whether it may pass.
- `@coven-js/routing`: the `URL` facade and signed URLs (`signedRoute()`, `temporarySignedRoute()`), the `signed`
  middleware. `@coven-js/console`: `coven key:generate`, the app's key.
- `@coven-js/auth`: password resets — `PasswordBroker`, the `Password` facade, tokens kept as their SHA-256.
- `@coven-js/http`'s `JsonResource`: Laravel's API resources, typed, unwrapped; `collection()`, `status()`; a
  handler gives one back.
- `@coven-js/collections`: `Collection`, moved from `@coven-js/database`, which still exports it.
- `@coven-js/http`'s `FormRequest`: `FormRequest.rules({ … })` to extend, `validated()` typed by the rules
  everywhere; `authorise()`, `messages()`, `attributes()`, `prepareForValidation()`, `passedValidation()`,
  `failedAuthorisation()`; `request.merge()`; `Request` made from another request. `@coven-js/routing`: a
  controller's `static requests` names the form request each method takes, made, authorised and validated
  before it runs, and given to it, the method checked against it.
- `@coven-js/http`'s resources: `whenLoaded()`, typed by a model's relations through `@coven-js/coven`;
  `whenCounted()`, `when()`, `whenNotNull()`, `mergeWhen()`, `additional()`, `MissingValue`;
  `ResourceCollection` and `AnonymousResourceCollection`, over `Collection`.
- `@coven-js/testing`'s client keeps cookies as a browser does, sending XSRF-TOKEN back as X-XSRF-TOKEN;
  `withCookie()`, `withCookies()`, `withoutCookies()`, `cookies()`; `TestResponse`'s `cookie()`,
  `assertCookie()`, `assertCookieExpired()`, `assertCookieMissing()`.
- `@coven-js/auth`: authorisation, as Laravel's Gate and policies, typed — `Policy.for(Model)`, abilities its
  methods, `this.allow()` and `this.deny("…")`; CovenAuth's `policies`; `Gate.policies()`, `authorise()`,
  `allows()`, `denies()`, `inspect()`, `forUser()`, each checked against the model's policy;
  `AuthorisationGate`, `AuthorisationResponse`, `AuthorisationError` (403).

### Changed

- The framework is renamed from Hex to **Coven**: `@coven-js/*` packages, the `coven` command, `coven_sessions` and `coven_jobs` tables, `coven:` WebSocket events (H49).
- Every package is MIT-licensed and public (was UNLICENSED, restricted), with a LICENSE file (H47).
- A release is cut by `npm run release -- <version>` and published by CI on the tag, as Mana's is; `scripts/publish.mjs` checks the tarballs and publishes by hand (H47).
- New projects start from coven-project's starter, laid over by `coven new` (`@coven-js/installer`) with a kit and options of the user's choice; the framework itself is unchanged (H48).
- Class files hold only their class: their constants, helpers and types are in each package's `src/internal/`. A package's `exports` names the internal modules others import
  (`@coven-js/database/internal/migrations` and a few more) instead of `./internal/*`, so the rest are private.
- `@coven-js/http`'s `JsonResource.collection()` gives an `AnonymousResourceCollection`, not an array; it still
  answers as one.
- `@coven-js/container`'s `Factory` type is `BindingFactory`, so `@coven-js/coven` can export the models' `Factory`.
- `@coven-js/coven`, the package an app installs, with the rest but testing.

[Unreleased]: https://github.com/wabisque/coven-framework/compare/v0.9.0...HEAD
[0.9.0]: https://github.com/wabisque/coven-framework/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/wabisque/coven-framework/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/wabisque/coven-framework/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/wabisque/coven-framework/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/wabisque/coven-framework/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/wabisque/coven-framework/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/wabisque/coven-framework/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/wabisque/coven-framework/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/wabisque/coven-framework/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/wabisque/coven-framework/tree/v0.1.0

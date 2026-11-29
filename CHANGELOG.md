# Changelog

Every package in this repository is released at the same version, so they share one changelog.
Changes go under **Unreleased** as they're made; a release moves them under its own version and date.

## [Unreleased]

### Added

- `@hex-js/container`: the service container. `bind()`, `singleton()`, `scoped()` and `instance()` by a
  class or a key from `bindingKey()`, and `make()`, typed by its key without a cast; `scope()`, a container
  over another, keeping its own scoped values; `ContainerError` for what it can't make, a cycle named.
- `@hex-js/foundation`: `Application`, a container filled by service providers (`ServiceProvider`'s
  `register()` and `boot()`), registered then booted in order, once; `terminating()` and `terminate()`.
- `@hex-js/http`: `Request`, `Response`, `HttpError`, `HttpKernel` and `serve()`, answering each request
  over `node:http` in a container scope of its own.
- `@hex-js/config`: `.env` files loaded by Node as the app boots, then every file in `config/`, read with
  `config("database.default")` or `Config`, typed by the `HexConfig` an app declares; `env()` with typed
  fallbacks; `app.environment()`. The default error handler's `debug` is `app.debug`.
- `@hex-js/http`'s `ErrorHandler`: every error reported and rendered as JSON, with Laravel's `reportable()`,
  `renderable()` and `dontReport()`, errors' own `report()` and `render()`, and details on 500s only with
  `debug`; `abort()`. It replaces `serve()`'s `report`.
- `@hex-js/validation`: Laravel's rules and messages, `validate()`, `Validator` and `request.validate()`, the
  validated data typed from the rule strings; rule objects of an app's own; `ValidationError` (422,
  `{ message, errors }`), which the error handler renders.
- `@hex-js/routing`: `Router`, the `Route` facade, groups, names and `url()`, controllers made per request, and
  `RoutingServiceProvider`, which makes the router the app's HTTP handler (`HTTP_HANDLER`, `serve(app)`).
  Middleware, as Laravel's: global, groups and aliases with parameters on the `Router`, per route with
  `middleware()` and `withoutMiddleware()`, classes or functions, `next()` giving a `Response`, and
  terminable middleware run once the response has gone.
- `@hex-js/testing`: HTTP tests as Laravel's — `createTestClient(app)`, `get()`/`postJson()` and the rest, and
  `TestResponse`'s assertions (`assertStatus()`, `assertJsonPath()`, `assertJsonValidationErrors()`…).
- `@hex-js/database`: connections to MySQL over a `mysql2` pool, from `config/database.ts`, by
  `DatabaseManager`, `DatabaseServiceProvider` and the `DB` facade; `select()`, `selectOne()`, `scalar()`,
  `insert()`, `update()`, `delete()` and `statement()` with `?` bindings; `QueryError`; `listen()`;
  `transaction()`, joined by every query inside through `AsyncLocalStorage`, savepoints inside, a deadlock run
  again. Sessions in UTC; a BIGINT a safe number, a DECIMAL a string.
- `@hex-js/database`'s query builder: `DB.table()`, Laravel's names typed by the `HexTables` the database
  declares — `tableTypes()` writes it — with `Generated<T>` and `Default<T>` for inserts; selects, joins, wheres,
  groups, orders, locks, aggregates, inserts, upserts, updates and deletes; `clone()`, `toSql()`,
  `DB.raw()`, `sole()`'s `RecordsNotFoundError` and `MultipleRecordsFoundError`.
- `@hex-js/console`: `Command` with Laravel's signatures, typed (`Command.signature("…")`), `CommandError`,
  `ConsoleKernel` — what an app's `hex.ts` hands the command line to, as Laravel's artisan — and
  `registerCommands()`; commands found in `app/Console/Commands/`, `list` and `--help`.
- `@hex-js/database`'s schema builder (`Schema`, `Blueprint`, Laravel's columns, modifiers, indexes and foreign
  keys), `Migration`, `Migrator` and `Seeder`, and the commands `migrate`, `migrate:rollback`, `migrate:reset`,
  `migrate:refresh`, `migrate:fresh`, `migrate:status`, `make:migration`, `make:seeder`, `db:seed` and
  `db:types`, the tables' types written after each migrate.
- `@hex-js/database`'s models: `Model.table()`, attributes as properties typed by the table and casts,
  statics and `ModelQuery` giving models, `create()`, `save()`, `update()`, `delete()`, events and observers,
  timestamps, `ModelNotFoundError` (a 404); `Collection`, an Array with Laravel's methods.
- `@hex-js/http`'s error handler answers an error with an `httpStatus` with that status, unreported.
- `@hex-js/database`'s relations: a model's `this.belongsTo()`, `this.hasOne()`, `this.hasMany()`,
  `this.belongsToMany()` in its `relations`, the keys given checked against their tables; `with()` and `load()`, typed only once loaded; `has()`, `whereHas()`, `whereDoesntHave()`,
  `withCount()`; `related()` with `create()`, `associate()`, `attach()`, `detach()`, `sync()`.
- `@hex-js/database`'s factories: `Factory.for(Model)`, typed by the model's `create()`; `count()`, `state()`,
  `sequence()`, `make()`, `create()`. `Connection.beginTestTransaction()` and `rollBackTestTransaction()`.
- `@hex-js/testing`'s `useDatabase(app)`: each test in a transaction rolled back, which the app's queries join.
- `@hex-js/hashing`: `Hash.make()`, `Hash.check()`, `Hash.needsRehash()`, on Node's scrypt.
- `@hex-js/http`'s cookies: `response.cookie()` and `withoutCookie()`, HttpOnly and SameSite=Lax unless said;
  `request.cookies()`; `request.session()` and `hasSession()`, typed by `RequestServices`.
- `@hex-js/session`: sessions kept in a table (`make:session-table`) or in memory, started and saved by the
  `StartSession` middleware, typed by `HexSession`, regenerated and invalidated; `ValidateCsrfToken`, the
  session's token checked on what changes something and sent as the XSRF-TOKEN cookie; `SessionServiceProvider`
  and `config/session.ts`.
- `@hex-js/cache`: Laravel's `Cache` on a table (`make:cache-table`) or in memory, `remember()` typed by its
  callback, `add()` and `increment()` atomic; `cache:clear`; `RateLimiter`, `Limit` and named limiters; the
  `throttle` middleware, aliased by `CacheServiceProvider`, 429 with Retry-After and the X-RateLimit headers.
- `@hex-js/auth`: Laravel's `Auth`, its session guard and model provider from `config/auth.ts`, typed by the
  user model `HexAuth` names; `attempt()`, `login()`, `logout()`, `user()`; a changed password signing other
  sessions out; the `auth`, `guest` (409) and `verified` middleware; `AuthenticationError` (401).
- `@hex-js/http`: each request run as the current request, through what it awaits; `await request.user()`;
  `USER_RESOLVER`. `throttle` counts a signed-in user by their key.
- `@hex-js/mail`: `Mailable`, written as Laravel's MailMessage and laid out as text and HTML; the `Mail` facade,
  `log` and `array` transports, `Mail.fake()` and its assertions.
- `@hex-js/schedule`'s `onOneServer()`: of the servers that run the schedule, one runs a task each minute it's due, by a lock in the shared cache; `schedule:list` has a Notes column.
- `@hex-js/http`: a request's id (`request.id`, `X-Request-Id` on every response, and on an error's record), and a line in the log for each request once it's answered —
  method, path (never the query), status, time, client — at the level its status calls for, `logging.requests` in the configuration.
- `@hex-js/queue`'s `queue:restart`: asks every worker, in any process or machine sharing the cache, to stop after its job, for a supervisor to start again.
- `@hex-js/events`: Laravel's events — `Event.dispatch()`, listeners as functions, classes with a `handle()` or queued listeners (jobs kept with the event's
  data), an app's `listen()` map in an `EventServiceProvider`, `Event.fake()` and its assertions.
- `@hex-js/notifications`: Laravel's notifications — `Notification`, `Notifications.send()`, the `mail` channel (built when sent, queued) and the `database`
  channel (`Notifications.for(user)`: list, unread count, mark read, delete), `extend()` for more, `make:notifications-table`, `Notifications.fake()`.
- `@hex-js/support`: `Str` — `uuid()` (v4), `orderedUuid()` (v7, sorting by when it was made, kept in order within a millisecond), `ulid()`, `isUuid()` and
  `isUlid()`. The database's models take `keyType: "uuid" | "ulid"` (the key made when it's created), the schema `foreignUuid()` and `foreignUlid()`,
  validation a `ulid` rule, routes `whereUlid()`; a notification has an id, an ordered UUID, for each notifiable it goes to.
- `@hex-js/websockets`: RFC 6455 on Node's `net` and `crypto` — the handshake (origin checks), the frame codec, and `WebSocketConnection`.
- `@hex-js/broadcasting`: Laravel's broadcasting, with a WebSocket server of its own — `hex websockets:start`, Hex's small JSON protocol, public and private
  channels, a private one signed by the app (`Broadcast.routes()`, `Broadcast.channel("user.{id}", …)` in `routes/channels.ts`); `Broadcast.event()` and
  events with `broadcastOn()` pushed through the queue to a signed `POST /apps/events`; the `websockets`, `log`, `array` and `null` connections; `Broadcast.fake()`.
- `@hex-js/notifications`'s `broadcast` channel: `toBroadcast()` (or `toDatabase()`, `toArray()`) as the event `notification` on the notifiable's private channel.
- `@hex-js/spreadsheets`: `Csv` (RFC 4180 `stringify`, `table`, `parse`; a byte order mark, delimiters, and a leading quote mark on text a spreadsheet would run as a formula) and `Workbook` /
  `Worksheet` (an .xlsx with its own ZIP: shared strings, numbers, dates, formulas, styles and number formats, column widths, merged cells, frozen headings, filters, printing; `Workbook.table()`).
- `@hex-js/pdf`: `Pdf` and `PdfDocument` — a builder (headings, text, runs, lists, tables with repeating headings, rules, images, boxes, headers and footers, page breaks) and HTML with CSS
  (`Pdf.html()`, `document.html()`: a tolerant parser, the cascade, `@media print` and `@page`, tables, lists, flex rows, pictures, links) laid out on pages; the standard fonts and TrueType
  families registered with `registerFont()`, embedded in part, with fallback for characters a face lacks; JPEG and PNG.
- `@hex-js/mail`: attachments (H44) — `attach(path, { as, mime })` and `attachData(bytes, name, { mime })` on a Mailable and a `MailMessage`; the message carries `attachments` (`{ name, type, content }`, base64, so a queued mail holds them in its payload); the SMTP transport sends a `multipart/mixed` with each file (non-ASCII names as RFC 2231); 10 MiB at most, a name or type that would write a header refused; the `log` transport names them.
- `@hex-js/support`: `Threads.run()` and `ThreadError` (H45) — a module's default function run on a worker thread of its own, with a timeout and a heap limit, the input and the answer copied; at most `Threads.limit()` at once.
- `@hex-js/http`'s `Response.download()`: a file for the browser to save, its type by extension, its name in ASCII and UTF-8 in `Content-Disposition`.
- `@hex-js/health`: `GET /up` and `GET /health` (503 when a check the app can't serve without fails; the detail only for a token's holder), checks for the database, cache, storage,
  queue, a worker and the scheduler (by `Heartbeat`), the WebSocket server and the last backup, `Health.check()` for an app's own; `hex health:check` and `hex doctor`, the audit of how an app is set up to run.
- `@hex-js/backup`: `backup:run` (`mysqldump`, compressed, checked, the newest kept, `latest.json`), `backup:list`, `backup:clean`, `backup:restore`; the password in a private options file, not on a command line.
- `@hex-js/http`: `trustedProxies` — `request.ip()` from `X-Forwarded-For` read from the right, `scheme()`, `secure()`, `host()`, `origin()`; `config/http.ts`'s timeouts and a graceful `close()`.
- `@hex-js/routing`'s `SecureHeaders` (HSTS only over HTTPS) and `Cors`, global middleware configured by `config("security")` and `config("cors")`.
- `@hex-js/testing`'s `TestResponse.bytes()`: a download's own bytes, which `body`, as text, can't be.
- `@hex-js/cache`'s `Heartbeat`; `@hex-js/config`'s `${VAR}` and `${VAR:-default}` in `.env` files.
- `@hex-js/mail`: `MailMessage`, a Mailable written inline.
- `@hex-js/schedule`: Laravel's task scheduler — `routes/console.ts` defining commands, jobs and functions with Laravel's frequencies (`daily()`,
  `weeklyOn()`, `at()`, `weekdays()`, `cron()`) narrowed by times of day, environments and conditions, in a time zone; `hex schedule:run` (a cron
  entry every minute), `schedule:work` and `schedule:list`; each task on its own, `withoutOverlapping()` through the cache, hooks.
- `@hex-js/log`'s `Log.handleUncaught()`: an unhandled rejection or an uncaught exception written as `critical`, then the process ends with 1.
- `@hex-js/queue`: Laravel's queues — `Job` (kept as JSON, made again by a worker), `Job.dispatch()`, the `Queue` facade, `sync`, `array`
  and `database` connections (one worker takes a job, whatever the number), `hex queue:work` with tries, backoff, a timeout and a
  graceful stop, failed jobs (`queue:failed`, `queue:retry`, `queue:forget`, `queue:flush`), `make:queue-table`, `Queue.fake()`.
- `@hex-js/mail`: `Mail.to(user).queue(mail)` — built now, sent by a worker, tried three times — and `Mail.fake()`'s queued mail and
  assertions.
- `@hex-js/log`: Laravel's `Log` — the eight levels of PSR-3, channels from `config/logging.ts` (`stack`, `single`,
  `daily` with old files removed, `stderr`, `array`, `null`), Laravel's text lines with an error's stack and causes,
  `Log.fake()` and its assertions. The default error handler logs the errors it reports to it, with the request's method and path.
- `@hex-js/mail`'s `smtp` transport: Hex's own SMTP client (Node's `net` and `tls`, no dependency) — TLS from the
  first byte or STARTTLS, `AUTH PLAIN` or `LOGIN`, a `multipart/alternative` message with encoded words for what
  isn't ASCII; `SmtpError`, with the server's code and whether it may pass.
- `@hex-js/routing`: the `URL` facade and signed URLs (`signedRoute()`, `temporarySignedRoute()`), the `signed`
  middleware. `@hex-js/console`: `hex key:generate`, the app's key.
- `@hex-js/auth`: password resets — `PasswordBroker`, the `Password` facade, tokens kept as their SHA-256.
- `@hex-js/http`'s `JsonResource`: Laravel's API resources, typed, unwrapped; `collection()`, `status()`; a
  handler gives one back.
- `@hex-js/collections`: `Collection`, moved from `@hex-js/database`, which still exports it.
- `@hex-js/http`'s `FormRequest`: `FormRequest.rules({ … })` to extend, `validated()` typed by the rules
  everywhere; `authorise()`, `messages()`, `attributes()`, `prepareForValidation()`, `passedValidation()`,
  `failedAuthorisation()`; `request.merge()`; `Request` made from another request. `@hex-js/routing`: a
  controller's `static requests` names the form request each method takes, made, authorised and validated
  before it runs, and given to it, the method checked against it.
- `@hex-js/http`'s resources: `whenLoaded()`, typed by a model's relations through `@hex-js/hex`;
  `whenCounted()`, `when()`, `whenNotNull()`, `mergeWhen()`, `additional()`, `MissingValue`;
  `ResourceCollection` and `AnonymousResourceCollection`, over `Collection`.
- `@hex-js/testing`'s client keeps cookies as a browser does, sending XSRF-TOKEN back as X-XSRF-TOKEN;
  `withCookie()`, `withCookies()`, `withoutCookies()`, `cookies()`; `TestResponse`'s `cookie()`,
  `assertCookie()`, `assertCookieExpired()`, `assertCookieMissing()`.
- `@hex-js/auth`: authorisation, as Laravel's Gate and policies, typed — `Policy.for(Model)`, abilities its
  methods, `this.allow()` and `this.deny("…")`; HexAuth's `policies`; `Gate.policies()`, `authorise()`,
  `allows()`, `denies()`, `inspect()`, `forUser()`, each checked against the model's policy;
  `AuthorisationGate`, `AuthorisationResponse`, `AuthorisationError` (403).

### Changed

- Class files hold only their class: their constants, helpers and types are in each package's `src/internal/`. A package's `exports` names the internal modules others import
  (`@hex-js/database/internal/migrations` and a few more) instead of `./internal/*`, so the rest are private.

- `@hex-js/http`'s `JsonResource.collection()` gives an `AnonymousResourceCollection`, not an array; it still
  answers as one.

- `@hex-js/container`'s `Factory` type is `BindingFactory`, so `@hex-js/hex` can export the models' `Factory`.
- `@hex-js/hex`, the package an app installs, with the rest but testing.

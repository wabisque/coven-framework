# When it goes wrong

Start here with the status code, or with the words of the error.

## First: how to see what happened

1. **The response.** In development (`APP_DEBUG=true`) a `500` comes back with the error and where it happened:
   ```json
   { "message": "target is not a function", "error": "TypeError", "trace": ["at layer (…/middleware.js:58:35)", …] }
   ```
   With `APP_DEBUG=false` (production) the client sees only a generic message, deliberately.
2. **The log.** Every error is written, with its stack, to `storage/logs/` (and your terminal), whatever `APP_DEBUG` says. `LOG_LEVEL=debug` in `.env` shows the most.
3. **The request line.** With `LOG_REQUESTS=true`, each request is one line: method, path, status, time, an id. The id is also in the `X-Request-Id` header, so a user can tell you which request failed and you find it in the log.
4. **A test.** Reproduce it as a test (see [Testing](07-testing.md)): a failing test is the best bug report, and shows you the whole response.

## By status code

### 401 `Unauthenticated.`
You're not signed in, or the route doesn't recognise how you are.
- Session: did you log in, and does the client **keep cookies** (`credentials: "include"`)?
- Token: the header is `Authorization: Bearer 7|Yq…` (with the space and the whole token, with its `7|`).
- **A token on a route in `Route.middleware("auth")`** is a 401 even if the token is good: that group uses the session. Use `auth:api` or `auth:web,api` ([Signing in](06-authentication.md#the-token-way)).
- The session ended: they last 2 hours unused (`SESSION_LIFETIME`, in minutes).

### 403
- `Your email address is not verified.` → the route has `verified` and the user hasn't confirmed.
- `This action is unauthorised.` or your own words → an `AuthorisationError`: a policy said no.
- A token without the ability the route's `abilities:`/`ability:` middleware wants.

### 404
Either **no such route** (check the path, the method, the `/api` prefix: `routes/api.ts` is served under `/api`) or **no such row**: `findOrFail()` found nothing, and `ErrorServiceProvider` words it (`That student isn't there.`). The JSON tells you which.

### 405
The path exists, but not for that method. The `Allow` header lists the ones that do.

### 409 `You're already signed in.`
A `guest` route (login, register) was called by someone signed in. Log out first.

### 419 `CSRF token mismatch.`
The one everybody meets. See [why](06-authentication.md#why-you-get-a-419). The checklist:
1. Did you call `GET /api/csrf-cookie` first?
2. Does the client send `credentials: "include"` (axios: `withCredentials: true`)?
3. Does the request carry **`X-XSRF-TOKEN`** with the cookie's current value?
4. Is the page on the **same domain** as the API? If not, use a token.
5. In Postman: use a token instead.

If you're calling from a script or an app, you want a token: there is no CSRF check for them.

### 422
A rule failed. The body says which:
```json
{ "message": "The first name field is required.", "errors": { "first_name": ["The first name field is required."] } }
```
The key in `errors` is the field's name. If it says a field is required and you *did* send it, check the spelling matches the rule's key exactly (`first_name`, not `firstName`), and that the body is sent as JSON (`Content-Type: application/json`) or as a form.

### 429 `Too Many Attempts.`
The `throttle` middleware. Wait the `Retry-After` seconds (it's in the headers). In tests the limit applies too: log in a few times and you'll meet it.

### 500
Open the log. Common causes below.

## By the words of the error

| You see | It means | Do |
|---|---|---|
| `X can't be written as JSON on its own: return it, or an object holding it, from the handler…` | a resource was put inside `Response.json(…)` | return it, or `await resource.toResponse(request)` ([Responses](04-responses-and-resources.md#sending-a-resource-where-you-cant-return-it)) |
| `Auth answers for the request being answered, and there's none here` | `Token.create()` / `Auth` called outside a route (a test body, a script) | go through an HTTP route; in a command, take the user as an argument |
| `Student's relation "classroom" isn't loaded: load it with Student.with("classroom") or load("classroom").` | read a relation you didn't ask for | do what it says: `Student.with("classroom")`, or `await student.load("classroom")` |
| `QueryError` `ER_NO_SUCH_TABLE` / `Table '…' doesn't exist` | a migration hasn't run | `node coven migrate` (and for tests: `npm test` does it, or `APP_ENV=testing node coven migrate:fresh`) |
| `Unknown column 'x'` | the migration lacks it, or it's not run | add a migration (don't edit one that ran) |
| `QueryError` `ER_DUP_ENTRY` | a `unique` column was repeated | check first with `Rule.unique(...)`, and turn the error into a 422 as the register action does |
| `Cannot delete or update a parent row: a foreign key constraint fails` | deleting a row others point to | `cascadeOnDelete()`/`nullOnDelete()` on that foreign key, or delete the children first |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL isn't running, or `DB_HOST`/`DB_PORT` is wrong | start MySQL; check `.env` |
| `Unknown database 'x_testing'` | the testing database doesn't exist | `CREATE DATABASE x_testing;` |
| `Access denied for user` | `DB_USERNAME`/`DB_PASSWORD` | `.env` |
| cookies or signed links stop working after a deploy or a copy of the project | `APP_KEY` is empty, or differs from the one that made them | `node coven key:generate` once, and keep the same value on every server |
| TypeScript: `Property 'x' does not exist on type …` for a column | `database/tables.d.ts` is stale | `node coven db:types` (running `migrate` does this too) |
| `ERR_MODULE_NOT_FOUND` or a `#app/…` import not found | a wrong path | imports look like `#app/Models/Student`, `#database/…`, `#bootstrap/…`: no `.ts`, and the file's name exactly |
| a `.ts` file won't run (`ERR_UNKNOWN_FILE_EXTENSION`, or a syntax error on a type) | Node is too old to run TypeScript | Node **22.18 or newer**: `node -v` |

## It works for me but not on the server

```sh
node coven doctor
```

checks the app is set up to run in production and says what to do about each thing, one line each (`ok`, `warn`, `FAIL`). On a development machine it will *rightly* fail: the point is to run it **on the server**, first. The usual finds:

- **`APP_DEBUG=true`** on a server: errors show internals to everyone.
- **`.env` readable by every user** (`chmod 600 .env`), and the database user with **no password**, or `root`.
- **`TRUSTED_PROXIES`** not set behind nginx: every client looks like `127.0.0.1`, so the throttle counts everyone together.
- **`SESSION_SECURE_COOKIE=true`** on a site served over plain `http`: the browser drops the cookie, so nobody stays signed in (and every POST is a 419).
- **`SESSION_DOMAIN`/`CORS_ORIGINS`** forgotten when the front end and API are on different subdomains.
- **Queued mail never arrives**: `QUEUE_CONNECTION=database` queues it for `node coven queue:work`, which must be running (as a service). `sync` sends it inside the request.
- **Mail is only printed, never sent**: `MAIL_MAILER=log` is the default (it prints in the server's terminal), so set `smtp` and the `MAIL_*` values ([Mail](09-mail.md)).
- **The schedule never runs**: `schedule:run` must be called every minute (cron), or `schedule:work` kept running.
- **`413 Payload Too Large`** on an upload: the request is over `UPLOAD_MAX_BYTES` (20 MB). Behind nginx a smaller one is refused first: raise `client_max_body_size` too ([Files](11-files.md#the-limits-and-what-a-413-is)).
- **`queue:work` stops with "…is in a jobs folder, but its default export isn't a job"**: a plain listener is in `app/Listeners`. Plain listeners are in `app/Handlers` (`make:listener` does that); only queued ones are in `app/Listeners` ([Events](12-events-and-notifications.md#2-a-listener)).
- **"There's no policy for X"** from `Gate`: the model's policy isn't registered in both places, or an administrator's `Gate.before()` can't hide it, on purpose ([Who may do what](13-authorisation.md#let-an-administrator-do-anything-gatebefore)).

## All the commands

`node coven list` prints them. The ones to remember:

| | |
|---|---|
| `make:controller`, `make:model`, `make:request`, `make:resource`, `make:migration`, `make:seeder`, `make:command` | start a file |
| `make:policy`, `make:middleware`, `make:rule`, `make:job`, `make:event`, `make:listener`, `make:mail`, `make:notification`, `make:provider` | start a file; each says what is left to do (none registers itself) |
| `migrate`, `migrate:status`, `migrate:rollback`, `migrate:fresh` | the database |
| `db:seed`, `db:types` | seed it; refresh `tables.d.ts` |
| `queue:work`, `queue:failed`, `queue:retry` | background jobs |
| `schedule:list`, `schedule:run` | scheduled tasks |
| `cache:clear`, `health:check`, `key:generate`, `doctor` | housekeeping |

Not there yet: a command that lists your routes (read `routes/api.ts`), and generators for factories and tests (copy an existing file).

## If you're stuck

Write the smallest test that shows it (a request and the response you expected). If it's a mistake in this guide, or something you'd have wanted explained, say so: the guide is meant to answer the question you would otherwise have to ask.

**Next: [Mail](09-mail.md).**

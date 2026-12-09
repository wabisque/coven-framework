# @coven-js/http

Coven's HTTP requests, responses, and `node:http` server. Apps install [`@coven-js/coven`](../coven/README.md),
which includes this package.

`serve()` answers with the handler it's given, or with the one bound to `HTTP_HANDLER` — the router, once
`RoutingServiceProvider` is registered (see `@coven-js/routing`). Given a handler:

```ts
import { Application, Response, serve } from "@coven-js/coven";

const app = new Application();
const server = await serve(app, {
  port: 3000,
  handler: request => Response.json({ path: request.path })
});

await server.close();
```

Each request gets its own container scope and is available from it as `Request`. JSON and form-urlencoded
bodies are read before the handler; `input()` is `unknown`, with `string()`, `integer()` and `boolean()`
getters for unvalidated values, and dot paths (`input("lines.0.amount")`). A JSON array body is its items by
index. Repeated query and form keys become arrays. Input is frozen, so a handler can't change it.

Cookies: `request.cookie(name)` and `request.cookies()` read them, decoded; `response.cookie(name, value,
{ minutes, path, domain, secure, httpOnly, sameSite })` sets one — HttpOnly and SameSite=Lax unless said — and
`withoutCookie(name)` removes one. `request.session()` is the request's session once `@coven-js/session`'s
`StartSession` has started it.

Each request is answered as the current request, through whatever it awaits, so `@coven-js/auth`'s `Auth` finds
it; `await request.user()` is its signed-in user, or null.

Request bodies default to a 1 MB limit (`maxBodyBytes`): a larger one, by its Content-Length or as it
arrives, is 413 and closes the connection. JSON that doesn't parse, isn't an object or array, or is nested
more than 256 deep is 400; any other non-empty body type 415 — except a form with files (`multipart/form-data`), which is read as it
arrives: `request.file("photo")`, `request.files("photos")` and `request.hasFile("photo")` give `UploadedFile`s (judged by their own bytes:
`file.type`, `file.extension()`, a picture's `width` and `height`; the client's say is `clientType` and `name`, trusted for nothing), a
file up to `uploads.memoryBytes` held in memory and a larger one in a private temporary file, removed when the request has been answered.
`config/http.ts`'s `uploads` (`maxBytes` 20 MB for the request, `memoryBytes`, `maxFiles`, `tempPath`) sets the limits (413 beyond them).
Keeping a file is [`@coven-js/storage`](../storage/README.md)'s; the file rules are
[`@coven-js/validation`](../validation/README.md)'s; the whole account is in the
[reference](../coven/README.md#files-uploads-and-storage).

Handlers may return a `Response`, bytes, JSON data, a string, `null` or `undefined` (204). An error is the
app's `ErrorHandler`'s to report and render, always as JSON: `throw new HttpError(404)` or
`abort(404)` answers with its status and message, a `ValidationError` (from `@coven-js/validation`, which `request.validate()` throws) with 422 and `{ message, errors }`,
and any other error with a 500 that says nothing of it (unless the handler's `debug` is on; the default handler's is the configuration's `app.debug`), reported. `serve()` awaits
application boot, returns the bound port and an idempotent `close()`, and registers shutdown with
`app.terminate()`.

A handler may give back a `JsonResource`, Laravel's API resource: its `toArray()`, awaited, is the JSON.
`whenLoaded()`, `whenCounted()`, `when()`, `whenNotNull()` and `mergeWhen()` leave keys out (`MissingValue`);
`collection()` gives an `AnonymousResourceCollection`, and `ResourceCollection` is one of an app's own, each
over `@coven-js/collections`' `Collection`, answered as an array unless `additional()` wraps it in `data`. A collection of
a page of results (`paginate()`, from `@coven-js/database`) is answered as `{ data, links, meta }`: this package tells
the database the request's `?page=`, path and query string, so a page's links keep a filter.

`FormRequest` is Laravel's form request: `class LoginRequest extends FormRequest.rules({ … })`, with
`authorise()`, `messages()`, `attributes()`, `prepareForValidation()` and `validated()`, typed from its rules.
`@coven-js/routing` makes and validates the one a controller's `requests` names for a method. A `Request` can be made from another, sharing its input, route parameters, session
and scope; `merge()` adds to its input.

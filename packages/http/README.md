# @hex-js/http

Hex's HTTP requests, responses, and `node:http` server. Apps install [`@hex-js/hex`](../hex/README.md),
which includes this package.

`serve()` answers with the handler it's given, or with the one bound to `HTTP_HANDLER` — the router, once
`RoutingServiceProvider` is registered (see `@hex-js/routing`). Given a handler:

```ts
import { Application, Response, serve } from "@hex-js/hex";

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

Request bodies default to a 1 MB limit (`maxBodyBytes`): a larger one, by its Content-Length or as it
arrives, is 413 and closes the connection. JSON that doesn't parse, isn't an object or array, or is nested
more than 256 deep is 400; any other non-empty body type 415.

Handlers may return a `Response`, bytes, JSON data, a string, `null` or `undefined` (204). Throwing an
`HttpException` (`new HttpException(404)`) answers with its status and message; any other error is a 500
that says nothing of it, and is reported (to the console, unless `report` says otherwise). `serve()` awaits
application boot, returns the bound port and an idempotent `close()`, and registers shutdown with
`app.terminate()`.

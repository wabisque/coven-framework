# @hex-js/http

Hex's HTTP requests, responses, and `node:http` server. Apps install [`@hex-js/hex`](../hex/README.md),
which includes this package.

Until routing is built, `serve()` takes a handler directly:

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
getters for unvalidated values. Repeated query and form keys become arrays. Request bodies default to a 1 MB
limit; invalid JSON returns 400, oversized bodies 413, and unsupported non-empty body types 415.

Handlers may return a `Response`, JSON data, a string, `null` or `undefined`. `serve()` awaits application
boot, returns the bound port and an idempotent `close()`, and registers shutdown with `app.terminate()`.

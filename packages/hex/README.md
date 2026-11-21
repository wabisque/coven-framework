# @hex-js/hex

Hex is a framework for web server applications, written in TypeScript on Node, in the spirit of Laravel.
This package is all of Hex an app needs. It's being built: today it has the service container and the
application, HTTP requests and responses, and a server; routes, middleware, validation and the database
come next.

```sh
npm install @hex-js/hex
```

Hex runs on Node 22 or later.

## The application and its container

An application is a service container: a binding is keyed by a class, or by a key for what has no class of
its own, and `make()` gives what's bound to it, typed.

```ts
import { Application, bindingKey, ServiceProvider } from "@hex-js/hex";

import { Mailer, SmtpTransport } from "./mail.ts";

export interface MailConfig {
  host: string;
  from: string;
}

export const MAIL_CONFIG = bindingKey<MailConfig>("config.mail");

class MailProvider extends ServiceProvider {
  register() {
    this.app.instance(MAIL_CONFIG, { host: "smtp.ledger.test", from: "books@ledger.test" });
    this.app.singleton(SmtpTransport, app => new SmtpTransport(app.make(MAIL_CONFIG).host));
    this.app.singleton(Mailer, app => new Mailer(app.make(SmtpTransport), app.make(MAIL_CONFIG).from));
  }

  async boot() {
    await this.app.make(SmtpTransport).verify();
  }
}

const app = new Application({ providers: [MailProvider] });

await app.boot();
app.make(Mailer); // a Mailer
```

- `bind(key, factory)` makes a new value each time it's asked for; `singleton(key, factory)` makes it once;
  `instance(key, value)` binds a value as it is. A factory is given the container, to make what it needs.
- `scoped(key, factory)` makes it once per scope: `app.scope()` is a container over the app that keeps its
  own scoped values and can bind its own, such as the request it's for. A singleton is made by the app, so
  it can't hold on to a scope's values.
- Binding a key again replaces it, which is how a test swaps one: `app.instance(Mailer, fakeMailer)`.
- What can't be made — nothing bound, a binding that needs itself — throws a `ContainerError` that says so.

A service provider's `register()` only binds, since other providers may not have registered yet; its
`boot()` runs once all have, in the order they were registered, and the app waits for it. `app.terminating()`
asks for something to run when the app stops, and `app.terminate()` runs it all.

## HTTP requests and responses

Until routing is added, `serve()` takes the request handler directly. It boots the application before
listening, gives each request its own container scope, and closes with the application:

```ts
import { Application, Response, serve } from "@hex-js/hex";

const app = new Application();
const server = await serve(app, {
  port: 3000,
  handler: request => Response.json({ path: request.path })
});

await server.close();
```

`Request` reads JSON and form-urlencoded bodies before the handler runs. `input()` is `unknown` until
validated, by dot paths (`input("lines.0.amount")`); `string()`, `integer()` and `boolean()` provide typed
access, `only()` gives input nested as it was, and repeated query or form keys are arrays. Bodies are limited
to 1 MB by default (`maxBodyBytes`); JSON that doesn't parse, or isn't an object or array, returns 400,
oversized bodies 413, and unsupported non-empty body types 415. A handler can return a `Response`, bytes,
JSON data, a string (`text/html`), or `null`/`undefined` (204), or throw an `HttpException`
(`throw new HttpException(404)`); any other error is a 500 that's reported, and says nothing to the client.
`HEAD` sends the response headers without a body.

`serve()` returns the actual `port` and an idempotent `close()` function. The server closes when
`app.terminate()` runs. Pass `host` to choose an interface; otherwise Node's default listen behavior is used.

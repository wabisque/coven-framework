# @hex-js/hex

Hex is a framework for web server applications, written in TypeScript on Node, in the spirit of Laravel.
This package is all of Hex an app needs. It's being built: today it has the service container and the
application; requests, routes, middleware, validation and the database come next.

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

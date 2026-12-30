# @coven-js/coven

Coven is a framework for web APIs, written in TypeScript on Node, in the spirit of Laravel. This package is
all of Coven an app needs: the service container and application, configuration, HTTP requests and
responses, routing and middleware, validation, the database (a typed query builder, migrations, models,
relations, factories), password hashing, sessions and CSRF protection, personal access tokens, the cache and
rate limiting, authentication and authorisation, mail, queues, the scheduler, events, notifications,
broadcasting, files (PDF, Excel, CSV), backups, health checks and the `coven` command line. HTTP tests are in
`@coven-js/testing`.

**New to Coven? Read [the guide](../../docs/guide/README.md) first.** It's organised by what you want to do.
What follows is the reference: every feature, in the detail the guide leaves out.

```sh
npm install @coven-js/coven
```

Coven runs on Node 22 or later.

## The application and its container

An application is a service container: a binding is keyed by a class, or by a key for what has no class of
its own, and `make()` gives what's bound to it, typed.

```ts
import { Application, bindingKey, ServiceProvider } from "@coven-js/coven";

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

## Environment and configuration

As the app boots, it loads `.env` from its base path, then imports every file in `config/`, as Laravel does:
`config/database.ts` is `database`, its default export an object, reading the environment with `env()`.

```ts
// config/database.ts
import { env } from "@coven-js/coven";

export default {
  default: env("DB_CONNECTION", "mysql"),
  connections: {
    mysql: {
      driver: "mysql",
      host: env("DB_HOST", "127.0.0.1"),
      port: env("DB_PORT", 3306),
      database: env("DB_DATABASE", "ledger"),
      username: env("DB_USERNAME", "root"),
      password: env("DB_PASSWORD", ""),
    },
  },
};
```

```ts
// src/config.d.ts: what the config files export, so config() is typed.
declare module "@coven-js/coven" {
  interface CovenConfig {
    app: typeof import("../config/app.ts").default;
    database: typeof import("../config/database.ts").default;
  }
}
```

```ts
config("database.connections.mysql.port"); // 3306, a number
config("database.missing");               // a type error
app.make(Config).get("app.debug");        // the same, from the container
app.environment("local", "testing");      // whether app.env (else APP_ENV) is one of them
```

- `.env.{APP_ENV}` is loaded first when APP_ENV is set, then `.env`; neither overrides the environment's own
  values, so the real environment wins. Node reads them (`process.loadEnvFile()`).
- `env(key)` is the text, or undefined; with a fallback, its type: a boolean reads `true`/`(true)`/`1` and
  `false`/`(false)`/`0`, a number reads a number, and anything else is the fallback. `null` is nothing,
  `empty` an empty string.
- **Declare the variables** (optional) in `config/env.ts`, which isn't configuration but the environment's schema:

  ```ts
  import { defineEnv } from "@coven-js/coven";

  export default defineEnv({
    APP_URL: "string",                                       // must be there
    DB_PORT: { type: "number", default: 3306 },              // a number; 3306 for nothing
    MAIL_HOST: "string?",                                    // may be missing
    APP_ENV: { type: "string", values: ["local", "production"] },
  });
  ```

  ```ts
  // src/config.d.ts, beside CovenConfig
  declare module "@coven-js/coven" {
    interface CovenEnv {
      variables: typeof import("../config/env.ts").default;
    }
  }
  ```

  The app won't boot unless the environment matches (every missing or wrong variable is in one error), `env("DB_PORT")`
  is a number, `env("MAIL_HOST")` is `string | undefined`, `env("APP_ENV")` is `"local" | "production"`, and
  a name that isn't declared is a type error. Without `config/env.ts`, `env()` is as above.
- Configuration is there from the providers' `boot()`, and in the factories they bind; their `register()`
  runs before it's loaded. `config()` reads the app that booted last.
- `config/` is in the base path unless `configPath` says otherwise (`build/config` for a built app); `.ts`
  files need Node's type stripping (Node 22.18 and later). `new Application({ config: { … } })` gives the
  configuration as it is, loading nothing, for a test or a script.

## HTTP requests and responses

Until routing is added, `serve()` takes the request handler directly. It boots the application before
listening, gives each request its own container scope, and closes with the application:

```ts
import { Application, Response, serve } from "@coven-js/coven";

const app = new Application();
const server = await serve(app, {
  port: 3000,
  handler: request => Response.json({ path: request.path })
});

await server.close();
```

`Request` reads JSON, form-urlencoded and file-carrying (`multipart/form-data`, see [Files](#files-uploads-and-storage)) bodies before the handler runs. `input()` is `unknown` until
validated, by dot paths (`input("lines.0.amount")`); `string()`, `integer()` and `boolean()` provide typed
access, `only()` gives input nested as it was, and repeated query or form keys are arrays. Bodies are limited
to 1 MB by default (`maxBodyBytes`); JSON that doesn't parse, or isn't an object or array, returns 400,
oversized bodies 413, and unsupported non-empty body types 415. A handler can return a `Response`, bytes,
JSON data, a string (`text/html`), or `null`/`undefined` (204), or throw an `HttpError`
(`throw new HttpError(404)`); any other error is a 500 that's reported, and says nothing to the client —
see [Errors](#errors).
`HEAD` sends the response headers without a body.

`serve()` returns the actual `port` and an idempotent `close()` function. The server closes when
`app.terminate()` runs. Pass `host` to choose an interface; otherwise Node's default listen behaviour is used.

### Responses

`response()` is Laravel's helper, and `Response` is its facade — the same ways to make a response either way:

```ts
return response().json({ ok: true }, 201, { "x-trace": id });           // or Response.json(…)
return response().download(bytes, "report.pdf");                         // an attachment, typed by its extension
return await response().file("/srv/files/photo.png");                    // from disk, shown inline; { name, inline: false } to save it
return response().redirect("/login");                                    // 302; a status second
return response().noContent();                                           // 204
return response("Created", 201, { "x-id": "4" });                        // a body, a status, headers
```

The other helpers are as Laravel's: `app()` is the application (`app(Mailer)` makes one), `request()` the request being answered
(`request("page", 1)` its input) and `auth()` the default guard (`await auth().user()`, `auth("admin")`) — the last two only
inside a request, wherever it's awaited; `config()`, `env()`, `url()` and `route()` are above and below.

`response()` with no arguments is the factory (`ResponseFactory`); with a body it's a `Response`. A file is read whole, so for
what fits in memory.

### API resources

A resource of `null` or `undefined` is `null` — `new UserResource(await User.find(9))` answers `null` for no one, and one
inside another's `toArray()` is `null` in its place; `toArray()` isn't asked, so it needn't check.

A resource says what a model is as the API answers with it, as Laravel's API resources do — unwrapped, with no
`data` around it:

```ts
export default class UserResource extends JsonResource<User> {
  override toArray() {
    const user = this.resource;

    return {
      id: user.id,
      name: user.name,
      email: this.when(user.verified, user.email),            // left out unless it's confirmed
      organisations: MembershipResource.collection(this.whenLoaded("organisations")),
      invoices_count: this.whenCounted("invoices"),
      ...this.mergeWhen(user.is_admin, { permissions: user.permissions }),
    };
  }
}

return new UserResource(await user.load("organisations"));   // 200
return new UserResource(user).status(201);
return UserResource.collection(users);                        // an array of them
return UserResource.collection(users).additional({ meta: { total: 40 } }); // { data: [...], meta: {...} }
```

- **Relations:** `whenLoaded("organisations")` is the relation once it's loaded, and leaves the key out
  otherwise, so a resource never queries; its name is checked against the model's relations and its value typed
  as the loaded relation, a pivot's columns too. `whenLoaded("organisations", organisations => …)` gives what
  the function makes of it. The controller loads what its resource shows (`user.load()`, `User.with()`).
- **Left out:** `when(condition, value, fallback?)`, `whenNotNull(value)`, `whenCounted(relation)` (after
  `withCount()`) and `mergeWhen(condition, { … })` (spread into the object); what they leave out is a
  `MissingValue`, dropped from the objects and arrays a resource gives.
- **Collections:** `UserResource.collection(users)` is an `AnonymousResourceCollection<UserResource>`, its
  `collection` a `Collection` of the resources. A collection of an app's own says which resource it collects:

```ts
export default class InvoiceCollection extends ResourceCollection<InvoiceResource> {
  protected readonly collects = InvoiceResource;

  override toArray() {
    return this.collection;   // a Collection<InvoiceResource>: filter(), sortBy(), sum() and the rest
  }
}

return new InvoiceCollection(invoices).additional({ total: invoices.sum("total") });
```

- A collection answers as a bare array, as a single resource answers as itself; `additional({ … })`, on either,
  wraps it in `data` with those keys beside it, as Laravel does.
- Resources within what `toArray()` gives are worked out too, so a collection of another resource can sit in
  one. `toArray()` may be async.
- A handler may return an object or array holding resources — `{ user: new UserResource(user), roles: RoleResource.collection(roles) }` — and each is worked out. `Response.json()` can't (it has no request), so given a resource it throws; return it instead.
- **A page of results** (see [Pagination](#pagination)) is a collection answered as Laravel's is: `UserResource.collection(await User.query().paginate(20))` is `{ data: [...], links: {...}, meta: {...} }`. A
  collection class of your own keeps its `toArray()`'s keys, with `links` and `meta` beside them, and `additional()` keys beside those.

## Validation

`request.validate()` takes Laravel's rules and gives back the validated data, typed by TypeScript from the
rule strings themselves, or answers 422 with each failing field's messages, in Laravel's shape.

```ts
Route.post("/invoices", async request => {
  const invoice = await request.validate({
    contact: "required|integer",
    status: "required|in:draft,sent",
    due: "nullable|date|after_or_equal:today",
    lines: "required|array|min:1",
    "lines.*.description": "required|string|max:255",
    "lines.*.amount": "required|decimal:0,2|min:0",
  });

  invoice.status;             // "draft" | "sent"
  invoice.due;                // string | null | undefined
  invoice.lines[0]?.amount;   // number | undefined

  return invoice;
});
```

- **Types:** a field is there for sure with `required` (or `accepted`, `declined`, `present`); `nullable` adds
  `null`. `integer`, `numeric` and `decimal` make a number, `boolean`, `accepted` and `declined` a boolean,
  `array` an array, `in:a,b` the values listed, and `string`, `email`, `url`, `uuid`, `date` and the other text
  rules a string; a field with none of these is `unknown`. Dot keys nest, and `*` stands for each item of an
  array.
- **The data:** only the fields with rules, nested as their keys say. Unlike Laravel's, a number rule's value
  is a number and a boolean rule's a boolean, as their types say, even from a form or query string.
- **The rules:** `accepted`, `after`, `after_or_equal`, `alpha`, `alpha_dash`, `alpha_num`, `array`, `bail`,
  `before`, `before_or_equal`, `between`, `boolean`, `confirmed`, `date`, `date_format`, `decimal`, `declined`,
  `different`, `digits`, `digits_between`, `distinct`, `email`, `ends_with`, `filled`, `gt`, `gte`, `in`,
  `integer`, `ip`, `json`, `lowercase`, `lt`, `lte`, `max`, `min`, `not_in`, `not_regex`, `nullable`,
  `numeric`, `present`, `prohibited`, `regex`, `required`, `required_if`, `required_unless`, `required_with`,
  `required_with_all`, `required_without`, `required_without_all`, `same`, `size`, `sometimes`,
  `starts_with`, `string`, `uppercase`, `url`, `uuid`; for files, `file`, `image`, `mimes`, `mimetypes`,
  `extensions` and `dimensions` (see [Files](#files-uploads-and-storage)). Dates are ISO 8601; `exists` and
  `unique` come with the database.
- **Running:** each field's rules in order; rules other than `required` and its kin skip a missing or blank
  field, and a null one that's `nullable`; `bail` stops a field at its first failure; `sometimes` validates a
  field only when it's there.
- **Messages:** Laravel's; `request.validate(rules, { messages, attributes })` gives your own, by
  `field.rule` (`lines.*.amount.numeric` too) or by rule, and names fields (`{ email: "email address" }`).
- **Your own rules:** in an array, beside rule strings — `["required", new UniqueCode()]` — an object with
  `validate(attribute, value, fail, data)`, which may be async; `implicit: true` runs it on a missing field.
  A regex with `|` in it needs the array form too.
- **`Rule.unique()` and `Rule.exists()`:** the rules that look in the database, given a table's name or a model's
  class, and a column unless the field's own name is the column's. They go in an array, beside the strings, and
  don't change the type: `email: ["required", "email", Rule.unique(User)]`, `teacher_id: ["required",
  Rule.exists(Teacher, "id").where("active", true)]`. `unique` takes `.ignore(user)` (or `.ignore(7, "id")`) for
  an update, so the row's own value isn't taken; both take `.where(column, value)` (`null` for a null column)
  and `.connection(name)`.
- **A typo in a rule is a type error:** `"requird|email"` (or `["required", "mx:5"]`) is refused where it's
  written — `Type '"requird|email"' is not assignable to type '… & { "There's no validation rule named
  \"requird\"": never }'` — by `validate()`, `request.validate()` and `FormRequest.rules()`. A rule string that
  isn't a literal (read from a variable) isn't checked. It's `npm run typecheck` that shows it; Node doesn't
  read types, so a misspelt rule still fails at the first request when nothing has checked the types.
- Validation is async, as a rule may look something up: `await request.validate(…)`. Outside a request,
  `await validate(data, rules)`, or `new Validator(data, rules)` with `passes()`, `errors()` and `validate()`.

### Form requests

A form request is Laravel's: a class saying who may make a request and what it must send, checked before the
controller's method runs. Its rules are the class it extends, so `validated()` is typed from them, in the class
and out; the controller names the form request each method takes, and the method takes it in the request's
place.

```ts
import { FormRequest } from "@coven-js/coven";

export default class StoreInvoiceRequest extends FormRequest.rules({
  contact: "required|integer",
  status: "required|in:draft,sent",
  "lines.*.amount": "required|decimal:0,2|min:0",
}) {
  override async authorise() {
    return (await this.user())?.current_organisation_id == Number(this.route("organisation"));
  }

  override messages() {
    return { "lines.*.amount.min": "An amount can't be less than nothing." };
  }

  protected override prepareForValidation() {
    this.merge({ status: this.string("status").toLowerCase() });
  }

  isDraft() {
    return this.validated("status") == "draft";   // typed here too: "draft" | "sent"
  }
}

class InvoiceController {
  static readonly requests = { store: StoreInvoiceRequest };

  async store(request: StoreInvoiceRequest, { organisation }: RouteParams<"/organisations/{organisation}/invoices">) {
    const { contact, status } = request.validated();   // status: "draft" | "sent"
    …
  }
}

Route.post("/organisations/{organisation}/invoices", [InvoiceController, "store"]);
```

- **`safe()`**, as Laravel's: `request.safe().only("name", "email")`, `.except("password")`, `.merge({ role: "teacher" })`,
  `.all()`, `.get("name")`, `.has("name")` — of what validated and no more, each typed by the rules.
- **In order:** `prepareForValidation()`, then `authorise()` — false is a 403, "This action is unauthorised.",
  or what `failedAuthorisation()` throws — then the rules, a 422 as `request.validate()`'s, with `messages()`
  and `attributes()`; then `passedValidation()`, then the method.
- **The method's checked:** it must take the form request its controller names for it, and a method taking one
  its controller doesn't name can't be a route's. A method that takes a plain `Request` can be given any.
  Laravel reads the method's parameter; TypeScript's types are gone when Node runs, so the controller says it.
  A method that takes a form request its controller leaves out is an error where the route names it
  (`"store: takes a form request its controller's static \`requests\` doesn't name for it"`), not a silent
  pass. There are no decorators: Node runs TypeScript by stripping types, and a decorator isn't one it strips.
- **Controllers aren't in the container:** a controller is made for each request — from the request's scope if
  you've bound it (`app.bind(InvoiceController, …)`, which is how it gets what it needs), otherwise
  `new InvoiceController()`. Constructors aren't injected (the types that would say what to inject are erased);
  ask for what you need with `app(Key)` in the method.
- **Its input is typed by its rules:** `this.input("emial")`, `this.string(…)`, `integer()`, `boolean()`, `has()` and
  `only()` take the fields the rules name (`lines.0.account` for `lines.*.account`), so a misspelt field is a type error;
  a plain `Request` takes any. A route's params are typed too: a handler or controller method is given
  `{ invoice: string }` read from `"/invoices/{invoice}"`, and a method that asks for others isn't a route's.
- **Rules that depend on the request** go in as rule objects, in an array beside the strings
  (`email: ["required", "email", Rule.unique(User)]`), which don't change the type.
- A form request is the request: `input()`, `route()`, `session()`, `await user()` and the rest are the
  request's. `merge()` changes only its input.

## Views

`ViewServiceProvider` gives an app Mana as its template engine, on the server: a view is a Mana component in
`resources/views`, and its data is its props.

```html
<!-- resources/views/invoices/show.mana -->
<template>
  <h1>Invoice {{ number }}</h1>
  <ul><li m-for="line in lines" :key="line">{{ line }}</li></ul>
</template>

<script setup lang="ts">
defineProps<{ number: string; lines: string[] }>();
</script>
```

```ts
return view("invoices.show", { number: invoice.number, lines });   // a response of the HTML (a status third)
await View.render("invoices.show", { … });                          // the HTML as text
View.exists("invoices.show");                                       // `invoices/show` is the same view
```

- A view is a `.mana` file, or a `.ts` file that default-exports a component; it's found by its name under
  `config("view.path")` (`resources/views`). Names are letters, digits, `_` and `-`, joined by `.` or `/`: nothing
  that goes up a folder. Everything is escaped; `m-if`, `m-for`, components, slots and `<style scoped>`'s marks
  work as they do in a browser — it's the same renderer, written out instead of shown.
- **Nothing is mounted:** no `onMounted()` or `onUnmounted()`, no listeners (`@click` is left off), and
  `<Teleport>` renders where it's written. `m-model` writes `value`, `checked` and `selected` as attributes.
- **A view's components** are imported in its `<script setup>` as in a browser; `@mana-js/mana` is Coven's own copy,
  so a project needn't install Mana. Loading `.mana` files needs Node 22.18 or later.
- **Views aren't Mana's front end:** they run once, on the server, for pages and mails. A page that's alive in the
  browser is a Mana app, with its own build.

### Views as PDFs

```ts
return pdf("invoices.pdf", { invoice }, { filename: `${invoice.number}.pdf` });   // a response of the PDF

const document = await View.pdf("invoices.pdf", { invoice }, { margin: 36 });    // a PdfDocument: the view's HTML, laid out
```

`View.pdf(name, data, options)` renders the view and gives its HTML to `Pdf.html()`, so what a PDF reads (the
[HTML and CSS above](#pdf), flex rows, grids, `@font-face` through `resolveFont`) is what the view can use, and
`options` are `Pdf.html()`'s: the document's, `css`, `resolveImage`, `resolveFont`.

`pdf(name, data, options)` is the response, as `view()` is for a page: `application/pdf`, shown in the browser (`inline: false`
makes it a download), saved as `filename` (`document.pdf` unless said), and not kept by shared caches, as `Response.download()`
makes it. Its other options are `View.pdf()`'s.

- **Make the view the whole page,** `<html>` to `</html>`, with its styles in a `<style>` in its template: the `<title>`
  is the document's, and an `@page { size: A4 landscape }` rule sets the paper.
- **A `<style scoped>` block isn't there.** Mana's server renderer writes the markup, not the styles (the same reason it
  doesn't style a mail), so style a PDF's view with a `<style>` in its template, `style=""`, or the `css` option.
- A PDF view needn't be `.mana`: a `.ts` view that default-exports a component works, as for any view.

### Views in mail

`this.view("mail.welcome", { name })` in a Mailable's `build()` is its HTML body; the text alternative is the
HTML's text (links as `label (address)`), or another view's with `this.textView("mail.welcome-text", { name })`.
The view is rendered as the mail is: a queued mail is rendered when it's queued, and the worker sends what it
was given. Mail programs drop or ignore `<style>`, so a view's `<style scoped>` won't style a mail: write what
it needs as `style="…"` on its elements (Coven doesn't inline CSS).

## Routes

With `RoutingServiceProvider`, the app answers requests with its router, and the `Route` facade adds to it,
as Laravel's does. `serve(app)` then needs no handler.

```ts
import type { Request, RouteParams } from "@coven-js/coven";
import { Application, Route, RoutingServiceProvider, serve } from "@coven-js/coven";

class InvoiceController {
  index(request: Request) {
    return { page: request.integer("page", 1) };
  }

  show(_request: Request, { invoice }: RouteParams<"/invoices/{invoice}">) {
    return { invoice };
  }
}

const app = new Application({ providers: [RoutingServiceProvider] });

Route.prefix("/api").name("api.").middleware("auth").group(() => {
  Route.get("/invoices", [InvoiceController, "index"]).name("invoices.index");
  Route.get("/invoices/{invoice}", [InvoiceController, "show"]).name("invoices.show").whereNumber("invoice");
  Route.post("/invoices/{invoice}/lines/{line?}", (request, { invoice, line }) => ({ invoice, line }));
});

await serve(app, { port: 3000 });

Route.url("api.invoices.show", { invoice: 12 }); // "/api/invoices/12"
```

- `Route.get()`, `post()`, `put()`, `patch()`, `delete()`, `options()`, `any()` and `match([...], …)`. A GET
  route answers HEAD too. Routes are tried in the order they're added.
- A param is a whole segment: `{invoice}`, or `{line?}` when it may be left out. TypeScript reads them from
  the path, so a handler's `params` are typed (`RouteParams<"/invoices/{invoice}">`), and a controller's
  method is checked to take them. `request.route("invoice")` reads one too.
- `.where("invoice", "[0-9]+")`, or `whereNumber()`, `whereAlpha()`, `whereAlphaNumeric()`, `whereUuid()`:
  a path that doesn't fit doesn't match.
- `.name()` names a route for `Route.url()`, which fills in its params; others go in the query string.
- Groups: `Route.group({ prefix, name, middleware, where }, () => { … })`, or the same a piece at a time as
  above. They nest.
- A controller is made for each request: from the request's scope if its class is bound
  (`app.scoped(InvoiceController, app => new InvoiceController(app.make(Mailer)))`), otherwise with `new`.
- A path no route has is 404; one some route has, asked with another method, 405 with `Allow` (OPTIONS
  is answered with it, 204).
- `Route` adds to the app that last registered `RoutingServiceProvider`, so a test's fresh app takes over.

## Middleware

A middleware wraps the rest of a request, as Laravel's: it can act before `next()`, after it, or instead of
it. `next()` always gives a `Response`, whatever the route gave back.

```ts
import type { Middleware, Next, Request, Response } from "@coven-js/coven";
import { HttpError, Route, Router, ServiceProvider } from "@coven-js/coven";

class EnsureRole implements Middleware {
  handle(request: Request, next: Next, ...roles: string[]) {
    if(!roles.includes(request.header("x-role")?.toString() ?? ""))
      throw new HttpError(403);

    return next(request);
  }
}

class Timing implements Middleware {
  private started = 0;

  async handle(request: Request, next: Next) {
    this.started = performance.now();

    const response = await next(request);

    return response.header("server-timing", `app;dur=${performance.now() - this.started}`);
  }

  terminate(request: Request, response: Response) {
    console.log(request.path, response.status());
  }
}

// Registered after RoutingServiceProvider, which binds the Router.
class MiddlewareProvider extends ServiceProvider {
  override boot() {
    this.app.make(Router)
      .globalMiddleware(Timing)
      .aliasMiddleware("role", EnsureRole)
      .middlewareGroup("api", ["throttle:60,1"]);
  }
}

Route.get("/settings", () => ({ ok: true })).middleware("role:owner,admin");
```

- **Global** middleware wraps every request, a 404 or 405 included; **groups** (`middlewareGroup()`) are a
  list used by one name, and can name other groups; **aliases** (`aliasMiddleware()`) name a class or a
  function, with parameters after a colon (`role:owner,admin` gives `"owner", "admin"`).
- A route runs its groups' middleware, then its own (`.middleware()`), by name, class or function;
  `.withoutMiddleware("throttle")` leaves out one its group has. The same middleware with the same
  parameters runs once.
- A middleware's class is made for each request: from the request's scope if it's bound, otherwise with
  `new`. A function `(request, next, ...params) => …` works too.
- A middleware with `terminate(request, response)` has it run once the response has gone, on the same
  instance; an error there is reported.
- A name that's neither an alias nor a group is an error when a request reaches it, saying how to give it.

## Errors

Every error a request throws is the app's `ErrorHandler`'s, as Laravel's: it reports it, then renders
it, always as JSON. Bind one to teach it your own errors; otherwise a default one serves.

```ts
import { abort, config, ErrorHandler, Response, ServiceProvider, ValidationError } from "@coven-js/coven";

class InvoiceLocked extends Error {
  constructor(readonly number: string) {
    super(`${number} is locked.`);
  }
}

class ErrorsProvider extends ServiceProvider {
  override register() {
    this.app.singleton(ErrorHandler, () => new ErrorHandler({ debug: config("app.debug") })
      .renderable(InvoiceLocked, error => Response.json({ message: error.message }, 423))
      .reportable(InvoiceLocked, () => false));
  }
}

abort(403, "Not yours.");                                                   // 403 { message: "Not yours." }
throw new ValidationError({ email: ["The email field is required."] }); // 422 { message, errors }
```

- `HttpError` (or `abort()`) answers with its status, `{ message }` (the status's own text unless given)
  and its headers. `ValidationError` answers 422 with `{ message, errors }`, its message the first
  error's and how many more, as Laravel's.
- Anything else is a 500, `{ message: "Internal Server Error" }`; with `debug` on, its message, class and
  stack. Without a handler bound, the default one's `debug` is the configuration's `app.debug`.
- `renderable(Class, (error, request) => …)` renders an error of that class (and its subclasses); giving back
  `undefined` leaves it to the rest. An error with a `render(request)` method of its own renders itself.
- Reporting logs an error to the console (`log` says otherwise), except `HttpError`s, `ValidationError`s
  and the classes `dontReport()` lists. `reportable(Class, error => …)` runs first, and giving back `false`
  keeps it out of the log; an error with a `report()` method of its own reports itself.
- Inside the router, an error is rendered where it's thrown, so the middleware around it get its response from
  `next()`, as in Laravel.

## The database

`DatabaseServiceProvider` connects the app to the database `config/database.ts` describes (see above): MySQL
for now, over a pool made when it's first queried and closed as the app stops. `DB` is its facade, as
Laravel's; raw SQL takes `?` bindings.

```ts
import { DB, DatabaseServiceProvider } from "@coven-js/coven";

const rows = await DB.select("select * from invoices where status = ? and id in (?)", ["sent", [4, 8]]);
const invoice = await DB.selectOne("select * from invoices where id = ?", [4]);  // a row, or null
const count = await DB.scalar("select count(*) from invoices");
const { insertId } = await DB.insert("insert into invoices (number, total) values (?, ?)", ["INV-9", 125000]);
const changed = await DB.update("update invoices set status = ? where id = ?", ["paid", insertId]);
await DB.statement("drop table if exists imports");

await DB.transaction(async () => {
  await DB.update("update accounts set balance = balance - ? where id = ?", [5000, 1]);
  await credit(2, 5000);                       // its queries join the transaction too
}, 3);                                         // run again after a deadlock, up to 3 times in all
```

- A row's columns are `unknown` until the query builder types them. A BIGINT is a number — amounts are kept in
  minor units — and a query fails rather than give one past `Number.MAX_SAFE_INTEGER`; a DECIMAL is a string;
  a DATETIME is the string the database holds. Sessions run in UTC, as a `Date` bound is written.
- A binding is a string, number, bigint, boolean, null, `Date` or `Uint8Array`; an array is a list.
- A query that fails throws a `QueryError`: the database's message and the SQL, its `code` (`ER_DUP_ENTRY`)
  and `errno`, and the `bindings` apart from the message.
- Every query made inside `DB.transaction()`'s callback, however deep, runs in the transaction, which commits
  when the callback's promise resolves and rolls back when it rejects. A transaction inside one is a savepoint,
  rolled back to alone. Wait for each query inside: one that runs after the transaction has ended is an error.
- By hand, when a callback won't do: `await DB.beginTransaction()`, then `DB.commit()` or `DB.rollback()` (`rollBack()` too).
  Every query after `beginTransaction()` in that async context is in it; a second `beginTransaction()` is a savepoint.
  It holds one of the pool's connections until it ends, so end it in a `finally` — `transaction()` does, which is why it's
  the better way.
- `DB.connection("reporting")` is another configured connection; `DB.listen(({ sql, bindings, time }) => …)`
  hears each query. `DatabaseManager` and `Connection` are bound in the container.

### The query builder

`DB.table()` is Laravel's query builder, typed by the app's tables: a column it doesn't have, a value of
another type, or a column a query didn't select is a type error.

```ts
const rows = await DB.table("invoices")
  .join("contacts", "contacts.id", "invoices.contact_id")
  .where("invoices.status", "sent")
  .where("invoices.total", ">", 100_00)
  .whereIn("invoices.contact_id", [4, 8])
  .select("invoices.id", "contacts.name as customer")
  .orderBy("invoices.sent_at", "desc")
  .get();                                     // { id: number; customer: string }[]

const invoice = await DB.table("invoices").find(4);
const owed = await DB.table("invoices").where("status", "sent").sum("total");   // a number
const id = await DB.table("invoices").insertGetId({ number: "INV-9", contact_id: 4, total: 125000 });
await DB.table("invoices").where("id", id).update({ status: "paid", paid_at: DB.raw("utc_timestamp()") });
```

The types come from the database: after migrating, `tableTypes(connection)` gives a declaration file to write
beside the app (`database/tables.d.ts`), which declares `CovenTables`:

```ts
declare module "@coven-js/coven" {
  interface CovenTables {
    invoices: {
      id: Generated<number>;        // filled in by the database: left out of inserts, never updated
      number: string;
      status: Default<"draft" | "sent" | "paid">;   // has a default: may be left out of inserts
      total: number;
      paid_at: string | null;       // may be null: may be left out of inserts
    };
  }
}
```

Until it's declared, any table and column will do, their values `unknown`.

- The builder changes as it's built, as Laravel's does — `if(search) query.where("number", "like", search)` —
  and `clone()` gives a copy to change apart. `select()`, `addSelect()`, `selectRaw()` and the joins change
  what its rows are, so they give back the builder to go on with, and the one they were called on can't be used
  again (it says so). Chain them, or `clone()` first to keep both.
- `where()` takes a value, an operator and a value, an object of columns, or a group in brackets
  (`where((query) => query.where(…).orWhere(…))`); there are `orWhere()`, `whereNot()`, `whereIn()`,
  `whereNull()`, `whereBetween()`, `whereColumn()`, `whereRaw()`, `whereDate()`, `whereYear()`, `whereMonth()`.
- `groupBy()`, `having()`, `orderBy()`, `latest()`, `limit()`, `offset()`, `forPage()`, `lockForUpdate()`,
  `sharedLock()`, `distinct()`, `when()`, `toSql()`.
- Reading: `get()`, `first()`, `sole()`, `find()`, `value()`, `pluck()`, `exists()`, `count()`, `paginate()`, `simplePaginate()` (see [Pagination](#pagination)), `min()`,
  `max()`, `sum()` (a number for a column of numbers, a DECIMAL's sum its digits), `avg()`.
- Writing: `insert()`, `insertGetId()`, `insertOrIgnore()`, `upsert()`, `update()`, `increment()`,
  `decrement()`, `delete()`, `truncate()`. An object or array written to a column is written as JSON.
- `selectRaw<{ owed: string }>("sum(total) as owed")` says its columns' types, as TypeScript can't read SQL.

### Pagination

`paginate()` reads a page of a query and says how many there are — on the query builder, a model's query, a relation's, and as a static on a model:

```ts
const page = await Student.query().where("class", "5B").orderBy("name").paginate(20);

page.items;            // a Collection<Student>: this page's 20
page.total;            // 134, counted for the whole query
page.currentPage;      // 1 — the request's `?page=`
page.lastPage;         // 7
page.nextPageUrl();    // "/api/students?class=5B&page=2"
await Student.paginate(20);                       // the same, with no conditions
await Student.query().simplePaginate(20);         // no count: whether there is a next page, and no more
```

- **The page comes from the request.** `?page=` is read from the request being answered (outside one, a command or a seeder, it is page 1), or `paginate(20, { page: 3 })` says it. What was typed is never an error: a
  page that isn't a whole number from 1 (`abc`, `0`, `-1`, `2.5`, `1e20`) is the first. A page past the last is an empty page that says which it is, not a 404.
- **How many to a page is yours to say,** so `paginate(0)` is an error — and a user's own `?per_page=` is yours to clamp at both ends (`integer()` gives `0` and `-1` as they are): `paginate(Math.max(1, Math.min(request().integer("per_page", 15), 100)))`.
- **Links keep the query string.** `?class=5B&page=2` links to `/api/students?class=5B&page=3`, so a filter isn't lost by turning the page (Laravel's `withQueryString()` is the default here; `query: false` keeps none,
  and `path` and `query` say others). A key given twice (`?tag=a&tag=b`) stays given twice; the page's own key (`pageName`, "page" unless said) goes last. Links are the path and query string, with no host: the page is
  the front end's.
- **A page is an API's answer.** Returned from a handler it is `{ data, links, meta }`; so is `UserResource.collection(page)` — its resources worked out — whose `meta` is `current_page`, `from`, `last_page`,
  `path`, `per_page`, `to` and `total`, and `links` `first`, `last`, `prev` and `next` (null where there isn't one). The links are a path and a query string (no host, and no `/api` a front end's client adds itself: use `meta.current_page + 1` rather than following `links.next` blindly). A `simplePaginate()` page has no `last_page`, `total` or `last` link. Laravel's `meta.links` (a list of buttons
  with labels) is left out: a front end makes its own.
- **How it asks.** The count runs on a copy with no limit or offset (so a `limit()` you set doesn't cap it) — grouped, `distinct` and `having` queries are counted by their groups and rows — and the page on another, so a model's
  global scopes, its `with()` relations and a relation's own condition apply to both; no page is read at all when there are no rows or the page is past the last. `simplePaginate()` reads one row more than a page,
  to know whether there's another, and counts nothing.
- A page is iterable over its items, and has `from()`, `to()`, `count()`, `hasMorePages()`, `onFirstPage()`, `url(page)`, `firstPageUrl()`, `lastPageUrl()`, `previousPageUrl()` and `through(callback)` (the same page of
  other items). `new LengthAwarePaginator(items, total, perPage, page, { path, query })` makes one of your own — a list you filtered in memory.
- *Not built:* cursor pagination (`cursorPaginate()`), for tables too big to count and too busy for offsets — `simplePaginate()` is the nearest; and a pager component in Mana.

### Models

A model is Eloquent's, typed through: its class extends `Model.table()`, which reads its columns from
`database/tables.d.ts`, so its attributes are properties of their columns' types — after its casts.

```ts
// app/Models/Invoice.ts
import { Model } from "@coven-js/coven";

export default class Invoice extends Model.table("invoices", {
  casts: { archived: "boolean", issued_at: "datetime" },   // a boolean and a Date, not 0/1 and text
  hidden: ["internal_note"],                                // left out of its JSON
}) {
  get overdue() {
    return this.status == "sent" && this.issued_at < new Date();
  }

  static override booted() {
    this.creating((invoice) => {
      invoice.number ||= nextNumber();
    });
  }
}
```

```ts
const invoice = await Invoice.findOrFail(4);           // an Invoice, or a 404
invoice.status = "paid";                               // checked against the column's values
await invoice.save();

const sent = await Invoice.where("status", "sent").orderBy("issued_at").get();   // Collection<Invoice>
sent.sum("total");
sent.groupBy("contact_id");                            // Map<number, Collection<Invoice>>

await Invoice.create(await request.validate({ number: "required|string", contact_id: "required|integer", total: "required|integer" }));
await invoice.update({ status: "sent" });
await invoice.delete();
```

- Casts: `boolean`, `integer`, `float`, `string`, `date`, `datetime` (a `Date`), `json`, `hashed`, or a cast of the
  app's own (`{ get(value), set(value) }`). A `hashed` column (`casts: { password: "hashed" }`) is hashed with `Hash` as
  the model is saved — `user.password = "plain"` then `save()`; what's already a hash is left alone, and an update that
  doesn't touch it doesn't hash again. `created_at` and `updated_at` are set as it's saved, and read as
  dates, unless `timestamps: false`.
  A `DECIMAL` column comes from MySQL as text (`"41.50"`, so no digit is lost); `casts: { score: "float" }` reads it as a number. Money is better kept in whole minor units (`amount_pesewas`, an integer), shown with `Num.currencyFromMinor()`.
- Custom attributes are getters (and setters) on the class — `get full_name() { return \`\${this.first_name} \${this.last_name}\`; }` — typed as
  any getter is. List one in `appends: ["full_name"]` to put it in the JSON (a name the class has no getter for is an error when the model is
  written, not a key left out); a setter, `set full_name(value) { … this.first_name = …; }`, writes the columns, so the model is dirty by them. A value
  that should be searched or sorted by is a generated column in the database instead (`table.string("full_name").storedAs(…)`).
- **Local scopes** are methods named `scope…` that take the model's query first, as Laravel's are, called by their names without `scope`:
  `scopeInGrade(query: ModelQuery<Student>, grade: number) { return query.where("grade", grade); }`, then
  `Student.scope("inGrade", 3)` or, chained, `Student.where("status", "active").scope("inGrade", 3).get()` — the name and its arguments are checked by the
  model's type, as `related("invoices")` is by its relations'. (Laravel's `Student.inGrade(3)` is a method TypeScript can't see, so it's spelt `scope()`.)
- **Global scopes** are Laravel's scope classes: `{ apply(query, model) }`, given as `scopedBy: [ActiveScope]` in the options (a class, made once, or an
  object), or added in `booted()` — `this.addGlobalScope(new ActiveScope())`, or by name, `this.addGlobalScope("active", (query) => query.where("active", 1))`.
  They apply to every query of the model when it runs — reads, `update()`, `delete()` of a query, counts, relations (eager loaded, `related()`,
  `has()`, `whereHas()`, `withCount()`) — and a query's own `or` stays inside its own group. They don't apply to a model's `save()`, `delete()`,
  `refresh()` or `fresh()`, or a pivot's `attach()` and `detach()`. `withoutGlobalScope(ActiveScope)` (or its name) and `withoutGlobalScopes()` leave them out,
  on the model or its query.
- **Observers** can be in the options, as Laravel's `#[ObservedBy]`: `observedBy: [InvoiceObserver]` — classes (made once) or objects with a method for each
  event. The option can check an observer's shape, not that it's for this model (the options are read before the class exists); `Invoice.observe(InvoiceObserver)`
  is typed by the model, and does the same.
- `create()` takes the columns a row can't leave out (those without a default that can't be null), by type;
  request input is `unknown` until it's validated, so there's no `fillable` list.
- Statics: `query()`, `where()`, `whereIn()`, `orderBy()`, `latest()`, `all()`, `find()`, `findOrFail()`,
  `findMany()`, `first()`, `count()`, `create()`, `firstOrCreate()`, `updateOrCreate()`, `destroy()`. Their
  queries are the query builder's, giving models; a `select()` gives plain rows.
- An instance: `save()`, `update()`, `delete()`, `refresh()`, `fresh()`, `isDirty()`, `getDirty()`,
  `wasChanged()`, `toJSON()` (what a controller's returned model is sent as).
- Events: `creating`, `created`, `updating`, `updated`, `saving`, `saved`, `deleting`, `deleted` —
  `Invoice.saving(…)`, or an observer, `Invoice.observe(InvoiceObserver)`. A listener giving back false stops an
  `-ing` one, and `save()` gives back false.
- A `Collection` is an `Array` with Laravel's methods: `pluck()`, `keyBy()`, `groupBy()`, `sum()`, `avg()`,
  `where()`, `firstWhere()`, `sortBy()`, `unique()`, `chunk()` and the rest.

### UUIDs and ULIDs

A model's key needn't be a number: `keyType` makes it a UUID or a ULID, made when the model is created, if one isn't given.

```ts
export default class Order extends Model.table("orders", { keyType: "uuid" }) {}   // or "ulid"

Schema.create("order_lines", (table) => {
  table.foreignUuid("order_id").constrained().cascadeOnDelete();                   // char(36); foreignUlid() is char(26)
});

Str.uuid();          // random (version 4)
Str.orderedUuid();   // version 7: sorts by when it was made, so the table's index isn't scattered (what the model makes)
Str.ulid();          // 26 characters, sorts as text by when it was made
Str.isUuid(value); Str.isUlid(value);
```

- **Other columns** made the same way (Laravel's `uniqueIds()`): `uniqueIds: { public_id: "ulid", token: "uuid" }`, each made as
  the model is created when it has none (one given is kept), and a function makes its own (`code: () => nanoid()`). `create()`
  doesn't ask for them or for a `keyType` key. They go through the model: `insert()` of rows skips them, as it skips events.
- A key of either kind doesn't increment. Ordered UUIDs and ULIDs made in one millisecond keep the order they were made in.
- Validation has `uuid` and `ulid`; a route's `whereUuid()` and `whereUlid()` keep a parameter to one.
- A notification's id is an ordered UUID, made for each notifiable it goes to (`notification.id`).

### Ordinals, money, phone numbers and SMS

```ts
Num.ordinal(1); Num.ordinal(12); Num.ordinal(23);      // "1st", "12th", "23rd"
Num.currency("1234.50");                               // "GH₵1,234.50" — a DECIMAL's text exactly as MySQL gives it; GHS and en-GH unless said
Num.currencyFromMinor(123450);                         // "GH₵1,234.50" — pesewas, made from digits, never a float division
Phone.e164("024 123 4567", { countryCode: "233", nationalLength: 9 });   // "+233241234567", or null
Sms.segments("Dear parent…");                          // { encoding: "gsm7", units: 112, segments: 1, perSegment: 160, remaining: 48 }
```

- `Phone.e164()` takes a number as it's written — with or without the `0`, the country code, `00` or `+`, with spaces, dots, dashes or brackets — and gives E.164, or `null`. The country is the app's to say (from its configuration), not Ghana's.
- `Sms.segments()` is what the carrier bills: GSM-7 text is 160 characters to a message (153 when it takes more), `€ [ ] { } \ ^ ~ |` two each; **one character outside GSM — an ɛ or ɔ in a name, a curly quote — makes the whole text UCS-2, 70 characters (67 in pieces)**, so it may cost twice as many messages or more. A character is never split between two.

### Work on threads

Work that takes seconds — a PDF of thousands of rows, a big workbook, a hash of a large file — blocks the thread that answers requests while it runs. `Threads.run()` runs it on a worker thread instead, as a module whose default export is a function of its input:

```ts
// app/Exports/tasks/reportFile.ts
export default function(task: { sheet: Sheet; fonts: FontFiles | null }): Uint8Array { … }

const bytes = await Threads.run<Task, Uint8Array>(new URL("./tasks/reportFile.ts", import.meta.url), task, { timeout: 90_000, memory: 1536 });
```

- The input and the answer are **copied** between threads (plain data, arrays, dates, bytes — not models, functions or a connection). A worker has **no app**: nothing is booted, so `config()` and the database are the caller's to pass in as input.
- Each run starts a worker of its own, which ends with it: nothing leaks from one run to the next. One that passes `timeout` (milliseconds, 60,000 unless said) or `memory` (megabytes of heap, 1,024) is stopped, and the run fails with a `ThreadError` whose `reason` is `timeout`, `memory`, `failed` (the task threw: its message, name and stack) or `exited`.
- At most `Threads.limit()` run at once (one fewer than the cores, between 1 and 4, unless `Threads.limit(2)` says); the rest wait, and the wait isn't counted against a task's time.
- The task may be TypeScript: Node runs it as it is.

### Relations

A model declares its relations in `relations` with its own `belongsTo()`, `hasOne()`, `hasMany()` and
`belongsToMany()`, as Laravel's are, each to a model given by a function (so two models' files can name each
other). Keys follow Laravel's naming unless they're given, and those given are checked against their tables.

```ts
import { Model } from "@coven-js/coven";

export default class Invoice extends Model.table("invoices") {
  readonly relations = {
    contact: this.belongsTo(() => Contact),                                // invoices.contact_id → contacts.id
    lines: this.hasMany(() => InvoiceLine, { foreignKey: "invoice_id" }),  // invoice_lines.invoice_id
    // customer: this.belongsTo(() => Contact, { foreignKey: "customer_id" }) — a type error: invoices hasn't one
  };
}

export class Organisation extends Model.table("organisations") {
  readonly relations = {
    members: this.belongsToMany(() => User, { table: "organisation_user", pivot: ["role"] }),
  };
}
```

```ts
const invoice = await Invoice.with("contact", "lines.account").findOrFail(4);   // three queries, not 1 + n
invoice.contact?.name;                       // Contact | null
invoice.lines.sum("amount");                 // Collection<InvoiceLine & { account: Account | null }>

const plain = await Invoice.findOrFail(4);
plain.contact;                               // a type error, and an error: it isn't loaded
const loaded = await plain.load("lines");    // typed with lines

await Invoice.with({ lines: (query) => query.where("amount", ">", 0) }).get();
await Contact.whereHas("invoices", (query) => query.where("status", "sent")).withCount("invoices").get();

await invoice.related("lines").create({ account_id: 3, amount: 500 });   // invoice_id filled in
invoice.related("contact").associate(contact);                           // then invoice.save()
await organisation.related("members").attach(user, { role: "member" });
await organisation.related("members").sync({ 4: { role: "owner" }, 7: { role: "member" } });
```

- Kinds: `belongsTo`, `hasOne`, `hasMany`, `belongsToMany` (each related model with its `pivot`).
- Keys checked: a `belongsTo`'s `foreignKey` against this model's table and `ownerKey` against the related
  one's; a `hasOne`'s or `hasMany`'s `foreignKey` against the related table and `localKey` against this one; a
  `belongsToMany`'s pivot keys and `pivot` columns against its `table`, once it's named.
- Nothing is loaded behind your back: a relation is read only after `with()` or `load()`.
- `has()`, `whereHas()`, `whereDoesntHave()`, `doesntHave()` and `withCount()` query by relations.

### Migrations

A migration is a file in `database/migrations/`, named by when it was made, whose default export extends
`Migration`; `node coven make:migration create_invoices_table` makes one.

```ts
// database/migrations/2026_11_21_120000_create_invoices_table.ts
import { Migration, Schema } from "@coven-js/coven";

export default class extends Migration {
  async up() {
    await Schema.create("invoices", (table) => {
      table.id();
      table.string("number", 20).unique();
      table.foreignId("contact_id").constrained().cascadeOnDelete();   // references contacts.id
      table.enum("status", ["draft", "sent", "paid"]).default("draft");
      table.bigInteger("total");
      table.decimal("rate", 8, 4).nullable();
      table.timestamps();
    });
  }

  async down() {
    await Schema.dropIfExists("invoices");
  }
}
```

- `Schema.table("invoices", (table) => { … })` changes a table: columns added (`.after("total")`), changed
  (`.change()`), renamed (`renameColumn()`) or dropped (`dropColumn()`), indexes and keys added or dropped.
- Laravel's columns: `id()`, `foreignId()`, the integers, `boolean()`, `decimal()`, `string()`, the texts,
  `enum()`, `json()`, `uuid()`, `date()`, `dateTime()`, `timestamp()`, `timestamps()`, `softDeletes()` and the
  rest; modifiers `nullable()`, `default()`, `unsigned()`, `useCurrent()`, `unique()`, `index()`, `comment()`.
- **Generated columns and CHECKs:** `table.tinyInteger("current_marker").nullable().storedAs("if(is_current = 1, 1, null)")` (or `virtualAs()`) is filled by MySQL from the row's other columns — with a unique key on it, "at most one current year per school" — and can't be written to, so `db:types` types it `Generated<…>`, and it can't have a default. `table.check("ck_terms_dates", "end_date > start_date")` is a table CHECK (a name is required: MySQL's are unique in the database), `.check("total >= 0")` on a column is named `{table}_{column}_check`, and `table.dropCheck(name)` drops one. DDL can't bind values, so SQL is written out, not bound.
- **Views and triggers:** `await Schema.createView("active_students", DB.table("students").where("status", "active"))` (or SQL, or `DB.raw(…)`; `createOrReplaceView()`, `dropView()`, `hasView()`, `getViews()`; `{ columns, check }`) — MySQL's views have no placeholders, so the values a query was built with are written into the view, quoted. `await Schema.createTrigger("grades_audit", "grades", "after update", "insert into grade_audits (grade_id, old_score, new_score) values (OLD.id, OLD.score, NEW.score)")` runs for each row `before` or `after` an `insert`, `update` or `delete`; its body is one statement, or a list of them (`begin … end`), reading `NEW.column` and `OLD.column`; `{ follows }` or `{ precedes }` orders it among a table's others; `dropTrigger()`, `hasTrigger()`, `getTriggers()`. **A trigger runs inside MySQL whoever writes** — a model, a query, a plain statement, another tool — so it's for what must always hold (an audit, a total), where an observer is for what the app decides and can do more than SQL (a queued mail). It can't call the app, and an observer can't see a write that skips the app. Trigger names belong to the database, not a table. A model over a view says `readOnly: true`, and `save()`, `create()`, `update()`, `delete()` and a query's writes throw; `db:types` writes a view's columns as `Generated<…>`, so the query builder can't be told to write one by type. `migrate:fresh` drops views, and a table's triggers go with it.
- MySQL commits each change to a table as it's made, so a migration isn't run in a transaction.
- A seeder is a file in `database/seeders/` whose default export extends `Seeder`, with `run()`;
  `DatabaseSeeder` calls the rest (`await this.call(ContactSeeder)`).

## The command line

`coven.ts` is the app's `artisan`: it makes the app as `server.ts` does and hands the command line to the console
kernel.

```ts
// coven.ts — `node coven migrate`, with "coven": "node coven.ts" in package.json
import { ConsoleKernel } from "@coven-js/coven";
import { createApp } from "#bootstrap/app";

process.exitCode = await new ConsoleKernel(createApp(), { name: "node coven" }).handle(process.argv.slice(2));
```

`node coven` runs the file `coven` at the app's root, which imports `coven.ts` — shorter than `npm run coven`, and
`npm run` would take flags such as `--seed` for itself. (`./coven` works too; `coven new` makes the file.)

```sh
node coven make:model Student --ulid -m        # app/Models/Student.ts, keyType ulid, and the migration creating `students`
node coven make:controller Admin/StudentController --resource
node coven make:request StoreStudentRequest    # …and make:resource, make:command
node coven make:policy StudentPolicy           # app/Policies, for Student (--model=Student if the name doesn't say)
node coven make:listener NotifyInviter --queued --event=InvitationAccepted
node coven                            # the commands there are
node coven migrate                    # run the migrations that haven't run; write database/tables.d.ts
node coven migrate:rollback           # roll back the last batch (--step=2: the last two)
node coven migrate:fresh --seed       # drop every table, migrate, seed (`migrate --seed` seeds after migrating)
node coven migrate:status
node coven make:migration add_due_on_to_invoices_table
node coven db:seed                    # DatabaseSeeder, or --class=ContactSeeder
node coven db:types                   # write the tables' types on their own
node coven key:generate               # the app's key, in .env's APP_KEY
node coven tinker                     # a prompt in the app: models, facades, `await`; --execute="…" for one expression
```

The generators write a class in the folder its kind lives in (as Laravel's, `Admin/StudentController` is in a folder of its own), never over a file that's there, and say what is left to do —
none registers itself:

| Command | Writes | Left to you |
| --- | --- | --- |
| `make:controller` (`--resource`), `make:request`, `make:resource`, `make:command` | `app/Http/Controllers`, `Requests`, `Resources`, `app/Console/Commands` | — |
| `make:model` (`-m`, `--ulid`, `--uuid`, `--table=`), `make:migration`, `make:seeder` | `app/Models`, `database/migrations`, `database/seeders` | `node coven migrate` |
| `make:factory` (`--model=`) | `database/factories`, `Factory.for(Model)`, a `definition()` with a value for each column a row has to be given — read from the migrated table | look at the values; a foreign key needs its row made first |
| `make:test` (`--unit`) | `tests/Feature/` (the app, a client and `useDatabase()`, with a `GET /up` that passes), or `tests/Unit/` | `npm test` |
| `make:middleware` | `app/Http/Middleware` | `router.aliasMiddleware("name", Class)`, or use the class itself |
| `make:policy` (`--model=`) | `app/Policies`, `Policy.for(Model)`; the model is the name without `Policy` | `Gate.policies(…)` and `CovenAuth`'s `policies` |
| `make:job` | `app/Jobs` | — a worker finds it there |
| `make:event` | `app/Events` | — |
| `make:listener` (`--event=`, `--queued`) | `app/Handlers`; with `--queued`, a `QueuedListener` in `app/Listeners` | name it in the `listen()` of a provider that extends `EventServiceProvider` (add it to `bootstrap/app.ts`: the starter has none) |
| `make:mail`, `make:notification`, `make:rule` | `app/Mail`, `app/Notifications`, `app/Rules` | — |
| `make:provider` | `app/Providers` | add it to `bootstrap/app.ts` |

A plain listener isn't in `app/Listeners` as in Laravel: the starter's `queue.paths` lists that folder, the worker takes every file in a jobs folder for a job, and refuses one that isn't. The files import
the starter's `#app/…` paths for the model or event they name.


Those that change the database refuse in production without `--force`; each takes `--database=` for another
connection.

An app's own commands are in `app/Console/Commands/`, each file's default export a command. Its signature is
Laravel's, and TypeScript reads it, so its arguments and options are typed:

```ts
// app/Console/Commands/SendReminders.ts
import { Command } from "@coven-js/coven";

export default class SendReminders extends Command.signature(`invoices:remind
  {organisation : The organisation's id}
  {--days=7 : How many days overdue}
  {--dry-run : Say what would be sent}`) {
  override readonly description = "Email reminders for overdue invoices";

  async handle() {
    const organisation = this.argument("organisation");   // string
    const days = Number(this.option("days"));              // the option is a string

    if(this.option("dry-run"))
      this.comment("Nothing will be sent.");

    this.info(`Reminding ${organisation} of invoices ${days} days overdue.`);
  }
}
```

- `{name?}` is optional (null when not given), `{name=default}` has a default, `{name*}` is a list;
  `{--flag}` is a boolean, `{--name=}` text or null, `{--name=*}` a list, `{--X|name}` has a shortcut.
- `line()`, `info()`, `comment()`, `warn()`, `error()`, `table()`; `call("other", [args])` runs another.
- `handle()` gives back the exit code, 0 unless it says otherwise; throw a `CommandError` to fail with a message.

## Sessions and CSRF

`SessionServiceProvider` gives an app sessions, as Laravel's: `config/session.ts` says where they're kept — a
`sessions` table (`coven make:session-table` writes its migration) or, for tests, memory — how long they last
unused (120 minutes), and the cookie holding a session's id (HttpOnly, SameSite=Lax; `secure` once the app is
served over HTTPS). The `StartSession` middleware starts each request's session from its cookie, and saves it
after; `ValidateCsrfToken` checks the session's CSRF token on what changes something.

```ts
// app/Providers/RouteServiceProvider.ts
router.middlewareGroup("api", [StartSession, ValidateCsrfToken]);
router.prefix("/api").middleware("api").group(api);

// routes/api.ts: what a page asks for first, as Sanctum's /sanctum/csrf-cookie
Route.get("/csrf-cookie", () => Response.noContent());
```

```ts
const session = request.session();

session.put("step", 2);
session.get("step", 1);
session.pull("flash");
session.regenerate();       // on signing in, so an id known before is worth nothing after
session.invalidate();       // on signing out: emptied, with a new id and CSRF token
```

What a session holds is kept as JSON. Its values are `unknown` unless the app declares them, as it does its
configuration:

```ts
declare module "@coven-js/coven" {
  interface CovenSession {
    cart: number[];
  }
}

request.session().get("cart");   // number[] | undefined
```

- An id the app didn't give, or one that has expired, is never taken up: the browser gets a new session.
- `absoluteLifetime` in `config/session.ts` (minutes, none unless said) ends a session after that long however busy it is: its id new, its data gone. It counts from the session's start — `invalidate()` on signing out begins a new one.
- The database driver keeps the SHA-256 of a session's id, not the id, so reading the `sessions` table doesn't give a cookie to use. (Sessions made before this ended when it came.)
- `SessionManager.endUserSessions(userId, exceptId?)` ends every session a user has (the `user_id` column), one apart — for a password changed, a device lost. A password change already ends the others by itself, since a session keeps a fingerprint of its password hash; an account disabled ends its sessions when the user provider can no longer find it, as a global scope on the user model (`where("disabled", 0)`) makes it.
- `ValidateCsrfToken` answers 419 ("CSRF token mismatch.") to a POST, PUT, PATCH or DELETE without the session's
  token — the `_token` input, or the X-CSRF-TOKEN or X-XSRF-TOKEN header — and sends the token as the
  `XSRF-TOKEN` cookie, which the app's own pages can read and send back as X-XSRF-TOKEN (axios does so by
  itself); another site can neither read it nor send it. Leave paths out by binding one of your own:
  `app.bind(ValidateCsrfToken, (c) => new ValidateCsrfToken(c.make(SessionManager), { except: ["/webhooks/*"] }))`.
- Responses set cookies with `response.cookie(name, value, { minutes, path, domain, secure, httpOnly,
  sameSite })` and remove them with `withoutCookie(name)`; `request.cookie(name)` and `request.cookies()` read
  them.

## The cache and rate limiting

`CacheServiceProvider` gives an app Laravel's cache: `config/cache.ts` names its stores — `database`, a `cache`
table (`coven make:cache-table` writes its migration), and `array`, in memory — the one used unless another is
named, and a prefix for every key. Values are kept as JSON, so a `Date` comes back as its text.

```ts
const totals = await Cache.remember(`dashboard:${id}`, 600, () => workOutTotals(id));
//    ^ the callback's type, cached or not

await Cache.put("rates", rates, 3600);         // seconds; a Date; or null, for good
await Cache.get("rates");                      // unknown, until it's narrowed
await Cache.add("report:4:lock", true, 60);    // only if there's none: whether it was kept
await Cache.increment("visits");
await Cache.forget("rates");
await Cache.store("array").put("scratch", 1);
```

`add()` and `increment()` are each one step, so two requests at once can't both add, nor lose a count.
`coven cache:clear` forgets everything.

Rate limits count attempts in the cache, as Laravel's `RateLimiter`:

```ts
// In a provider's boot(): a limiter, named, giving the limits for each request
RateLimiter.for("login", (request) => Limit.perMinute(5).by(`${request.input("email")}|${request.ip()}`));

// The throttle middleware, built in
Route.post("/login", [LoginController, "store"]).middleware("throttle:login");
Route.post("/email/verification-notification", [EmailController, "store"]).middleware("throttle:6,1");

// Or by hand
if(await RateLimiter.tooManyAttempts(key, 5))
  abort(429);
await RateLimiter.hit(key, 60);
await RateLimiter.clear(key);
```

`throttle:6,1` allows 6 requests a minute from each client (its IP address); `throttle:login` uses the named
limiter's limits, each counted by its own key. Over a limit, the answer is 429, "Too Many Attempts.", with
Retry-After and the X-RateLimit headers — or what the limit's `response()` gives.

## Authentication

`AuthServiceProvider` gives an app Laravel's `Auth`. `config/auth.ts` names the guards and where their users
come from — the session guard, and a model — and the app names its user model once, so everything that gives
a user is typed by it:

```ts
// config/auth.ts
import User from "#app/Models/User";

export default {
  defaults: { guard: "web" },
  guards: { web: { driver: "session", provider: "users" } },
  providers: { users: { driver: "model", model: User } },
};

declare module "@coven-js/coven" {
  interface CovenAuth {
    user: User;
  }
}
```

```ts
// Signing in: the user found by the credentials' columns, the password checked against its hash
if(!await Auth.attempt({ email: request.string("email"), password: request.string("password") }))
  throw new ValidationError({ email: ["These credentials do not match our records."] });

const user = await request.user();      // User | null — the same as await Auth.user()
await Auth.id();
await Auth.check();
await Auth.login(user);
await Auth.logout();                    // then request.session().invalidate()
```

Coven tracks the request being answered through whatever it awaits, so `Auth` needs nothing handed to it, as in
Laravel; outside a request it throws. The user is read once a request, by its first `user()`.

- Signing in gives the session a new id and keeps the user's key in it, with a fingerprint of their password's
  hash: a session signed in before the password changed is signed out the next time it's used.
- A password hashed at an older cost is hashed again as its user signs in (`rehashOnLogin`).
- A wrong email takes as long to refuse as a wrong password.
- Middleware: `auth` (401, "Unauthenticated."; `auth:admin` names guards), `guest` (409, "You're already
  signed in."), `verified` (403, unless the user's `hasVerifiedEmail()`, or its `email_verified_at`, says it's
  confirmed). `throttle` counts a signed-in user by their key.

### API tokens

The session guard is for a front end on the app's own domain: a cookie and a CSRF token, as Laravel Sanctum's single-page app has. A client on another domain, a mobile app, a script, Postman — anything that
isn't that page — signs in with a **personal access token** instead, sent as `Authorization: Bearer <token>`: no cookie, no CSRF token. Add a token guard beside the session one, and a table for its tokens
(`node coven make:token-table`, then `node coven migrate`):

```ts
// config/auth.ts
guards: {
  web: { driver: "session", provider: "users" },
  api: { driver: "token", provider: "users" },   // table: "personal_access_tokens", expire: minutes a token lasts, or none
},
```

Coven gives no endpoint for making a token: yours is a route like any other, after whatever proves who the client is (their password, an invitation, an admin's say):

```ts
// a controller action; `Token.create()` is Sanctum's `$user->createToken()`
const user = await User.where("email", request.validated("email")).first();

if(!user || !await Hash.check(request.validated("password"), user.password))
  throw new ValidationError({ email: ["Wrong email or password."] });

const { plainText } = await Token.create(user, request.validated("device_name"), { abilities: ["orders:read"], expiresAt: null });

return { token: plainText };   // "7|Yq…": the only time the secret is known — only its SHA-256 is kept
```

The route that makes tokens is called by a client that has no cookie and no CSRF token yet, so it goes outside the session middleware the `api` group has (the token's own routes need no such care: a request with a bearer
token and no cookie is passed by already):

```ts
Route.post("/token", [TokenController, "store"]).withoutMiddleware(StartSession, ValidateCsrfToken);
```

```ts
// routes/api.ts
Route.middleware("auth:api").group(() => {                       // a token's request, or none: 401
  Route.get("/orders", [OrderController, "index"]).middleware("ability:orders:read,orders:write");   // any one of them
  Route.post("/orders", [OrderController, "store"]).middleware("abilities:orders:write");           // all of them (403 otherwise)
});
Route.middleware("auth:web,api").group(...);                     // the session's page, or a token: whichever has a user

await Token.create(user, "phone", { attributes: { school_id: 3 } });   // columns of your own on the token table, written with it
await Token.current();             // the request's AccessToken: name, abilities, lastUsedAt, expiresAt, attributes (those columns)
await Token.can("orders:read");    // true for a session's request, which is the app's own page
await Token.for(user);             // their tokens, the newest first — never the secrets
await Token.revoke(user, id);      // take one back (a user's own only); Token.revokeAll(user)
```

- `request.user()` is the token's user. A token guard has no `login()` or `logout()` — signing out is taking the token back.
- A request with a bearer token **and no session cookie** gets no session and no CSRF check (`StartSession` and `ValidateCsrfToken` pass it by): a token client doesn't write a row of `sessions` a request, and has no
  CSRF token to send. One with the session cookie is a browser's, whatever else it carries, and gets both.
- A token is found by its row's id (the number before the `|`), then its secret's SHA-256 is compared in constant time; `last_used_at` is written at most once a minute. `AccessTokenRepository.deleteExpired()`
  deletes the ended ones — schedule it if you give tokens an end.
- From a page on another origin, list it in `CORS_ORIGINS` (`config/cors.ts`, which lets `Authorization` through).
- `Auth.guard()` and `auth()` give a session guard or a token guard; `Auth.sessionGuard()` the one that signs in and out.

## Authorisation

What someone may do is a model's **policy**, as in Laravel: a class for one model, each ability a method given
the user and the model, answering `true`, `false`, or `this.deny("…")` — no, saying why:

```ts
// app/Policies/MembershipPolicy.ts
import { Policy } from "@coven-js/coven";

export default class MembershipPolicy extends Policy.for(Membership) {
  async update(user: User, membership: Membership) {
    if(membership.role == "owner")
      return this.deny("The owner's role can't change: they'd transfer ownership.");

    return membership.user_id != user.id;
  }

  // An ability may take more than its model.
  move(user: User, membership: Membership, to: Organisation) { … }
}
```

`Policy.for(Membership)` records the model, as `Model.table()` records a table. The app names its policies
beside its user, and registers them — in a service provider's `boot()`:

```ts
declare module "@coven-js/coven" {
  interface CovenAuth {
    user: User;
    policies: [MembershipPolicy, OrganisationPolicy];
  }
}

Gate.policies(MembershipPolicy, OrganisationPolicy);
```

Then the `Gate` asks the policy of whatever model it's given, for the request's user:

```ts
await Gate.authorise("update", membership);       // 403 in the policy's words if it says no
await Gate.allows("move", membership, organisation);
await Gate.denies("update", membership);
const answer = await Gate.inspect("update", membership);  // answer.allowed(), answer.message()
await Gate.forUser(someone).allows("update", membership);
```

TypeScript checks each against the model's policy: an ability it hasn't, arguments its method doesn't take, or a
model with no policy is a type error. Models' types carry their table, so two alike aren't confused.

- `Gate.authorise()` throws an `AuthorisationError` — 403, the policy's words, or "This action is
  unauthorised." when it only said no — which the error handler answers and doesn't report.
- A guest is refused without the policy being asked.
- The policy is found by the model's class, or the nearest class it extends, never by its name; a model with
  no policy, or an ability its policy hasn't, is an error. A model has one policy.
- A policy is made for each check — from the request's container when it's bound there, so it can be given
  what it needs.
- A form request checks with it in `authorise()` — `await Gate.authorise("invite", organisation); return
  true;` keeps the policy's words, where `return Gate.allows(…)` answers Laravel's.

- **`Gate.before()`** is asked before a policy is, as Laravel's: the way an administrator may do anything, or a suspended
  account nothing, without writing it into every policy. In a provider's `boot()`:

  ```ts
  Gate.before((user) => user.role == "admin" ? true : null);
  Gate.before((user) => user.suspended ? AuthorisationResponse.deny("Your account is suspended.") : null);
  ```

  It is given the user, the ability's name and what it's asked with (the model and any arguments more). `true` allows and `false` denies, both
  without asking the policy; an `AuthorisationResponse` does too, in its words; **`null` (or nothing) leaves it to the
  policy.** Mind that `false` isn't nothing: `Gate.before((user) => user.role == "admin")` refuses every one who isn't an
  administrator, whatever their policy says — write `? true : null`. Callbacks run in the order they were registered, the
  first to decide wins, and an error one throws reaches whoever asked. A guest is refused as before, without a callback being
  called, so `user` is always a user. Unlike Laravel's, it runs *after* the policy and ability are found, so a model with
  no policy, or an ability its policy hasn't, is still an error for an administrator: the mistake shows in the first test,
  not in production for the first teacher.

- **`Gate.define()`** is an ability on no model, as Laravel's: *may this user open the reports?* Declare its name in
  `CovenAuth`'s `abilities` (each name to what it's asked with after the user), define it in a provider's `boot()`, and ask
  it by name:

  ```ts
  interface CovenAuth { user: User; policies: [MembershipPolicy]; abilities: { "view-reports": []; "close-term": [term: Term] } }

  Gate.define("view-reports", (user) => user.role == "admin");
  Gate.define("close-term", (user, term) => term.closed ? AuthorisationResponse.deny("The term is closed already.") : user.role == "admin");

  await Gate.allows("view-reports");
  await Gate.authorise("close-term", term);          // 403 in its words
  ```

  It answers as a policy's method does (anything but `true` is a denial; a guest is refused without it being called) and
  is checked in the same order: a policy's method for a model that has one by that name, else a definition, else an
  error — a name never defined is not a quiet refusal, and `before()` can't hide it. A name is defined once; `Gate.has(name)`
  says whether one is; `forUser()` shares them. With policies named in `CovenAuth` and no `abilities`, defining one is a
  type error, so a misspelt policy ability is never taken for a defined name.
- **`can`** is the middleware for a route: `Route.get("/reports", …).can("view-reports")`, or `.middleware("can:view-reports")`;
  strings after the name are what it's asked with (`can:view-term,2026`). 403 in the ability's words, 401 for no one signed
  in. Only for abilities on no model: a middleware's text can't carry one.

Not yet: `Gate.after()` (a Coven policy always answers yes or no, so there'd be no answer for it to fill in, as Laravel's
only does), policies' own `before()`, `can()` on a user (`Gate.forUser(user).allows()` is the same), and a route's `can()`
for a model's ability (which needs route-model binding).

## Mail

`MailServiceProvider` gives an app Laravel's mail. A Mailable is written as Laravel's MailMessage: `build()` gives
its subject and its lines, and Coven lays them out as text and as HTML, the action a button.

```ts
// app/Mail/ResetPasswordMail.ts
export default class ResetPasswordMail extends Mailable {
  readonly url: string;

  constructor(url: string) {
    super();
    this.url = url;
  }

  build() {
    this.subject("Reset your password")
      .greeting("Hello!")
      .line("You're receiving this email because we received a password reset request for your account.")
      .action("Reset password", this.url)
      .line("If you did not request a password reset, no further action is required.");
  }
}

await Mail.to(user).send(new ResetPasswordMail(url));    // a user, an address, or { address, name }
await Mail.to("ama@mensah.test").cc("books@mensah.test").send(mail);
```

`MailMessage` is a Mailable written where it's wanted — `new MailMessage().subject("…").line("…").action("…", url)` — as in a notification's `toMail()`. `text()` and `html()` give a Mailable bodies of its own; `from()` and `replyTo()` who it's from. `config/mail.ts`
names the mailers — `log` writes mail out (for development), `array` keeps it, `smtp` sends it to a mail server —
and who mail is from:

```ts
export default {
  default: env("MAIL_MAILER", "log"),
  mailers: {
    log: { transport: "log" },
    array: { transport: "array" },
    smtp: {
      transport: "smtp",
      host: env("MAIL_HOST", "127.0.0.1"),
      port: env("MAIL_PORT", 587),
      encryption: env("MAIL_ENCRYPTION", null),   // "tls", "starttls" or "none"; by the port if it's null
      username: env("MAIL_USERNAME", null),
      password: env("MAIL_PASSWORD", null),
    },
  },
  from: { address: env("MAIL_FROM_ADDRESS", "hello@example.com"), name: env("MAIL_FROM_NAME", "Coven") },
};
```

### Files with a mail

A Mailable attaches files in `build()`, as Laravel's `attach()` and `attachData()`:

```ts
build() {
  this.subject(`Invoice ${this.number}`)
    .line("It's attached.")
    .attachData(pdfBytes, `${this.number}.pdf`)                       // bytes made here (a Uint8Array, or text)
    .attach("/srv/ledger/terms.pdf", { as: "Terms.pdf" });          // a file, read from its path when the mail is built
}
```

The type comes from the extension (`application/pdf`, `text/csv`, `.xlsx`, images, …; `application/octet-stream` otherwise) unless `{ mime }` says. A mail with files is a `multipart/mixed`: the text and HTML bodies together as before, then each file in base64 with a `Content-Disposition: attachment`; a name that isn't ASCII is written as RFC 2231 (`filename*=UTF-8''…`). A name with a line break or a path in it, a type that isn't one, or **more than 10 MiB in all** is an error when the mail is built, not a mail server's minutes later. A queued mail (`Mail.to(…).queue(mail)`) carries its files in its payload, as base64 text, so keep them small — a link is better for anything large. `message.attachments` is `{ name, type, content }` (base64), what `Mail.fake()` and the `array` transport keep; the `log` transport writes the names and sizes, not the bytes.

### Sending for real (SMTP)

The `smtp` mailer is Coven's own client, using only Node's `net` and `tls`. For each message it connects, greets the
server, moves into TLS if it's `starttls` (or has been in it from the first byte, `tls`), signs in (`PLAIN`, else
`LOGIN`) if there's a `username`, says who it's from and to, sends the message and says goodbye. The message is
`multipart/alternative`, its text and its HTML in base64, with a `Date`, a `Message-ID`, and names and subjects
that aren't ASCII as encoded words; a `Bcc` goes in the envelope and never in the headers.

- `encryption` is by the port unless it's given: 465 is `tls`, 587 `starttls`, and any other `starttls` if there's a
  `username` (Mailtrap's 2525) or `none` if there isn't (a local mail catcher's 1025). A `starttls` mailer refuses a server that doesn't offer it rather than send in the clear, and a
  mailer with a `username` and no encryption is refused unless the server is this computer's.
- The server's certificate is checked (`verifyPeer`, true unless it's set to `false`, for a server of your own with a
  certificate of your own).
- `timeout` (seconds, 30) is how long it waits on the server, to connect and for each answer.
- A refusal is an `SmtpError` with the server's `code` and words ("The server answered 550 5.1.1 No such user to
  RCPT"); `temporary` is true for a 4xx, or for no answer, which may pass, and false for a 5xx, which won't.
- Mail is sent when `send()` is awaited; it isn't queued, so a slow server slows the request that sends. (Queues are
  a later step.)

In a test, `Mail.fake()` keeps what's sent instead:

```ts
const mail = Mail.fake();
// … a request that sends one …
mail.assertSent(ResetPasswordMail, (sent, message) => message.to[0]?.address == "ama@mensah.test");
mail.assertSentTimes(ResetPasswordMail, 1);
mail.assertNothingSent();
```

## Queues

`QueueServiceProvider` gives an app Laravel's queues: work done later, by a worker, not in the request.

```ts
// app/Jobs/SendReminder.ts: the worker finds the jobs in app/Jobs
export default class SendReminder extends Job {
  readonly invoice: number;

  constructor(invoice: number) {
    super();
    this.invoice = invoice;
    this.tries = 3;               // how many times it may run, retries included (the worker's --tries, 1, unless it says)
    this.backoff = [30, 120];     // seconds to wait before each retry
    this.timeout = 60;            // seconds it may run
  }

  async handle() {
    // does the work; a throw is a failure
  }

  failed(error: Error) {
    // after its last try: tell someone, undo what it began
  }
}

await SendReminder.dispatch(12);                                // makes the job and pushes it
await Queue.push(new SendReminder(12).onQueue("mail").delay(60)); // a queue by name, after 60 seconds
await Queue.later(60, new SendReminder(12));
```

**What a job keeps.** Its own properties, as JSON (but `tries`, `backoff` and `timeout`, which are the job's own), and a worker
makes it again from them with its constructor *not* run, as PHP's `unserialize` does. So keep what it needs as ids and plain values
and find the rest in `handle()` — a `Date` and a `bigint` are kept as themselves, but a model, a `Map` or a function is refused when
it's pushed, naming where: `SendReminder.customer is a Customer, which can't be queued as JSON: keep what it's from (its id) …`.

**Connections**, in `config/queue.ts`, `QUEUE_CONNECTION` choosing:

```ts
export default {
  default: env("QUEUE_CONNECTION", "sync"),
  connections: {
    sync: { driver: "sync" },
    database: { driver: "database", table: "jobs", queue: "default", retryAfter: 90 },
    array: { driver: "array" },
  },
  failed: { driver: "database", table: "failed_jobs" },
  paths: ["app/Jobs"],
};
```

- `sync` runs a job as it's pushed, in the request: nothing to set up, a throw reaches whoever pushed it (after its `failed()`).
- `database` keeps jobs in the `jobs` table (`coven make:queue-table`, then `coven migrate`), to be run by a worker. A job is taken by one
  update that only holds if no one else has taken it, so any number of workers can run at once, each job one worker's. One taken
  longer ago than `retryAfter` seconds (its worker died) is ready again — set it higher than the longest job's `timeout`.
- `array` keeps jobs in memory, for tests.

**The worker**, `coven queue:work`, is a process of its own, run beside the server (and, in production, under a supervisor that restarts
it):

```
coven queue:work                       # the default connection's default queue
coven queue:work --queue=high,default  # the first queue first
coven queue:work --stop-when-empty     # for a cron job, or a deploy
coven queue:work --once --sleep=1 --tries=3 --max-jobs=1000 --max-time=3600
```

It runs jobs one at a time. A job that throws is released to be tried again after its `backoff`; after its last try it fails for good — kept in
`failed_jobs` with its error's stack, its `failed()` called — and `coven queue:failed` lists those, `queue:retry {id|uuid|all}` pushes them again,
`queue:forget {id}` and `queue:flush` delete them. A job taken more times than it has tries (its worker died with it) fails at once. SIGINT and
SIGTERM stop the worker after the job it's on, so a deploy never cuts a job short. **`coven queue:restart`** does the same to every worker, wherever
it runs: it writes a new value to the cache, which each worker reads when it starts, before each job and each time it wakes, and the one that finds it
changed stops (between jobs, never in one) and exits 0 — so a deploy runs `queue:restart` and the supervisor starts each worker again on the new code. It needs a
cache every worker shares, the `database` store; with `array` it only reaches this process, and says so. A job that runs past its `timeout` is counted a failure and
the worker goes on, but JavaScript can't stop what the job began, so give it a timeout it should never reach. What the worker does is logged
(`Log`) when the app has logging: `info` for a job done, `warning` for one to be tried again, `error` for one failed for good.

**Mail** is the first thing queued: `Mail.to(user).queue(mail)`, or `.queue(mail, 60)` after 60 seconds. The mail is *built when it's queued* —
its subject, text, HTML and links — and the job carries the finished message, so the worker sends it as it is and needs nothing of the
Mailable's class. It's tried three times, after 10 seconds and then 60; one that still fails is kept with the failed jobs. In a test,
`Mail.fake()` keeps queued mail apart from sent: `assertQueued(ResetPasswordMail, (mail, message) => …)`, `assertQueuedTimes()`,
`assertNotQueued()`, `assertNothingQueued()`.

**Your own jobs elsewhere** than `app/Jobs`: `registerJobs(app, [SendReminder])` in a provider's `register()`, as a package's provider does.
Two jobs with one name are an error: rename one, or give it a `static get jobName()`.

In a test, `Queue.fake()` keeps what's pushed instead:

```ts
const queue = Queue.fake();
// … a request that dispatches …
queue.assertPushed(SendReminder, (job, queueName) => job.invoice == 12 && queueName == "mail");
queue.assertPushedTimes(SendReminder, 1);
queue.assertNothingPushed();
```

## Events

`EventServiceProvider` gives an app Laravel's events: something happened, and what should follow is written elsewhere. An event is a plain
class carrying what happened; listeners are given it.

```ts
export default class InvitationAccepted {
  readonly organisation: number;
  readonly inviter: number | null;
  readonly user: number;

  constructor(organisation: number, inviter: number | null, user: number) { … }
}

await Event.dispatch(new InvitationAccepted(organisation.id, inviter.id, user.id));
```

An app says what listens to what in a provider of its own, as Laravel's `$listen`, registered with the others:

```ts
export default class AppEventServiceProvider extends EventServiceProvider {
  override listen(): ListenMap {
    return [[InvitationAccepted, [NotifyInviter, (event) => audit(event)]]];
  }
}
```

- **A listener** is a function, given the event; a class with a `handle(event)`, made for each event; or a **queued listener**. They're
  called in order, each awaited. One that returns `false` stops the ones after it; an error one throws stops them and reaches whoever dispatched.
  An event goes to the listeners of its class and of the classes it extends.
- **A queued listener** extends `QueuedListener<TEvent>`: it's pushed to the queue (it *is* a job, H28) with the event's data when the event is
  dispatched, and a worker calls its `handleEvent(data)` — with its tries and backoff, failing as a job does. It's given the event's *data*, its
  properties, not the event, since a worker makes it from JSON: keep ids and plain values in an event, not models (a `Date` is kept as itself), and
  find the rest in `handleEvent()`. It's found by the worker where jobs are (`app/Jobs`, or a folder in `queue.paths`; coven-project's are in
  `app/Listeners`) and takes no arguments to make.

  ```ts
  export default class NotifyInviter extends QueuedListener<InvitationAccepted> {
    async handleEvent({ inviter, user }: EventData<InvitationAccepted>) {
      await Notifications.send(await User.findOrFail(inviter), new InviteeJoined(…));
    }
  }
  ```
- In a test, `Event.fake()` keeps what's dispatched and calls no listener: `assertDispatched(InvitationAccepted, (event) => event.user == 7)`,
  `assertDispatchedTimes()`, `assertNotDispatched()`, `assertNothingDispatched()`; `restore()` puts the app's own dispatcher back.
- Model events (`creating`, `saved`…, H13) are the database's own and don't go through the dispatcher.

## Notifications

`NotificationServiceProvider` gives an app Laravel's notifications: something to tell a user, by the channels it names.

```ts
export default class InviteeJoined extends Notification {
  readonly name: string;
  readonly organisation: string;

  constructor(name: string, organisation: string) { super(); … }

  via() { return ["mail", "database"]; }

  toMail() {
    return new MailMessage().subject(`${this.name} joined ${this.organisation}`).greeting("Hello,").line(`${this.name} accepted your invitation.`).action("See the members", url);
  }

  toDatabase() { return { message: `${this.name} accepted your invitation.` }; }
}

await Notifications.send(user, new InviteeJoined("Ivy", "Mensah & Sons"));   // or an array of users
```

- **Who it's for** is any object with an `id` (a user, an organisation) and, to be mailed, an `email` (and a `name`); `routeNotificationForMail()` says
  where its mail goes instead.
- **`mail`** builds `toMail()` — a `MailMessage` written there (a Mailable whose builders are public), or a Mailable — *when the notification is sent*
  and queues the finished mail for a worker (H28), so what it says is what was true then; `queued = false` sends it in the request, `delay = 60` waits.
- **`database`** keeps what `toDatabase()` (or `toArray()`) gives, as JSON, in the `notifications` table (`coven make:notifications-table`, then
  `migrate`), at once. `Notifications.for(user)` reads them: `list({ page, perPage, unread })` (newest first, with the total and how many are unread),
  `unreadCount()`, `find(id)`, `markAsRead(id)`, `markAllAsRead()`, `delete(id)` — each only that user's own. `config("notifications")` can name another
  table or database connection.
- **`broadcast`** (H38) pushes `toBroadcast()` (else `toDatabase()` or `toArray()`) with the notification's `id` and class name, as the event `notification`, to the
  notifiable's private channel — `private-user.7`: its class's name lowercased, and its `id` — or the channels `broadcastOn(notifiable)` names; queued like mail
  unless `queued` is false. See [Broadcasting](#broadcasting).
- **Other channels:** `Notifications.extend("sms", { send(notifiable, notification) { … } })`, then `via()` can name it.
- In a test, `Notifications.fake()` keeps what's sent, with the channels it would have gone by, and sends nothing:
  `assertSentTo(user, InviteeJoined, (notification, channels) => …)`, `assertSentTimes()`, `assertNotSentTo()`, `assertNothingSent()`.

## Broadcasting

`BroadcastServiceProvider` pushes what happens in the app to the pages that are open, as Laravel's broadcasting does, over a WebSocket server of Coven's own: a
process of its own, `coven websockets:start`, which pages connect to (`/ws`, behind your reverse proxy, or Vite's while developing). The app and its queue
workers publish to it with a signed request; the server holds no sessions and reads no database.

```ts
// config/broadcasting.ts
export default {
  default: env("BROADCAST_CONNECTION", "null"),          // null pushes nothing; websockets, log, array
  connections: {
    websockets: { driver: "websockets", key: "ledger", port: env("BROADCAST_PORT", 7778), allowedOrigins: [env("FRONTEND_URL", "http://localhost:5173")] },
    array: { driver: "array" },
    null: { driver: "null" },
  },
  channels: "routes/channels.ts",
};

// routes/channels.ts: who may listen to a private channel (its name starts private-)
export default function(broadcast: BroadcastManager) {
  broadcast.channel("user.{id}", (user: User, id) => String(user.id) === id);
}

// routes/api.ts, in the `auth` group: the page asks here, with its session, to listen
Broadcast.routes();                                       // POST /broadcasting/auth → { auth: "key:signature" }

// anywhere: through the queue, so a slow or down socket server doesn't hold up what's being done
await Broadcast.event(["private-user.7", "orders"], "InvoicePaid", { id: 4 });

export default class InvoicePaid {                        // or an event that says where it goes: pushed whenever it's dispatched
  constructor(readonly invoice: number, readonly owner: number) {}
  broadcastOn() { return [`private-user.${this.owner}`]; }
  // broadcastAs() the name (the class's, otherwise); broadcastWith() what it carries (its properties, otherwise)
}
```

- **Channels:** public ones (`orders`) anyone connected may listen to; private ones (`private-…`) need the app's say, which is a signature of the socket's id and the
  channel (`HMAC-SHA256`), answered by `Broadcast.routes()` to a signed-in user the channel's authoriser accepts. No presence channels.
- **The secret** the server and the app share is the connection's `secret`, or one derived from `APP_KEY`. The app publishes with `POST /apps/events`, signed with it and
  stamped (five minutes of tolerance); `GET /health` says the server is up. `websockets:start --host --port` overrides the configuration.
- **The protocol** (JSON, `{ event, channel?, data }`): the server says `coven:connection_established` (the socket's id and the seconds it may be silent); the page sends
  `coven:subscribe` (`{ channel, auth? }`), `coven:unsubscribe` and `coven:ping`; what's pushed is its own event on its channel. A connection silent for twice the timeout is closed.
- `Broadcast.fake()` keeps what's pushed: `assertBroadcast("InvoicePaid")`, `assertBroadcastOn("private-user.7")`, `assertBroadcastTimes()`, `assertNothingBroadcast()`.
- Run `websockets:start` under a supervisor in production, with the reverse proxy passing `/ws` through as a WebSocket (`Upgrade`) and ending TLS.

## Behind a proxy

In production Coven sits behind a reverse proxy (nginx) that ends TLS. Say which proxies to believe, in `config/http.ts`:

```ts
export default {
  trustedProxies: env("TRUSTED_PROXIES", ""),     // "loopback", "10.0.0.5", "10.0.0.0/8", "loopback,10.0.0.5", or "*" — none by default
  maxBodyBytes: 1_048_576,
  uploads: { maxBytes: 20 * 1_048_576, memoryBytes: 1_048_576, maxFiles: 20 },   // a form with files: see Files
  timeouts: { headers: 66_000, request: 120_000, keepAlive: 65_000, shutdown: 25_000, maxHeaderBytes: 16_384 },   // milliseconds
};
```

- From a connection of a trusted proxy, `request.ip()` is the address in `X-Forwarded-For` **read from the right** — the one nearest the server that isn't itself a trusted proxy's: a client can add
  addresses to the left of the chain, never to the right, so it can't choose its own. `request.ips()` is the chain, `scheme()` and `secure()` follow `X-Forwarded-Proto`, `host()` and `origin()` `X-Forwarded-Host`
  (a "host" that isn't a hostname is left out). From any other connection those headers are the client's say, and ignored. **Without it, behind nginx, every client is 127.0.0.1** to the login throttle, the rate
  limiter and the log. `"*"` trusts every connection: only for a server nothing but its proxy can reach.
- The server's own limits: `keepAlive` is longer than the proxy's (nginx's is 60 s), so the proxy never reuses a connection as the server closes it. On SIGTERM `close()` stops listening, closes idle
  connections at once, gives the requests being answered `shutdown` milliseconds, then cuts them. Every value is checked when the app boots: a wrong one is an error naming it.
- `${APP_PORT}` and `${APP_PORT:-7777}` in `.env` values are filled in, as Laravel's: by the real environment's value, or an earlier one in the files, or the default, or nothing.

## Security headers and CORS

```ts
router.globalMiddleware(Cors, SecureHeaders);     // around everything, a refused or unmatched request too
```

`SecureHeaders` adds, unless the response set it already: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone,
geolocation, payment off), `Cross-Origin-Opener-Policy: same-origin`; a `Content-Security-Policy` if `config/security.ts` gives one (text, or directives `{ "default-src": ["'none'"] }`); and
`Strict-Transport-Security` **only on a request that came by HTTPS** (HSTS over HTTP means nothing, and a browser told so by a wrong one would be locked out). `headers.hsts: false`, or any header `false`, turns it off.

`Cors` allows no other origin until `config/cors.ts` lists it (`allowedOrigins`, `allowedOriginsPatterns`; `paths: ["api/*"]`, `allowedMethods`, `allowedHeaders`, `exposedHeaders`, `maxAge`,
`supportsCredentials`). It answers a preflight (204), gives back the request's own origin (never `*` with credentials: `"*"` with `supportsCredentials` is refused when the app boots, as it would let any site
act as the signed-in user), and sets `Vary: Origin`. A request with no `Origin` is untouched. A front end that shares the API's origin needs none of it.

## Health and the audit

```ts
export default { token: env("HEALTH_TOKEN", null), checks: { websockets: false }, thresholds: { workerAge: 120, scheduleAge: 180, backupAge: 93_600, queueBacklog: 300, failedJobs: 50 } };   // config/health.ts

Health.check("payments", async () => ({ status: "warn", message: "sandbox" }), { critical: false, timeout: 2000 });    // an app's own check
```

`HealthServiceProvider` adds two routes — **`GET /up`**: the process answers (a supervisor's or load balancer's liveness; nothing is run, so a database that's down doesn't have it restarted for nothing) — and **`GET /health`**:
the checks run together, each with its own time limit, and a report `{ status, checks, checkedAt }` — `fail` (**503**) if a *critical* check failed (the database, cache and storage are: without them it can't serve),
`degraded` (200) if anything else isn't ok (a worker gone quiet, a late backup), else `ok`. Anyone sees each check's status; the words — what is wrong, where — are for a caller with `HEALTH_TOKEN`
(`Authorization: Bearer …` or `X-Health-Token`, 16 characters or more, compared in constant time), or any caller while `APP_DEBUG`.

Built in, from what the app has: `database`, `cache` (a value written and read back), `storage` (writable), `queue` (the oldest waiting job, failed jobs), `worker` and `schedule` (they **report in** — `Heartbeat.beat()`
into the shared cache, at most every 15 seconds — and one silent for too long has stopped or hung, which "the supervisor says it's running" doesn't tell you; the scheduler's only where `routes/console.ts` is),
`websockets` (its `/health`), `backup` (`latest.json`). `config("health").checks` turns any off.

`coven health:check` runs them at a prompt (`--wait=60` tries again until healthy, for a deploy; `--strict` counts a warning; `--json`) and ends 1 if the app can't serve.

**`coven doctor`** is the other half: not whether the app is working but whether it's **set up to be run** — debug on, the tests' own `APP_KEY` (it knows it), a key that isn't 32 bytes, non-https URLs, a session cookie that isn't
Secure or sessions in memory, no trusted proxy behind https, `"*"` as proxies or CORS origins, an API listening on every interface behind a proxy, MySQL as root or with no password, migrations pending, the
cache, queue, mail or log being the development ones, debug-level logging, `.env` readable by other users, an unwritable `storage/`, no backup or a stale one. Each finding says what to do; it ends 1 on a failure
(`--strict`: on a warning). An app adds its own: `app.make(HealthManager).rule("payments", (app) => [{ rule: "payments", status: "warn", message: "sandbox keys" }])`.

## Backups

```ts
// config/backup.ts: where, and how many
export default { path: env("BACKUP_PATH", "storage/backups"), keep: env("BACKUP_KEEP", 14) };
// or by period, with the dumps encrypted:
// export default { retention: { daily: 7, weekly: 4, monthly: 12 }, encryptionKey: env("BACKUP_KEY") };
// routes/console.ts
schedule.command("backup:run").dailyAt("02:00").onOneServer().withoutOverlapping(180);
```

- **`coven backup:run`** dumps the database with `mysqldump` (installed with the MySQL client tools): `--single-transaction` (consistent while the app runs, no locks), routines, events, triggers, hex blobs, utf8mb4.
  It's compressed as it comes and written to a `.partial` file, **moved into place only when the program ended 0, the dump has its own closing line (one cut short lacks it) and the file reads back whole as
  gzip** — so a half-written file never has a good one's name. The newest `keep` of *this database's* dumps are kept; another's, or anything else in the folder, isn't touched. `latest.json` says how the last went (`health`
  reads it: a dump over 26 hours old, or one that failed, is a failing check).
- **`retention`** (in place of `keep`; both is an error) keeps the newest dump of each of the last `daily` days, `weekly` ISO weeks and `monthly` months that have one (UTC), and always the newest of all, as restic's `--keep-daily` does; `backup:clean --keep=N` is still a count.
- **`encryptionKey`** (`BACKUP_KEY`, 16 characters or more) encrypts each dump (AES-256-GCM, a key from scrypt, a salt and IV of its own): `….sql.gz.enc`. Old plain dumps stay in the same set, and which a file is comes from its name. `backup:restore` reads a whole encrypted dump through, its tag checked, before it feeds `mysql` a byte; a wrong key or a damaged file is said then. **A lost key can't be recovered and takes every encrypted dump with it**: keep it off the server the dumps are on.
- **The password is never on a command line** (where every user's `ps` shows it): it goes to the MySQL programs in a `0600` options file in a `0700` folder, removed when they're done. A program that takes
  longer than `timeout` (an hour) is killed, with whatever it started.
- `coven backup:list`, `backup:clean [--keep=7]`, and **`backup:restore [name] --force`**: loads a dump into the database, over what's there (a dump has `DROP TABLE` for each). It does nothing without `--force`,
  checks the file reads back whole first, and takes only a name a backup would have made — `../../etc/passwd` is no name. It was tried against a real MySQL: dropped, restored, every table, row, view and
  trigger back byte for byte.
- **They're on the same disk as the database.** Copy them off the machine (`rsync`, `rclone`): the guide in coven-project's `deploy/README.md` has the lines.

## Files: uploads and storage

`@coven-js/storage` keeps files, and `@coven-js/http` reads the ones a form sends. A form with files is `multipart/form-data` (`<form enctype="multipart/form-data">`, or `FormData` in the browser); JSON can't carry one.

```ts
// app/Http/Controllers/AvatarController.ts
const { avatar } = await request.validate({ avatar: "required|image|max:2048|dimensions:min_width=100,ratio=1" });   // max is in kilobytes

const path = await avatar.store("avatars");                   // `avatars/3f9a….png`: a random name; the extension is the one its bytes say
await user.update({ avatar_path: path });
```

- **Reading:** `request.file("avatar")` (an `UploadedFile` or null), `request.files("photos")`, `request.hasFile("avatar")`; files are also in `request.input()` and `request.all()`, so `request.validate()` and form requests judge them with the other fields. A field named `photos[]` is always a list (even of one file); a repeated name is a list as for any form. Text fields are held to `maxBodyBytes`, as any body.
- **A file is judged by its bytes, not by what the client says.** `file.type` (`image/png`), `file.extension()` and, for a picture, `file.width` and `file.height` are worked out from the file's own start (PNG, JPEG, GIF, WebP, BMP, HEIC, PDF, zip and Office files, plain text); the client's `Content-Type` and extension (`file.clientType`, `file.clientExtension()`) are kept only to look at. A script named `me.png` is `text/plain`, and `image` refuses it. `file.name` is the client's name with any folder removed: show it, but **never build a path from it** — `store()` names the file itself. Text files (CSV, Markdown, plain text) can't be told apart by content, so the client's extension says which; HTML and SVG are recognised and are **not** an `image` unless `image:allow_svg` (an SVG can carry script).
- **The rules** (size in kilobytes, as Laravel's): `file`; `image` (JPEG, PNG, GIF, BMP, WebP); `mimes:pdf,docx` (the extension of what the file really is, by its bytes); `mimetypes:application/pdf,image/*`; `extensions:jpg,png` (the extension of the name the client gave, as Laravel's — it says nothing of what the file is, so pair it with `mimes`); `dimensions:min_width=100,max_height=800,ratio=1` (or `width`, `height`, `min_height`, `max_width`, ratio as `3/2`); and `max`, `min`, `size`, `between` on a file are its size in KB. A validated `file` is an `UploadedFile` in the data's type.
- **Reading is streamed:** the body is read as it arrives, one part at a time. A file up to `uploads.memoryBytes` (1 MB) is held in memory; a larger one is written to a private temporary file (`uploads.tempPath`, by default `coven-uploads` in the system's temporary folder; mode 0600 in a 0700 folder), so a request holds at most `maxFiles × memoryBytes` however large the files are. **Temporary files are removed when the request has been answered**, however it ended, so keep a file (`store()`, `Storage.putFile()`) in the action that gets it: don't hand it to a queued job, hand the job the stored path. Limits (`config/http.ts`'s `uploads`): `maxBytes` the whole request (20 MB; 413 beyond it, by `Content-Length` or as it arrives), `maxFiles` (20; 413), and `maxBodyBytes` for the text fields. A malformed body (no final boundary, a part with no name) is 400.
- **What to know about the limits:** the body is read before middleware runs, so a visitor who isn't signed in can send a file up to `maxBytes` before `auth` refuses it: keep `maxBytes` as small as the biggest upload you accept. The server's `timeouts.request` (2 minutes) is also the longest an upload may take. Behind nginx, `client_max_body_size` (1m by default) refuses larger bodies first: set it to match (`client_max_body_size 20m;`). Put `uploads.tempPath` on the disk with room (not a RAM-backed `/tmp`) if files are large.

### Storage

`config/filesystems.ts` names the disks (a project made by `coven new` has it); the default is `local`, the folder `storage/app` — **private: nothing serves it**. A file is given back to a user only by a route of yours, after you've checked they may have it:

```ts
Route.get("/students/{student}/photo", async (request) => {
  const student = await Student.findOrFail(request.route("student"));

  await Gate.authorise("view", student);

  return Storage.download(student.photo_path, "photo.png", { inline: true });
});
```

- **`Storage`** is the default disk: `put(path, text | bytes | stream)`, `putFile(directory, file)`, `putFileAs(directory, file, name)`, `get`, `text`, `exists`, `missing`, `delete(...paths)`, `copy`, `move`, `size`, `lastModified`, `files(directory)`, `allFiles(directory)`, `deleteDirectory`, `download(path, name?, { type, inline })`; `Storage.disk("backups")` is another. An uploaded file's `store(directory, { disk })` and `storeAs(directory, name, { disk })` are `putFile` and `putFileAs`, through the disks of the request being answered. A file is copied to the disk as it's read (never held whole), and written to a temporary name and renamed, so it's never seen half written.
- **Paths are relative to the disk and checked:** a leading slash, `.` or `..`, a backslash or a control character is a `StorageError` (`unsafe_path`), and a symbolic link that leads out of the disk is refused, so a path that was built from something a user sent can't reach outside it. (`putFile` makes the name itself, so it needn't be.) A file that isn't there is a `StorageError` (`not_found`).
- **Disks and drivers:** `local` (`{ driver: "local", root: "storage/app" }`, relative to the app), `s3` (`{ driver: "s3", bucket, region, key, secret, endpoint?, root? }`: AWS S3, or MinIO, Cloudflare R2, Spaces and the like with an `endpoint`; requests signed by the driver, large uploads in parts, failures tried again, a refusal a `StorageError` with the code `failed`) and `memory`. Another driver is `Storage.extend("name", (settings, name) => driver)`, a class with the methods of the `Filesystem` interface; a disk's configuration then names it, and no code that uses `Storage` changes. **Not built:** a "public" disk (`storage:link`, files served by the web server), and responses streamed from a disk (`Storage.download()` reads the file whole).
- **Tests:** `const disk = Storage.fake()` puts memory in place of the disk, and `await disk.assertExists(path)` / `assertMissing(path)` look at it; `UploadedFile.fake("notes.txt", "text")` and `UploadedFile.fakeImage("me.png", 200, 100)` make files, and `client.postMultipart("/avatar", { avatar: UploadedFile.fakeImage("me.png", 200, 200), title: "Mine" })` sends them as a browser would.
- **Register** `StorageServiceProvider` (`coven new` does). The server's backups (`rsync`) should include `storage/app`: it holds what users uploaded, which the database doesn't.

## CSV and Excel

`@coven-js/spreadsheets` writes the files accountants ask for, with nothing installed. A download from a route is `Response.download(content, "name.ext")`: its type from the extension,
the name in ASCII and in UTF-8, shown as a download, not kept by shared caches.

```ts
import { Csv, Response, Workbook } from "@coven-js/coven";

// CSV
const csv = Csv.table({
  columns: [{ header: "Number", key: "number" }, { header: "Total", value: (invoice) => invoice.total / 100 }],
  rows: invoices,                                  // any iterable
}, { bom: true });                                 // so Excel reads UTF-8
return Response.download(csv, "invoices.csv");

// Excel
const book = new Workbook({ creator: "Ledger", title: "Invoices" });
book.sheet("Invoices")
  .columns([
    { header: "Number", key: "number" },                                       // "auto" width, bold heading, frozen
    { header: "Issued", key: "issued", format: "date" },
    { header: "Total (GHS)", key: "total", format: "money", style: { align: "right" } },
  ], { filter: true, headerStyle: { fill: "1F4E79", colour: "FFFFFF", bold: true } })
  .rows(invoices)                                  // each a record by the columns' keys, or an array
  .row(["Total", null, { formula: "SUM(C2:C99)", result: 4210 }], { bold: true, border: { top: "thin" } });
return Response.download(book.toBuffer(), "invoices.xlsx");

Workbook.table(invoices, columns, { sheet: "Invoices" });   // the same, for a table
```

- **CSV** is RFC 4180: CRLF lines, a field quoted when it holds the delimiter, a quote, a line break or edge spaces. `{ delimiter: ";", eol, quote: "all", bom: true }`. `Csv.parse(text)`
  reads it back. **Text that starts with `=`, `+`, `-` or `@` is written with a leading quote mark** — a customer named `=HYPERLINK(…)` would otherwise run as a formula in Excel (CSV injection) — unless
  `guardFormulas: false`; a number as text (`-12.5`) is left alone.
- **A cell** is text, a number, a bigint, a boolean, a date (Excel's serial number, formatted as a date, or a date and time if it has one), `{ formula: "SUM(B2:B9)", result }` (Excel works it
  out; `result` is what a viewer that doesn't shows), `null`, or `{ value, style }`. A number Excel can't hold (NaN, Infinity), a date before 1900 and text over 32,767 characters are errors naming the cell.
- **A style** — `bold`, `italic`, `underline`, `strike`, `size`, `font`, `colour`, `fill`, `align` (`left`, `centre`, `right`, `justify`), `vertical`, `wrap`, `indent`, `border` (a line for all sides, or
  `{ top, right, bottom, left }`, each `thin`, `medium`, `thick`, `dashed`, `dotted`, `double`, `hair`, or `{ style, colour }`), `format` — is kept once and shared by the cells that ask for it.
  Formats are Excel's codes (`#,##0.00`, `0.0%`, `yyyy-mm-dd`) or names: `text`, `integer`, `number`, `money`, `percent`, `date`, `datetime`, `time`. Colours are `RRGGBB`.
- **A sheet**: `row()`, `rows()`, `set("B2", value, style)`, `columns()` (headings, widths in characters or `"auto"`, formats, styles), `merge("A1:D1")`, `freeze({ rows, columns })`, `filter("A1:F1")`, `width()`,
  `height()`, `print({ orientation, fitToWidth, paper })`; `workbook.sheet(name, { tabColour, gridlines, zoom })` — names are up to 31 characters, none of `: \ / ? * [ ]`, each its own.
- Money is stored in minor units; divide by 100 (or the currency's) for a cell and give it the `money` format, or the sums in the sheet are 100 times too big.

## PDF

`@coven-js/pdf` makes PDF documents, with nothing installed, in two ways that mix in one document: a builder, and HTML with CSS. Both are laid out on pages the same way: blocks one under another,
margins collapsing, text broken into lines, boxes that continue on each page they run onto, tables with their heading rows set again at the top of each page.

```ts
import { Pdf, Response } from "@coven-js/coven";

const pdf = Pdf.document({ size: "A4", margin: 48, title: "Invoice INV-0001", author: "Ledger" })
  .header("Mensah & Sons Trading")
  .footer("Page {page} of {pages}")
  .heading("Invoice INV-0001")
  .paragraph(["Billed to ", { text: "Accra Wholesale", bold: true }, ", due 2 Dec 2026."])
  .table({
    columns: [{ header: "Item", key: "item" }, { header: "Qty", key: "qty", width: 50 }, { header: "Total", key: "total", width: 90, format: (v) => (v as number).toFixed(2) }],
    rows: lines, zebra: true,                      // numbers are right-aligned, heading too; the heading repeats on each page
  })
  .list(["Payment within 30 days", ["Questions: ", { text: "accounts@mensah.test", link: "mailto:accounts@mensah.test" }]])
  .box({ padding: 8, background: "#FFF2CC", border: { width: 1, colour: "#BF9000" } }, (note) => note.text("Thank you."))
  .image(logoPng, { width: 80 });                  // JPEG or PNG: bytes or a path
return Response.download(pdf.toBuffer(), "INV-0001.pdf");

// or from HTML and CSS
return Response.download(Pdf.html(template, { author: "Ledger" }).toBuffer(), "INV-0001.pdf");
```

- **The builder:** `heading(text, level)`, `text(text, options)` (a `"\n"` is a line break), `paragraph(runs, options)` (runs: text, or `{ text, bold, italic, underline, strike, size, colour, font, link }`),
  `list(items, { ordered, start })`, `table({ columns, rows, header, grid, headerFill, headerColour, zebra, padding, size, width })`, `rule()`, `space(points)`, `image(bytes or path, { width, height, align })`,
  `box({ padding, margin, background, border, width, align }, build)`, `pageBreak()`, `header()`, `footer()` (`{page}` and `{pages}`, or a function of them), `html(markup, options)`. Sizes are points (72 to the
  inch); paper is `A3`, `A4`, `A5`, `B5`, `letter`, `legal` or `[width, height]`, `orientation: "landscape"`. Colours are `#rgb`, `#rrggbb`, `rgb(r, g, b)` or a name.
- **Fonts.** Helvetica, Times and Courier (each with bold, italic and bold italic) are in every viewer and cost nothing in the file; `font: "Arial"` and `"sans-serif"` are Helvetica, `"Times New Roman"` and
  `"serif"` Times, `"Courier New"` and `"monospace"` Courier. They're set in WinAnsi: Western European letters, usual punctuation, `€`. **For anything else — ɛ, ɔ, ŋ and the other Akan and Ewe letters, other
  scripts — register a TrueType font file (`.ttf`, or a face of a `.ttc`; not OpenType with PostScript outlines) and Coven embeds the glyphs the document uses:**

  ```ts
  pdf.registerFont("Noto Sans", { regular: "fonts/NotoSans-Regular.ttf", bold: "fonts/NotoSans-Bold.ttf" }, { fallback: true });
  ```

  `fallback: true` makes it the face for any character the face asked for lacks, in the same line; without it, a character no face has is a `?`. A variant not given is the regular face, not an imitation.
  Coven ships no font files: licensing them is the app's. Text can still be searched and copied.
- **HTML and CSS:** `Pdf.html(markup, options)` (or `document.html(markup, options)`) — `options` are the document's and `{ fontSize (12), font, colour, css, resolveImage, resolveFont }`. On a document with
  nothing in it, `@page { size: A4 landscape; margin: 15mm }` sets the paper and margins (unless the document was given them) and `<title>` the title.

  | Read | |
  | --- | --- |
  | **HTML** | tolerantly: any case, unclosed `p`, `li`, `td`, `tr`, entities, comments, `<style>`, `style=""`; `div`, `p`, `h1`–`h6`, `span`, `a`, `b`/`strong`, `i`/`em`, `u`, `s`/`del`, `small`, `big`, `code`, `pre`, `blockquote`, `br`, `hr`, `ul`/`ol`/`li` (`start`, `value`, `type`), `dl`, `table` with `thead`/`tbody`/`tfoot`, `tr`, `th`/`td` (`colspan`, `rowspan`), `caption`, `img`, `center`, `font`; the old attributes `align`, `valign`, `bgcolor`, `width`, `height`, `border`, `cellpadding` |
  | **Selectors** | type, `*`, `.class`, `#id`, `[attr]`, `[attr=v]` (`^=`, `$=`, `*=`, `~=`), `:first-child`, `:last-child`, `:only-child`, `:nth-child(odd, even, 2n+1, 3)`, `:not()`, descendant, `>`, `+`, `~`, comma lists; specificity, source order, `!important`, `style=""` |
  | **At-rules** | `@media print` and `all` (screen and width queries are left out), `@page` (`size`, `margin`), `@font-face` (`font-family`, `font-weight`, `font-style`, `src: url()` — TrueType only, see below) |
  | **Properties** | `color`, `background(-color)`, `font` (+ `-family`, `-size`, `-weight`, `-style`), `line-height`, `text-align`, `text-indent`, `text-transform`, `text-decoration`, `white-space` (`pre` and `pre-wrap` keep spaces and breaks; lines still wrap), `margin`, `padding`, `border` (+ sides, width, style, colour), `width`, `max-width`, `height` (a minimum), `border-collapse`, `vertical-align` in cells, `list-style(-type)`, `display` (`none`, `block`, `inline`, `inline-block`, `list-item`, `table*`, `flex`, `grid`), `page-break-before/after/inside`, `break-before/after/inside` |
  | **Flex, grid, float** | `display: flex` rows (`flex`, `flex-grow`, `flex-basis`, `flex-direction: row`/`row-reverse`, `justify-content`, `align-items`, `align-self`, `gap`); `display: grid` with `grid-template-columns` (lengths, `%`, `fr`, `auto`, `repeat(n, …)`, `minmax()`), `gap`/`row-gap`/`column-gap`, `grid-column: span n`; `float: left`/`right` |
  | **Units** | `px` (3/4 pt), `pt`, `pc`, `in`, `cm`, `mm`, `em`, `rem`, `%`, and the font-size keywords |

  **Not a browser, and says so:** no `position`, transforms, shadows, rounded corners, gradients, pseudo-elements (`::before`), CSS variables or `calc()`, scripts, forms, SVG. Layout is boxes, tables, and
  three approximations of the modern kind, all built on table rows — so a row stays whole on a page if it fits one:
  - **`display: flex`** is a row. Items are as wide as what's in them (or their `width` or `flex-basis`), room over is shared by `flex-grow` (`flex: 1` items come out equal), or placed by `justify-content`,
    `gap` is between them, and they stretch to the row's height (their backgrounds and borders too) unless `align-items` or `align-self` says otherwise. `flex-direction: column` is stacked blocks.
    **No `flex-wrap`**: the items stay in one row, shrunk to their longest word, and no `order`. (Before H58 a flex row gave its surplus to the items; now it stays empty, as in a browser — use
    `justify-content: space-between` or `flex: 1` for the old look.)
  - **`display: grid`** needs `grid-template-columns` (otherwise it's stacked blocks). Items are placed a row at a time, a `grid-column: span n` taking n tracks; `1fr` columns are equal whatever is in them.
    No `grid-template-areas`, named lines, `auto-fill`/`auto-fit`, `grid-row` or explicit placement, and rows are as tall as their tallest item.
  - **`float: left`/`right`** is a row too: the floats, then the next block (or run of text) beside them, taking what they leave, and what comes after starts below the tallest. **Text doesn't run round
    a float or under it, and `clear` is ignored.** It suits a logo beside a heading, or a date at the right of a line.
  - `inline-block` is inline text; a `rowspan` is the spanned cell and empty ones under it. Anything it doesn't read is left out, not an error; each of the above is tested not to throw.
- **Fonts in HTML are never fetched or read from disk either:** `@font-face { font-family: "Akan"; src: url(akan.ttf) }` registers a family, for text that names it (`font-family: Akan, Helvetica`), when the
  `src` is a `data:` address or the app's `resolveFont(src)` gives its bytes or a path (or `null`: the next `src` is tried, and then the text is set in the next family). A `bold` or `italic` face is the
  family's own; a family the app has already registered with `registerFont()` keeps its font. **TrueType only** (`.ttf`): WOFF, WOFF2 and OpenType/CFF are skipped, so
  give a `.ttf`. Coven ships no fonts, and a family with only a regular face isn't made bold by imitation. A template with user content can't make the PDF read `/etc/passwd`.
- **Pictures in HTML are never fetched or read from disk:** `<img src>` takes a `data:` address, and for any other `src` only what the app's `resolveImage(src)` returns — bytes, a path, or `null` (the
  `alt` text shows instead). A template with user content can't make the PDF read `/etc/passwd`. JPEG goes in as it is; PNG as pixels (grey, colour, palette, alpha, 1–16 bits; not interlaced).
- Not done: forms, encryption, bookmarks, PDF/A, accessibility tags, text shaping (Arabic and Indic scripts), right-to-left, kerning, OpenType/CFF fonts, GIF and WebP.

## Scheduling

`ScheduleServiceProvider` gives an app Laravel's task scheduler: what it does on its own, and when, written in one place,
`routes/console.ts` (`schedule.path` in the configuration says another file):

```ts
export default function(schedule: Schedule) {
  schedule.command("invoices:remind --dry-run").dailyAt("08:00").weekdays();   // a console command, as typed
  schedule.job(new PruneInvitations()).hourly();                                // pushed to the queue
  schedule.call(() => tidy()).name("tidy").everyFiveMinutes().withoutOverlapping();   // a function
}
```

**When.** A task's schedule is a cron expression, which the frequency methods write: `everyMinute()`, `everyFiveMinutes()`,
`hourly()`, `hourlyAt(15)`, `daily()`, `dailyAt("13:30")`, `twiceDaily(1, 13)`, `weekly()`, `weeklyOn("friday", "8:15")`, `monthly()`,
`monthlyOn(15, "6:00")`, `quarterly()`, `yearly()`, or `cron("*/10 8-17 * * mon-fri")` itself (five fields; ranges, steps and
names; a day of the month and a day of the week both given match either, as cron's do). `at("8:30")`, `weekdays()`, `weekends()`,
`mondays()` … `sundays()` and `days(1, 3)` change a part and keep the rest, so `weekly().at("8:30").fridays()` is Fridays at 8:30.
It can be narrowed by `between("8:00", "17:00")` (the end included; one that ends before it starts runs through midnight),
`unlessBetween()`, `environments("production")`, and `when(() => …)` and `skip(() => …)`, which may be async.

**Time zones.** Times are in `config("schedule.timezone")`, else `config("app.timezone")`, else UTC; a task says its own with
`timezone("Africa/Accra")`.

**Running it.** `coven schedule:run` runs the tasks due this minute and ends; a cron entry calls it every minute —
`* * * * * cd /path/to/app && node coven schedule:run >> /dev/null 2>&1`. `coven schedule:work` does that itself at the start of each minute,
as a process of its own like `queue:work` (for development, or a server under a supervisor): a minute's tasks don't hold up the next
minute's, and SIGINT and SIGTERM end it once the tasks running have. `coven schedule:list` shows each task, its expression and when it's next due
by it. `schedule:run --at=2026-11-29T08:00:00Z` runs what would be due then.

**What happens.** The tasks due run all at once, each on its own: one that fails (a command that ends with a code but 0 counts) is reported,
the others go on, and `schedule:run` exits 1. A command runs through the console, a job is pushed to the queue (a worker runs it),
a function is called by the process running the schedule. What happens is logged (`Log`) when the app has logging.
`withoutOverlapping(minutes = 1440)` takes a lock in the cache before the task starts and skips it if one's held — a run from before, or from
another process — and frees it when the task ends however it ends; the lock lapses after `minutes` if its process died with it. It needs a cache every
process shares, so the `database` store, not `array`; a closure needs a `name()` for it.
**`onOneServer()`** is for an app that runs on several servers, each with the schedule running (a cron entry or `schedule:work` on each): the minute a
task is due, the runner that first takes a lock in the shared cache for it runs it and the others skip it — "Skipping: name (another server has it)" — whichever
server that is, so there's no leader to keep up. It needs the servers' clocks to agree to the minute (the lock is for the minute), the `database` cache they
share, and a `name()` for a closure; `schedule:list` marks it "one server". The lock is kept an hour, so a task that fails isn't tried again by another server
in the same minute. `before()`, `after()`, `onSuccess()` and
`onFailure(error => …)` run around a task.

## Logging

`LogServiceProvider` gives an app Laravel's logging: the `Log` facade, channels from `config/logging.ts`, and the eight levels
of PSR-3 as methods, `emergency` the most serious and `debug` the least.

```ts
Log.info("Invoice issued", { invoice: 12 });
Log.error("The confirmation mail wasn't sent", { user: user.id, exception: error });
Log.error(error);                       // an error as the message: its message, and itself as the exception
Log.channel("single").warning("…");     // a channel by name
Log.stack(["daily", "stderr"]).error("…");
```

A record is written as Laravel's line — the time in UTC, the app's environment, the level, the message, the context as JSON —
and an `exception` in the context isn't in the JSON but written after it with its stack, and what caused it (`Caused by:`):

```
[2026-11-29 04:50:07] production.ERROR: The confirmation mail wasn't sent {"user":7}
Error: Couldn't connect to smtp.example.com:587: connect ECONNREFUSED …
    at SmtpConnection.open (…)
Caused by: Error: connect ECONNREFUSED …
```

A line break in a message is written as `\n`, so what someone typed can't pass for lines of its own. Don't log secrets: nothing is
removed from the context for you.

`config/logging.ts` names the channels, as Laravel's:

```ts
export default {
  default: env("LOG_CHANNEL", "stack"),
  channels: {
    stack: { driver: "stack", channels: ["daily", "stderr"] },
    daily: { driver: "daily", path: "storage/logs/coven.log", days: 14, level: env("LOG_LEVEL", "debug") },
    single: { driver: "single", path: "storage/logs/coven.log" },
    stderr: { driver: "stderr" },
    array: { driver: "array" },      // kept in memory, for tests
    null: { driver: "null" },
  },
};
```

- `stack` writes to the channels it names, each by its own `level`; `single` to one file; `daily` to a file for each day,
  `storage/logs/coven-2026-11-29.log` (UTC), removing those more than `days` old when a day's first record is written; `stderr` to the
  console; `array` keeps records for a test to read (`Log.channel().records`); `null` drops them. A path is from the app's base
  path. `level` is the least serious a channel writes (`debug`, everything, unless it says).
- Files are written as it's logged, synchronously, so a crash loses nothing and lines are in order. A destination that fails
  (a full disk) is written about on the console and never thrown: logging can't be what breaks a request.
- **Errors an app doesn't handle** are logged by the default error handler to the app's log as `error` records, with the
  request's `method` and `path` (never its query, which may hold a token), once `LogServiceProvider` is registered;
  without it they're written to the console. One bound to `ErrorHandler` says where its own go: `new ErrorHandler({ log })`.
- **What nothing caught** — an unhandled promise rejection, an uncaught exception — is written as `critical`, with its stack, by
  `Log.handleUncaught()`, called where the process starts (`server.ts`, `coven.ts`), and then the process ends with code 1, for a supervisor to
  start it again clean: after one the process may be in a state no one meant, and Node ends it anyway unless something's listening, so this
  puts the reason in the log first. It gives back a way to take its handlers off.
- **A line for each request** (H34), once it's been answered, if `config/logging.ts` has `requests: { enabled: true }`:

  ```
  [2026-11-29 07:49:16] production.INFO: POST /api/login 200 198ms {"request":"60eba27a9e7e","ip":"127.0.0.1"}
  [2026-11-29 07:49:16] production.NOTICE: GET /api/nowhere 404 1ms {"request":"27ca2230b570","ip":"127.0.0.1"}
  ```

  `info` for a success or a redirect, `notice` for a refusal (4xx), `error` for a failure (5xx), and `warning` for one that took `slow` milliseconds or
  more. Never the query string, which may hold a token. `except` leaves paths out — exact, or ending in `*` for a prefix (`"/api/csrf-cookie"`, a health
  check). **Every request has an id**, in the line, in the response as `X-Request-Id`, and on the record of any error it caused, so a user's "it
  failed" and its stack are found together: the id the request came with (from a proxy or a client, if it's up to 64 letters, digits, `.`, `_` or `-`)
  or one made for it (`request.id`). Without a `LogServiceProvider` there's nowhere to write, and nothing is.
- In a test, `Log.fake()` keeps what's logged instead:

```ts
const log = Log.fake();
// … a request that logs …
log.assertLogged("error", (record) => record.context["user"] === 7);
log.assertLoggedTimes("error", 1);
log.assertNothingLogged();
```

## Signed URLs

The app's key (`config("app.key")`, from APP_KEY, which `coven key:generate` sets) signs URLs, as Laravel's:

```ts
Route.get("/verify-email/{id}/{hash}", [VerifyEmailController, "show"])
  .name("verification.verify")
  .middleware("signed");

URL.temporarySignedRoute("verification.verify", 60, { id: 4, hash });   // /verify-email/4/…?expires=…&signature=…
URL.signedRoute("unsubscribe", { id: 4 });                              // for good
URL.hasValidSignature(request);
```

Paths are paths unless they're told to be absolute — the app's own address (`app.url`, from APP_URL) in front — which
is what a link in an email or a file needs:

```ts
URL.route("invoices.show", { invoice: 12 });                  // "/invoices/12"
URL.route("invoices.show", { invoice: 12 }, true);            // "https://school.test/invoices/12"
URL.to("/exports/today.pdf", { format: "a4", ids: [1, 2] });  // "https://school.test/exports/today.pdf?format=a4&ids=1&ids=2"
URL.frontend("/reset-password/abc", { email });               // the front end's (`app.frontendUrl`, FRONTEND_URL)
URL.signed("/downloads/9", { disk: "s3" }, true);             // any path of the app's, its query signed with it
URL.temporarySigned("/downloads/9", 30, {}, true);            // …until 30 minutes from now, or a Date
URL.signedRoute("unsubscribe", { id: 4 }, true);              // absolute and signed
```

`url()` and `route()` are the helpers, as Laravel's: `url("/exports/today.pdf")` is `URL.to()`, `url()` alone is the `URL`
facade, and `route("invoices.show", { invoice: 12 })` is absolute unless it's given `false` — unlike `URL.route()`, which
gives a path unless it's given `true`.

The signature is an HMAC of the path and the query — not the host, Laravel's `signed:relative` — so it checks
however the request arrives. `signed` answers 403, "Invalid signature.", to one changed or expired.

## Password resets

`Password`, Laravel's password broker, makes a token for a user, which the app mails them in a link, and resets
their password when the token comes back:

```ts
const status = await Password.sendResetLink({ email }, (user, token) =>
  Mail.to(user).send(new ResetPasswordMail(`${frontend}/reset-password?token=${token}&email=${user.email}`)));

const status = await Password.reset({ email, token, password }, async (user, password) => {
  await user.update({ password: await Hash.make(password) });
});

Password.messages[status];   // "Your password has been reset." and Laravel's other words
```

Tokens last 60 minutes, one an email, another refused within 60 seconds (`config/auth.ts`'s `passwords`); the
table keeps only each token's SHA-256 (`password_reset_tokens`: `email`, `token`, `created_at`). A reset password
signs the user's other sessions out.

## Tests

`@coven-js/testing` (a dev dependency) gives HTTP tests as Laravel's, on Node's own test runner: each test file
serves the app on a free port, makes requests of it, and asserts on the responses.

A file the app sends (a PDF, a workbook) is read back with `response.bytes()`: its own bytes, where `response.body` is only their text.

```ts
import { after, test } from "node:test";
import { createTestClient } from "@coven-js/testing";
import { createApp } from "../../bootstrap/app.ts";

const client = await createTestClient(createApp());

after(() => client.close());

test("an email is required", async () => {
  (await client.postJson("/api/forgot-password", {}))
    .assertUnprocessable()
    .assertJsonValidationErrors({ email: "required" });
});
```

- Requests: `get()`, `head()`, `post()`, `put()`, `patch()`, `delete()` send a form's fields;
  `getJson()`, `postJson()`, `putJson()`, `patchJson()`, `deleteJson()` send JSON and ask for it.
  `withHeaders()` adds headers to every request after; each also takes `{ headers }`. Redirects aren't
  followed.
- Assertions, each giving the response back: `assertStatus()`, `assertOk()`, `assertCreated()`,
  `assertAccepted()`, `assertNoContent()`, `assertBadRequest()`, `assertUnauthorised()`, `assertForbidden()`,
  `assertNotFound()`, `assertMethodNotAllowed()`, `assertConflict()`, `assertUnprocessable()`,
  `assertSuccessful()`, `assertServerError()`; `assertHeader()`, `assertHeaderMissing()`, `assertRedirect()`;
  `assertSee()`, `assertDontSee()`; `assertJson()` (what's expected among what's there), `assertExactJson()`,
  `assertJsonPath()` (a value or a check), `assertJsonMissingPath()`, `assertJsonCount()`,
  `assertJsonStructure()`, `assertJsonValidationErrors()`, `assertJsonMissingValidationErrors()`. A failure is
  node:assert's `AssertionError`, showing the response.
- Cookies: the client keeps those responses set, as a browser does, and sends them back — so a test that signs
  in stays signed in — copying XSRF-TOKEN into X-XSRF-TOKEN, as axios does; `withCookie()`, `withCookies()`,
  `withoutCookies()`, `cookies()`. `assertCookie()`, `assertCookieExpired()`, `assertCookieMissing()` and
  `response.cookie(name)` check what a response set.
- `response.json("errors.email.0")`, `response.text()`, `status` and `headers` read it; `client.app` is the
  app, to swap a binding for a test: `client.app.instance(Mailer, fakeMailer)`.

### Tests with the database

`useDatabase(app)` runs each of a test file's tests in a transaction rolled back after it, as Laravel's
`RefreshDatabase`: every query the app makes joins it, a request's handler's too, and a transaction the app
starts is a savepoint inside it. The test database's tables are made first, once, by `coven migrate:fresh`, and
the files run one at a time:

```json
"pretest": "APP_ENV=testing node coven.ts migrate:fresh",
"test": "APP_ENV=testing node --test --test-concurrency=1 \"tests/**/*.test.ts\""
```

with `.env.testing` naming the test database (`DB_DATABASE=coven_ledger_testing`), over `.env`'s other settings.

```ts
import { test } from "node:test";
import { createTestClient, useDatabase } from "@coven-js/testing";

const client = await createTestClient(createApp());
useDatabase(client.app);

test("an organisation's members", async () => {
  const organisation = await OrganisationFactory.new().create();
  await organisation.related("members").attach(await UserFactory.new().create(), { role: "owner" });
  (await client.getJson(`/api/organisations/${organisation.id}/members`)).assertJsonCount(1, "members");
});                                   // nothing it wrote is left
```

### Factories

A factory makes models for tests and seeders, as Laravel's. `definition()` is typed by what the model's
`create()` takes, so a column it can't leave out is a type error.

```ts
// database/factories/UserFactory.ts
import { Factory, Hash } from "@coven-js/coven";
import User from "#app/Models/User";

const password = await Hash.make("password");   // hashed once, for every user it makes

export default class UserFactory extends Factory.for(User) {
  definition() {
    return { name: `User ${this.index}`, email: `user${this.index}@ledger.test`, email_verified_at: new Date(), password };
  }

  unverified() {
    return this.state({ email_verified_at: null });
  }
}
```

```ts
const ama = await UserFactory.new().create({ name: "Ama" });            // a User, saved
const users = await UserFactory.new().count(3).unverified().create();   // a Collection<User>
const draft = UserFactory.new().make();                                 // not saved
UserFactory.new().sequence({ name: "Ama" }, { name: "Kofi" }).count(4);  // states in turn
```

`this.index` counts the factory's models, for unique values; `afterCreating()` runs after each is saved.

## Hashing passwords

`Hash` hashes passwords with scrypt, Node's own: `await Hash.make(password)`, `await Hash.check(password,
hash)`, and `Hash.needsRehash(hash)` once `Hash.configure({ cost })` has changed the cost.

`Hash.configure({ driver: "argon2id" })` makes new hashes with argon2id (Node 24.7 or newer; OWASP's smallest settings, `memory: 19456` KiB, `passes: 2`, changeable) in the standard `$argon2id$v=19$…` form. A scrypt hash still checks, and `needsRehash()` is true for it, so `Auth.attempt()` rewrites it as argon2id the next time its user signs in; the other way round too. On an older Node, `configure()` says so and scrypt stays.

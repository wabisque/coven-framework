# Testing

Tests are in `tests/`, run by Node's own test runner (`node:test`). There's nothing to install.

```sh
npm test                                   # everything
APP_ENV=testing node --test tests/Feature/Students.test.ts    # one file
```

`npm test` first runs `migrate:fresh` on a **separate testing database** (`APP_ENV=testing` makes it `<your database>_testing`), then your tests. Your development data is never touched. Create the testing database once (`CREATE DATABASE school_demo_testing;`).

## The shape of a test

`node coven make:test Students` writes `tests/Feature/Students.test.ts` with this setup and one test that passes as it is (`GET /up`); `--unit` writes `tests/Unit/Students.test.ts`, with nothing of the app started. `npm test` finds both. This is the Students test, trimmed:

```ts
import { after, beforeEach, test } from "node:test";
import { createTestClient, useDatabase } from "@coven-js/testing";
import { createApp } from "#bootstrap/app";
import StudentFactory from "#database/factories/StudentFactory";
import UserFactory from "#database/factories/UserFactory";

const app = createApp();
const client = await createTestClient(app);     // starts the app on a spare port, with a cookie jar like a browser's

useDatabase(app);                               // every test runs in a transaction that's rolled back
beforeEach(async () => {
  await client.withoutCookies().getJson("/api/csrf-cookie");     // as a front end does first
  await UserFactory.new().create({ email: "teacher@example.test" });
  (await client.postJson("/api/login", { email: "teacher@example.test", password: "password" })).assertOk();
});
after(() => client.close());

test("the list can be filtered by grade", async () => {
  await StudentFactory.new().create({ grade: 3 });
  await StudentFactory.new().create({ grade: 4 });

  (await client.getJson("/api/students?grade=3")).assertOk().assertJsonCount(1, "data");
});
```

- `createTestClient(app)` makes real HTTP requests to your real app: routes, middleware, validation, the lot.
- `useDatabase(app)` begins a transaction before each test and rolls it back after. **Tests can't leak into each other**, and they're fast because nothing is really saved.
- The client **keeps cookies** between requests, as a browser does, and, as axios does, copies the `XSRF-TOKEN` cookie into `X-XSRF-TOKEN`. That's why one `getJson("/api/csrf-cookie")` is enough for CSRF, and why *one request signs in and the next is signed in*.
- Keep tests in a file in series (`--test-concurrency=1`, already in `npm test`): they share one database.

## Sending requests

```ts
await client.getJson("/api/students");
await client.postJson("/api/students", { first_name: "Ama", … });
await client.putJson(path, data);   await client.patchJson(path, data);   await client.deleteJson(path);
await client.post("/form", { a: "1" });          // form-encoded, for non-JSON routes
await client.getJson("/api/me", { headers: { authorization: `Bearer ${token}` } });   // headers for this one call
```

Between requests: `client.withoutCookies()` is a browser with its cookies cleared (**signed out**); `client.withCookie(name, value)`; `client.cookies()`.

> **Mistake:** `client.withHeaders({ authorization: … })` stays for **every request after it, in every later test** (the client is shared by the file). For one call, use `{ headers }`; or put the call that sets it in `beforeEach`.

## Checking the response

Each returns the response, so they chain:

```ts
(await client.postJson("/api/students", body))
  .assertCreated()                                   // 201
  .assertJsonPath("full_name", "Ama Owusu")          // a value, by path: "data.0.full_name"
  .assertJson({ grade: 3 })                          // contains these keys and values
  .assertJsonStructure(["id", "full_name", "email"]) // has these keys
  .assertJsonCount(3, "data")                        // an array's length
  .assertJsonMissingPath("password");
```

| Status | Validation | Others |
|---|---|---|
| `assertOk()` 200, `assertCreated()` 201, `assertNoContent()` 204 | `assertUnprocessable()` 422 | `assertHeader`, `assertCookie`, `assertRedirect` |
| `assertUnauthorised()` 401, `assertForbidden()` 403, `assertNotFound()` 404 | `assertJsonValidationErrors(["first_name", "grade"])` | `assertSee("text")`, `assertDontSee` |
| `assertConflict()` 409, `assertStatus(n)` | `assertJsonMissingValidationErrors(["email"])` | `response.body` is the text: `JSON.parse(response.body)` |

When one fails, the message prints the response it got, so you see *why* before you open anything.

## Making data: factories

`make:factory` writes one from the model's table, so the table has to be migrated first (it reads the columns from the database, to know which ones a row must be given):

```sh
node coven make:factory StudentFactory      # database/factories/StudentFactory.ts, for Student: the name says which model (--model=Student says it otherwise)
```

```ts
// what it wrote for the students table: a value for each column an insert has to give
export default class StudentFactory extends Factory.for(Student) {
  definition() {
    return {
      first_name: `First name ${this.index}`,
      last_name: `Last name ${this.index}`,
      grade: 1,
    };
  }
}
```

It leaves out what the database fills in (`id`, a column with a default, one that may be null, `created_at`), so what it writes compiles and saves. The values are placeholders of the right *type*: text with `this.index` in it (1 for the first student a test makes, 2 for the next, so a unique column stays unique), a date, an enum's first value, `false` for a column the model casts to a boolean. **Look at them and make them your school's:** `first_name: "Ama"` reads better in a failing test. A foreign key (`student_id`) is a `1` with a comment: the row it points at has to exist, so `StudentFactory.new().create()` first and pass its `id`, as `EnrolmentFactory.new().create({ student_id: student.id })`. The command warns about each one.

> **Mistake:** running `make:factory` before the model's migration. It says `There's no table … in the database: migrate first`, as there is nothing to read; an empty factory would stop compiling the day the table came.


```ts
await StudentFactory.new().create();                      // one, saved
await StudentFactory.new().create({ grade: 3 });          // with what you say
await StudentFactory.new().count(30).create();            // thirty
StudentFactory.new().make({ grade: 9 });                  // not saved: no id
await UserFactory.new().unverified().create();            // a "state" the factory defines
```

A factory is a class with `definition()` giving believable values (`this.index` makes each different) and, optionally, methods that return `this.state({…})`. The starter's `UserFactory` signs in with the password `password`.

## Things that send, queue or fire: fakes

You never want a test to send a real email. `Mail.fake()` swaps sending for keeping:

```ts
import { Mail } from "@coven-js/coven";
import type { MailFake } from "@coven-js/coven";

let mail: MailFake;
beforeEach(() => { mail = Mail.fake(); });

test("registering mails a confirmation link", async () => {
  (await client.postJson("/api/register", { … })).assertCreated();

  mail.assertQueuedTimes(VerifyEmailMail, 1);                 // Mail…queue() was used
  mail.assertQueued(VerifyEmailMail, (sent, message) => message.to[0]?.address == "ama@example.test");
  // mail.assertSent(…)  for Mail…send();   mail.assertNothingQueued();   mail.assertNothingSent();
});
```

The same idea for the rest:

| | |
|---|---|
| `Mail.fake()` | `assertSent`, `assertQueued`, `assertNotSent`, `assertNothingSent`, `…Times` |
| `Queue.fake()` | `assertPushed(JobClass)`, `assertPushedTimes`, `assertNothingPushed` |
| `Event.fake()` | `assertDispatched(EventClass)`, `assertNotDispatched`, `assertNothingDispatched` |
| `Notifications.fake()` | `assertSentTo(user, NotificationClass)`, `assertNothingSent` |

> **Mistake:** calling a fake in one test and forgetting it in the next. Call it in `beforeEach`, as above, so each test starts with an empty one.

## Testing the token way

`Token.create()` needs a request to belong to, so in a test go through your own endpoint, as a real client would:

```ts
test("a token opens the API", async () => {
  await UserFactory.new().create({ email: "t@example.test" });

  const { body } = await client.withoutCookies().postJson("/api/token", { email: "t@example.test", password: "password", device_name: "test" });
  const headers = { authorization: `Bearer ${JSON.parse(body).token}` };

  (await client.withoutCookies().getJson("/api/me", { headers })).assertOk().assertJsonPath("email", "t@example.test");
  (await client.withoutCookies().getJson("/api/me")).assertUnauthorised();
});
```

`withoutCookies()` matters: a request with the session cookie is the browser's, and is checked as one.

## Testing an upload

`client.postMultipart(url, { photo: UploadedFile.fakeImage("me.png", 200, 200) })` sends a form with a file, and `Storage.fake()` keeps what's stored in memory to look at: see [Files](11-files.md#test-an-upload).

## Testing logic with no HTTP

Anything that isn't a route (a function, a model's method, a job) is called directly. You still want `useDatabase(app)` if it touches the database:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "#bootstrap/app";
import { useDatabase } from "@coven-js/testing";
import StudentFactory from "#database/factories/StudentFactory";

const app = createApp();
useDatabase(app);

test("a student's full name", async () => {
  const student = StudentFactory.new().make({ first_name: "Ama", last_name: "Owusu" });

  assert.equal(student.full_name, "Ama Owusu");
});
```

## What to test

For each route, in this order, since each is a few lines:

1. **Not signed in** → `401` (`assertUnauthorised`).
2. **The happy path**, with the body you'd really send.
3. **Each rule that matters**: missing → `422` (`assertJsonValidationErrors`).
4. **Someone else's thing** → `403`/`404` (see the authorisation chapter).

**Next: [When it goes wrong](08-troubleshooting.md).**

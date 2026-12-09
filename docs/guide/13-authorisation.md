# Who may do what

Signing in answers *who are you?* **Authorisation** answers *may you do this?* A teacher may change a student; only an administrator may remove one; nobody changes a student who has graduated.

Coven does it as Laravel does: a **policy** is a class for one model, with a method for each thing someone may try to do to it. Everything below was run.

## 1. Know who is who

The policy needs something to decide with. Here, a `role` on users (the starter has none: add what your school needs):

```sh
node coven make:migration add_role_to_users_table
```

```ts
await Schema.table("users", (table) => {
  table.enum("role", ["teacher", "admin"]).default("teacher").after("email");
});
// down(): table.dropColumn("role");
```

```sh
node coven migrate        # also refreshes database/tables.d.ts, so `user.role` is typed
```

## 2. Write the policy

```sh
node coven make:policy StudentPolicy      # app/Policies/StudentPolicy.ts, for Student: the name says which model
```

(`--model=Student` says it when the policy's name doesn't. The command tells you what is left to do, which is the next step.) Then fill it in:

```ts
// app/Policies/StudentPolicy.ts
import { Policy } from "@coven-js/coven";
import Student from "#app/Models/Student";
import type User from "#app/Models/User";

export default class StudentPolicy extends Policy.for(Student) {
  // Anyone signed in may look.
  view(_user: User, _student: Student) {
    return true;
  }

  // Teachers and administrators may change a student, but not one who has graduated.
  update(user: User, student: Student) {
    if(student.status == "graduated")
      return this.deny("A graduated student's record is closed.");

    return user.role == "admin" || user.role == "teacher";
  }

  // Only an administrator removes one.
  remove(user: User, _student: Student) {
    return user.role == "admin";
  }
}
```

Each method takes **the user and the model** and answers `true` (yes), `false` (no) or `this.deny("…")` (no, and here is why). The names are yours: `view`, `update`, `remove`, `enrol`, `publishGrades`.

## 3. Register it, in two places

TypeScript wants to know which policies exist (so a typo in an ability is an error in your editor), and the `Gate` wants to be handed them:

```ts
// config/auth.ts, at the bottom
import StudentPolicy from "#app/Policies/StudentPolicy";

declare module "@coven-js/coven" {
  interface CovenAuth {
    user: User;
    policies: [StudentPolicy];           // list every policy here
  }
}
```

```ts
// app/Providers/AppServiceProvider.ts
import { Gate, ServiceProvider } from "@coven-js/coven";
import StudentPolicy from "#app/Policies/StudentPolicy";

override boot() {
  Gate.policies(StudentPolicy);          // …and here
}
```

> **Mistake:** a policy in one place and not the other. The type error says the model has no policy; at run time, "no policy" is an error too, not a quiet "yes".

## 4. Ask

In a controller (this is `StudentController`, which already exists from [Your first API](02-your-first-api.md)):

```ts
import { Gate } from "@coven-js/coven";

async remove(_request: Request, { student }: RouteParams<"/students/{student}">) {
  const found = await Student.findOrFail(Number(student));

  await Gate.authorise("remove", found);        // throws a 403 if not allowed
  await found.delete();

  return null;
}
```

The answers a client sees (these are the real responses):

| Who | Request | Result |
|---|---|---|
| teacher | `PATCH` a student in grade 3 | `200` |
| teacher | `PATCH` a graduated student | `403 {"message":"A graduated student's record is closed."}` |
| teacher | `DELETE` any student | `403 {"message":"This action is unauthorised."}` |
| admin | `DELETE` a student | `204` |
| admin, with `Gate.before` (below) | `PATCH` a graduated student | `200`: `before()` decided first |

> **Your earlier tests will now fail** ("removing a student" gets a `403`): they sign in as a user with the default role, `teacher`. In `tests/Feature/Students.test.ts`, make the signed-in user an administrator, `UserFactory.new().create({ email: "teacher@example.test", role: "admin" })`, and keep the teacher-versus-admin checks in a test file of their own, as at the end of this page.

When a policy only says *no* (`false`), the client sees `This action is unauthorised.`; when it says `this.deny("…")`, they see **your words**.

The other questions you can ask:

```ts
await Gate.allows("update", student);                 // true / false, no error
await Gate.denies("update", student);
const answer = await Gate.inspect("update", student); // answer.allowed(), answer.message()
await Gate.forUser(someoneElse).allows("update", student);   // for another user than the request's
```

A **guest** is refused without the policy being asked at all. An ability with more than the model takes it as extra arguments: `move(user, student, toClassroom)` is asked as `Gate.allows("move", student, classroom)`.

## Let an administrator do anything: `Gate.before`

Writing `user.role == "admin"` into every method of every policy is how one gets forgotten. **`Gate.before()`** is asked first, before any policy, for every check:

```ts
// app/Providers/AppServiceProvider.ts, in boot(), after Gate.policies(…)
Gate.before((user) => user.role == "admin" ? true : null);
```

It is given the user, the ability's name (`"update"`), the model and any arguments more, and answers:

| It answers | Means |
|---|---|
| `true` | allowed: the policy isn't asked |
| `false` | denied: the policy isn't asked |
| `AuthorisationResponse.deny("Your account is suspended.")` | denied, in those words (`AuthorisationResponse.allow("…")` allows) |
| `null`, or nothing | **no opinion**: the next callback, then the policy |

So `? true : null` lets administrators through and leaves everyone else to their policies. Callbacks run in the order they're registered and the first to answer wins. It can be `async`.

```ts
Gate.before((user) => user.suspended ? AuthorisationResponse.deny("Your account is suspended.") : null);
```

> **Mistake:** `Gate.before((user) => user.role == "admin")`. That is `false` for everyone who isn't an administrator, and `false` means *denied*, so every teacher is refused everything, whatever their policy says. Answer `null` for "no opinion".

Three things to know:

- **A guest never reaches it.** A guest is refused without any callback being called, so `user` is always a user.
- **It doesn't hide a mistake.** It runs after Coven has found the model's policy and the ability, so a model with no policy, or an ability the policy doesn't have, is still an error for an administrator. Otherwise the mistake would pass every test you run as an administrator and fail for the first teacher.
- **It decides first.** With the callback above an administrator may also change a *graduated* student: the policy's "record is closed" never runs for them. A rule that must bind administrators too goes in `before()` as a `false` ahead of the administrator's `true`.

## Not about one student: `Gate.define`

Some questions have no model in them: *may this person open the reports?* There is nothing to hang a policy on. **Define the ability** instead, and declare it beside the policies so its name is checked:

```ts
// config/auth.ts: in CovenAuth, under `policies`
interface CovenAuth {
  user: User;
  policies: [StudentPolicy];
  // What no model is asked about: each name, and what it is asked with after the user.
  abilities: { "view-reports": []; "view-term": [term: string] };
}
```

```ts
// app/Providers/AppServiceProvider.ts, in boot(), beside Gate.policies()
import { AuthorisationResponse, Gate } from "@coven-js/coven";

Gate.define("view-reports", (user) => user.email_verified_at ? true : AuthorisationResponse.deny("Confirm your email to see the reports."));
Gate.define("view-term", (_user, term) => term == "2026" ? true : AuthorisationResponse.deny(`${term} isn't open yet.`));
```

A definition answers as a policy's method does: `true`, `false` (*"This action is unauthorised."*), or `AuthorisationResponse.deny("…")` to say why. Ask it by name, with no model:

```ts
await Gate.allows("view-reports");
await Gate.authorise("view-term", term);   // 403 in its words; `term` is a string, as `view-term` says
```

For a route that only needs the answer, say it on the route, **`.can()`**:

```ts
// routes/api.ts, inside the `auth` group
Route.get("/reports", () => ({ reports: [] })).name("reports").can("view-reports");
```

The answers a client sees (the real ones, from the tests below):

| Who | Request | Result |
|---|---|---|
| a teacher with a confirmed email | `GET /api/reports` | `200` |
| a teacher who hasn't confirmed it | `GET /api/reports` | `403 {"message":"Confirm your email to see the reports."}` |
| no one signed in | `GET /api/reports` | `401` |
| a teacher | `GET /api/terms/2026` | `200` |
| a teacher | `GET /api/terms/2027` | `403 {"message":"2027 isn't open yet."}` |
| an administrator | `GET /api/terms/2027` | `200`: `Gate.before()` decided first, as ever |

```ts
// tests/Feature/Reports.test.ts (the top of the file is Authorisation.test.ts's: the app, the client, useDatabase)
test("someone who has confirmed their email opens the reports; someone who hasn't is told to", async () => {
  await signIn("confirmed@example.test");
  (await client.getJson("/api/reports")).assertOk();

  await client.postJson("/api/logout");
  await signIn("waiting@example.test", true);           // signIn(email, unconfirmed): a new user, signed in
  (await client.getJson("/api/reports")).assertForbidden().assertJsonPath("message", "Confirm your email to see the reports.");
});

test("a guest is signed in first: 401, not 403", async () => {
  (await client.getJson("/api/reports")).assertUnauthorised();
});
```

- **The name is checked.** `Gate.allows("view-repots")` is a type error, as is `Gate.authorise("view-term")` without its term, or with a number. A name you never defined is an error at run time too, not a quiet refusal.
- **A name is defined once.** Defining it twice is an error; the second does not quietly win.
- **A policy wins for its model.** `Gate.allows("update", student)` goes to `StudentPolicy`; an ability on no model is asked with no model first (or with one whose policy doesn't have that name).
- **`Gate.before()` is asked first** for these too, and is given what the ability is asked with: `(user, ability, ...args)`.
- **`.can()` takes only what a route can write down:** the ability's name, then strings it is asked with (`.can("view-term", "2026")`, which is `.middleware("can:view-term,2026")`). Not a student: for one, load it and `Gate.authorise()` in the controller, as above. Someone not signed in gets `401`, not `403`, as `auth` gives.
- **Declare `abilities`, or the types won't let you define one.** An app that declares policies but no `abilities` gets a type error from `Gate.define()`, so that a misspelt policy ability is never taken for a defined name.

## In a form request

Validate and authorise in one place: `authorise()` runs before the rules:

```ts
export default class UpdateStudentRequest extends FormRequest.rules({ … }) {
  async authorise() {
    // needs the student: look it up from the route
    await Gate.authorise("update", await Student.findOrFail(Number(this.route("student"))));

    return true;                       // the Gate throws with the policy's words if it said no
  }
}
```

(`return Gate.allows(…)` also works, but then the client sees the generic "This action is unauthorised." and not your `deny()` words.)

## Only showing what someone may see

Authorisation also means *which rows*. A policy method decides about one row you've already loaded; to list only the rows someone may see, **filter in the query**:

```ts
const query = user.role == "admin"
  ? Student.query()
  : Student.where("classroom_id", user.classroom_id);       // (if users had a `classroom_id`) a teacher sees only their class
```

> **Mistake:** loading every row and filtering in JavaScript, or listing everything and relying on `Gate` to refuse each one: it makes the list slow, and a single missed check leaks a record. Make the query itself the boundary, and the policy the second line of defence.

## What isn't there yet

- No `Gate.after()`: a policy always answers yes or no, so there would be nothing for it to change.
- No policy-level `before()` (Laravel has one): use `Gate.before()` and look at the model.
- No `can()` on a user (`user.can("update", student)`): `Gate.forUser(user).allows("update", student)` is the same.
- No `can()` on a route for a student's ability, as there is no route-model binding: `findOrFail` the model first, as above. (A route's `.can()` is for what no model is in, above.)

## Test it

In a test file of its own, because it signs in as more than one kind of user:

```ts
// tests/Feature/Authorisation.test.ts
import { after, beforeEach, test } from "node:test";
import { createTestClient, useDatabase } from "@coven-js/testing";
import { createApp } from "#bootstrap/app";
import StudentFactory from "#database/factories/StudentFactory";
import UserFactory from "#database/factories/UserFactory";

// Who may do what to a student: a teacher is left to the policy, an administrator is let through by Gate.before().
const app = createApp();
const client = await createTestClient(app);

useDatabase(app);
beforeEach(() => client.withoutCookies().getJson("/api/csrf-cookie"));
after(() => client.close());

// Signs in as a new user with the role.
async function signInAs(role: "teacher" | "admin") {
  await UserFactory.new().create({ email: `${role}@example.test`, role });
  (await client.postJson("/api/login", { email: `${role}@example.test`, password: "password" })).assertOk();
}

test("a teacher changes a student, but not one who has graduated, and removes none", async () => {
  await signInAs("teacher");

  const student = await StudentFactory.new().create({ grade: 3 });
  const graduated = await StudentFactory.new().create({ status: "graduated" });

  (await client.patchJson(`/api/students/${student.id}`, { grade: 4 })).assertOk();
  (await client.patchJson(`/api/students/${graduated.id}`, { grade: 12 })).assertForbidden().assertJsonPath("message", "A graduated student's record is closed.");
  (await client.deleteJson(`/api/students/${student.id}`)).assertForbidden().assertJsonPath("message", "This action is unauthorised.");
});

test("an administrator removes a student, and changes a graduated one: Gate.before() answered first, so the policy wasn't asked", async () => {
  await signInAs("admin");

  const graduated = await StudentFactory.new().create({ status: "graduated" });

  (await client.patchJson(`/api/students/${graduated.id}`, { grade: 12 })).assertOk();
  (await client.deleteJson(`/api/students/${graduated.id}`)).assertNoContent();
});
```

The first test is the one that catches `false` written where `null` was meant: the teacher would be refused everything, and its first `assertOk()` fails.

**Next: [Putting it on a server](14-deployment.md).**

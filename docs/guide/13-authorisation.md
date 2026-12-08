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

- No `Gate.before()` to let an administrator do everything, so check `user.role == "admin"` in each method (or write a small helper).
- No abilities that aren't about a model (Laravel's `Gate::define`): make a policy for the nearest model.
- No `can()` on a route or a user, nor route-model binding: `findOrFail` the model first, as above.

## Test it

```ts
test("a teacher can't remove a student", async () => {
  await UserFactory.new().create({ email: "teacher@example.test", role: "teacher" });
  const student = await StudentFactory.new().create();

  await client.withoutCookies().getJson("/api/csrf-cookie");
  await client.postJson("/api/login", { email: "teacher@example.test", password: "password" });

  (await client.deleteJson(`/api/students/${student.id}`)).assertForbidden();
});
```

**Next: [Putting it on a server](14-deployment.md).**

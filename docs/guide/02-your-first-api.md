# Your first API

We'll build what a school needs first: **students**. A client can add one, list them (by grade, by name, a page at a time), look at one,
change one and remove one. Every step is one file, and at the end there are tests that prove it works.

You need a project ([Getting started](01-getting-started.md)) with its database made and `npm run dev` working.

The steps, which are the same for any resource you add:

1. a **migration** makes the table
2. a **model** is the class for the table
3. **form requests** say what a client must send
4. a **resource** says what the API answers with
5. a **controller** does the work
6. **routes** connect URLs to the controller
7. **tests**

## 1. The table

```sh
node coven make:model Student -m
```

This makes `app/Models/Student.ts` and a migration in `database/migrations/` named by the moment it was made. Open the migration and say what a student is:

```ts
import { Migration, Schema } from "@coven-js/coven";

export default class extends Migration {
  async up() {
    await Schema.create("students", (table) => {
      table.id();
      table.string("first_name");
      table.string("last_name");
      table.string("email").nullable().unique();
      table.unsignedTinyInteger("grade");
      table.enum("status", ["active", "withdrawn", "graduated"]).default("active");
      table.timestamps();
    });
  }

  async down() {
    await Schema.dropIfExists("students");
  }
}
```

```sh
node coven migrate
```

Migrating also rewrites `database/tables.d.ts`, which tells TypeScript the columns of every table. That file is why `student.grade` is a number and `student.grdae` is an error: never edit it by hand, and run `node coven migrate` again after any migration.

> **Mistake:** changing a migration that has already run. Add a new migration (`node coven make:migration add_phone_to_students_table`) instead, or while you're still developing, `node coven migrate:fresh` drops everything and starts again.

## 2. The model

```ts
// app/Models/Student.ts
import { Model } from "@coven-js/coven";

export default class Student extends Model.table("students") {
  // A getter is an attribute like any column; `appends: ["full_name"]` would put it in the model's own JSON.
  get full_name() {
    return `${this.first_name} ${this.last_name}`;
  }
}
```

That's all a model needs: `Model.table("students")` gives it a property for every column, and `find`, `where`, `create`, `update`, `delete` and the rest ([The database](05-database.md)). A getter is an attribute like any column.

## 3. What a client must send

```sh
node coven make:request StoreStudentRequest
node coven make:request UpdateStudentRequest
```

A **form request** is a list of rules. Before your controller runs, Coven checks what the client sent against them; if it fails, the client gets a `422` with a message for each field that's wrong and your code never runs.

```ts
// app/Http/Requests/StoreStudentRequest.ts
import { FormRequest } from "@coven-js/coven";

// What a new student must come with. The controller's `create` is the only method that takes this.
export default class StoreStudentRequest extends FormRequest.rules({
  first_name: "required|string|max:100",
  last_name: "required|string|max:100",
  email: "nullable|email|max:255",
  grade: "required|integer|between:1,12",
}) {
  // Runs before the rules: the email as it's kept, without spaces and in lower case.
  protected override prepareForValidation() {
    if(typeof this.input("email") == "string")
      this.merge({ email: this.string("email").trim().toLowerCase() });
  }
}
```

```ts
// app/Http/Requests/UpdateStudentRequest.ts
import { FormRequest } from "@coven-js/coven";

// `sometimes`: a field is checked only when it's sent, so a PATCH may change one thing.
export default class UpdateStudentRequest extends FormRequest.rules({
  first_name: "sometimes|required|string|max:100",
  last_name: "sometimes|required|string|max:100",
  email: "sometimes|nullable|email|max:255",
  grade: "sometimes|required|integer|between:1,12",
  status: "sometimes|required|in:active,withdrawn,graduated",
}) {}
```

The rule strings are Laravel's (`required|string|max:100`), and TypeScript reads them: in the controller, `request.validated().grade` is a number and `.status` is `"active" | "withdrawn" | "graduated"`. The whole list of rules is in [Requests and validation](03-requests-and-validation.md).

## 4. What the API answers with

```sh
node coven make:resource StudentResource
```

A **resource** chooses what a model looks like to the client. Without one you'd send the whole row, including whatever columns you add later.

```ts
// app/Http/Resources/StudentResource.ts
import { JsonResource } from "@coven-js/coven";
import type Student from "#app/Models/Student";

// A student as the API answers with them: the columns it chooses, never the whole row.
export default class StudentResource extends JsonResource<Student> {
  override toArray() {
    const student = this.resource;

    return {
      id: student.id,
      first_name: student.first_name,
      last_name: student.last_name,
      full_name: student.full_name,
      email: student.email,
      grade: student.grade,
      status: student.status,
    };
  }
}
```

## 5. The controller

```sh
node coven make:controller StudentController
```

A controller is a class; each **action** (a method) answers one request. Name them for what they do. (`--resource` makes Laravel's five: `index`, `show`, `store`, `update`, `destroy`. Coven doesn't care what they're called.)

```ts
// app/Http/Controllers/StudentController.ts
import type { Request, RouteParams } from "@coven-js/coven";
import { QueryError, ValidationError } from "@coven-js/coven";
import StoreStudentRequest from "#app/Http/Requests/StoreStudentRequest";
import UpdateStudentRequest from "#app/Http/Requests/UpdateStudentRequest";
import StudentResource from "#app/Http/Resources/StudentResource";
import Student from "#app/Models/Student";

// Students: an action for each thing the API does, named for it. `requests` says which form request an action takes.
export default class StudentController {
  static readonly requests = { create: StoreStudentRequest, update: UpdateStudentRequest };

  // GET /api/students?grade=3&search=ama&page=2&per_page=20
  async list(request: Request) {
    const grade = request.integer("grade", 0);
    const search = request.string("search", "");
    // How many to a page is the client's to ask for, within limits: 0 and -1 are numbers too, so clamp at both ends.
    const perPage = Math.max(1, Math.min(request.integer("per_page", 15), 100));
    const students = await Student.query()
      .when(grade > 0, (query) => query.where("grade", grade))
      .when(search != "", (query) => query.where((group) => group.where("first_name", "like", `%${search}%`).orWhere("last_name", "like", `%${search}%`)))
      .orderBy("last_name")
      .orderBy("first_name")
      .paginate(perPage);                  // the page is the request's ?page=

    return StudentResource.collection(students);
  }

  // GET /api/students/{student}: a student that isn't there is a 404.
  async show(_request: Request, { student }: RouteParams<"/students/{student}">) {
    return new StudentResource(await Student.findOrFail(Number(student)));
  }

  // POST /api/students: 422 with the fields' messages unless the rules pass; 201 with the student.
  async create(request: StoreStudentRequest) {
    const data = request.validated();

    if(data.email && await Student.where("email", data.email).exists())
      throw StudentController.emailTaken();

    const student = await Student.create({ first_name: data.first_name, last_name: data.last_name, email: data.email ?? null, grade: data.grade }).catch((error: unknown) => {
      throw error instanceof QueryError && error.code == "ER_DUP_ENTRY" ? StudentController.emailTaken() : error;
    });

    return new StudentResource(await student.refresh()).status(201);
  }

  // PATCH /api/students/{student}: only what's sent changes.
  async update(request: UpdateStudentRequest, { student: id }: RouteParams<"/students/{student}">) {
    const student = await Student.findOrFail(Number(id));
    const changes = request.validated();

    if(changes.email && await Student.where("email", changes.email).where("id", "!=", student.id).exists())
      throw StudentController.emailTaken();

    await student.update(changes);

    return new StudentResource(student);
  }

  // DELETE /api/students/{student}: 204.
  async remove(_request: Request, { student }: RouteParams<"/students/{student}">) {
    await (await Student.findOrFail(Number(student))).delete();

    return null;
  }

  private static emailTaken() {
    return new ValidationError({ email: ["A student with this email already exists."] });
  }
}
```

Read it once, slowly. Everything in it is something you will write again:

- **`static readonly requests`** says which form request an action takes. `create(request: StoreStudentRequest)` is given the request already checked.
- **`RouteParams<"/students/{student}">`** types the `{student}` in the URL. (It's a string: `Number(student)`.)
- **`Student.findOrFail(id)`** is the student or a `404` ("That student isn't there."). You write no code for the missing case.
- **`.paginate(perPage)`** reads one page of the query (the request's `?page=`, the first if it isn't a number) and counts all of it. **`StudentResource.collection(page)`** then answers `{ "data": [...], "links": {...}, "meta": {...} }`: the students, the addresses of the pages around this one (they keep `?grade=3&search=ama`, so a filter isn't lost by turning the page) and how many there are. [The database](05-database.md#pages-paginate) has the rest.
- **`new StudentResource(student).status(201)`** answers with the student and `201 Created`.
- **`return null`** answers `204 No Content`.
- **A `ValidationError`** you throw yourself is answered like a failed rule: `422`, `{ "errors": { "email": ["…"] } }`. The email is checked by hand because a rule can't know which student is being changed.
- **`per_page` is clamped.** `request.integer("per_page", 15)` is whatever number the client wrote, `0` and `-1` included, and `paginate(0)` is an error (a page of nothing), so the action keeps it between 1 and 100.

## 6. The routes

```ts
// routes/api.ts, inside the `Route.middleware("auth").group(…)` the project already has
Route.get("/students", [StudentController, "list"]).name("students.list");
Route.post("/students", [StudentController, "create"]).name("students.create");
Route.get("/students/{student}", [StudentController, "show"]).name("students.show").whereNumber("student");
Route.patch("/students/{student}", [StudentController, "update"]).name("students.update").whereNumber("student");
Route.delete("/students/{student}", [StudentController, "remove"]).name("students.remove").whereNumber("student");
```

and the import at the top: `import StudentController from "#app/Http/Controllers/StudentController";`.

Where you put a route decides who may use it. The project's `routes/api.ts` has the Auth kit's routes in two groups already: one for anyone, and `Route.middleware("auth").group(…)` for someone signed in, which ends with a comment saying where to add yours. Everything here is inside the second, so a client that hasn't signed in is answered `401`.

`.whereNumber("student")` makes `/students/abc` a 404 instead of an action called with `"abc"`.

## 7. Tests

A test signs in, then calls the API as a client would, and each test is rolled back so none sees another's rows. First a factory, which makes students for tests and seeders:

```ts
// database/factories/StudentFactory.ts
import { Factory } from "@coven-js/coven";
import Student from "#app/Models/Student";

// A student, for tests and seeders: `await StudentFactory.new().create({ grade: 3 })`.
export default class StudentFactory extends Factory.for(Student) {
  definition() {
    return {
      first_name: `Student${this.index}`,
      last_name: "Mensah",
      email: `student${this.index}@example.test`,
      grade: 1,
    };
  }
}
```

```ts
// tests/Feature/Students.test.ts
import { after, beforeEach, test } from "node:test";
import { createTestClient, useDatabase } from "@coven-js/testing";
import Student from "#app/Models/Student";
import { createApp } from "#bootstrap/app";
import StudentFactory from "#database/factories/StudentFactory";
import UserFactory from "#database/factories/UserFactory";

// Students: the API's list, one student, adding, changing and removing. Each test is rolled back (`useDatabase`).
const app = createApp();
const client = await createTestClient(app);

useDatabase(app);
beforeEach(async () => {
  // As a front end does: the CSRF cookie first, then signing in.
  await client.withoutCookies().getJson("/api/csrf-cookie");
  await UserFactory.new().create({ email: "teacher@example.test" });
  (await client.postJson("/api/login", { email: "teacher@example.test", password: "password" })).assertOk();
});
after(() => client.close());

test("someone who isn't signed in is turned away (401)", async () => {
  await client.postJson("/api/logout");
  (await client.getJson("/api/students")).assertUnauthorised();
});

test("the list: by grade and by search, a page at a time, with the total", async () => {
  await StudentFactory.new().create({ first_name: "Ama", grade: 3 });
  await StudentFactory.new().create({ first_name: "Kofi", grade: 3 });
  await StudentFactory.new().create({ first_name: "Esi", grade: 4 });

  (await client.getJson("/api/students")).assertOk().assertJsonCount(3, "data").assertJsonPath("meta.total", 3);
  (await client.getJson("/api/students?grade=3")).assertJsonCount(2, "data").assertJsonPath("meta.total", 2);
  (await client.getJson("/api/students?search=esi")).assertJsonCount(1, "data").assertJsonPath("data.0.full_name", "Esi Mensah");
  (await client.getJson("/api/students?page=2")).assertJsonCount(0, "data").assertJsonPath("meta.current_page", 2);
});

test("pages: the client chooses how many, within limits; a page that isn't a number is the first", async () => {
  for(const first_name of ["Ama", "Esi", "Kofi"])
    await StudentFactory.new().create({ first_name });

  const second = (await client.getJson("/api/students?per_page=2&page=2")).assertOk();

  second.assertJsonCount(1, "data").assertJsonPath("data.0.first_name", "Kofi").assertJsonPath("meta.last_page", 2).assertJsonPath("meta.from", 3);
  second.assertJsonPath("links.prev", "/api/students?per_page=2&page=1").assertJsonPath("links.next", null);

  (await client.getJson("/api/students?per_page=0")).assertOk().assertJsonPath("meta.per_page", 1);
  (await client.getJson("/api/students?per_page=5000")).assertOk().assertJsonPath("meta.per_page", 100);
  (await client.getJson("/api/students?page=abc")).assertOk().assertJsonPath("meta.current_page", 1);
});

test("adding a student: 201 with the student; what's missing or wrong is a 422 on its field", async () => {
  const created = (await client.postJson("/api/students", { first_name: "Ama", last_name: "Owusu", email: " AMA@Example.test ", grade: 3 })).assertCreated();

  created.assertJsonPath("full_name", "Ama Owusu").assertJsonPath("email", "ama@example.test").assertJsonPath("status", "active");
  (await client.postJson("/api/students", { first_name: "Kofi" })).assertUnprocessable().assertJsonValidationErrors(["last_name", "grade"]);
  (await client.postJson("/api/students", { first_name: "Kofi", last_name: "Asare", grade: 13 })).assertJsonValidationErrors({ grade: "between" });
});

test("two students can't share an email (422 on `email`)", async () => {
  await StudentFactory.new().create({ email: "ama@example.test" });
  (await client.postJson("/api/students", { first_name: "Ama", last_name: "Owusu", email: "ama@example.test", grade: 3 })).assertUnprocessable().assertJsonValidationErrors(["email"]);
});

test("one student, changing only what's sent, and a student that isn't there (404)", async () => {
  const student = await StudentFactory.new().create({ first_name: "Ama", grade: 3 });

  (await client.getJson(`/api/students/${student.id}`)).assertOk().assertJsonPath("grade", 3);
  (await client.patchJson(`/api/students/${student.id}`, { grade: 4 })).assertOk().assertJsonPath("grade", 4).assertJsonPath("first_name", "Ama");
  (await client.patchJson(`/api/students/${student.id}`, { status: "expelled" })).assertUnprocessable();
  (await client.getJson("/api/students/999999")).assertNotFound();
});

test("a student's own email isn't taken by them, but another's is", async () => {
  const ama = await StudentFactory.new().create({ email: "ama@example.test" });

  await StudentFactory.new().create({ email: "kofi@example.test" });
  (await client.patchJson(`/api/students/${ama.id}`, { email: "ama@example.test" })).assertOk();
  (await client.patchJson(`/api/students/${ama.id}`, { email: "kofi@example.test" })).assertUnprocessable();
});

test("removing a student: 204, and then it's gone", async () => {
  const student = await StudentFactory.new().create();

  (await client.deleteJson(`/api/students/${student.id}`)).assertNoContent();
  (await client.getJson(`/api/students/${student.id}`)).assertNotFound();

  if(await Student.find(student.id))
    throw new Error("The student is still there.");
});
```

```sh
npm test
```

Every `assert…` returns the response, so they chain. See [Testing](07-testing.md) for the rest of them.

## What you just learned

You now know the shape of every endpoint in Coven. The next resource is the same seven steps. To go further:

- a student that belongs to a class, or has many grades: **relations**, in [The database](05-database.md#relations)
- who may see which students: [Signing in](06-authentication.md) and, soon, authorisation
- more rules, and your own: [Requests and validation](03-requests-and-validation.md)

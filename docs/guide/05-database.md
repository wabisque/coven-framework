# The database

Coven uses **MySQL** and nothing else. You describe tables in **migrations**, read and write them through **models**, and reach for the **query builder** or raw SQL when a model is the wrong tool.

The examples build on the `students` table from [Your first API](02-your-first-api.md). Every one has been run.

## Migrations

```sh
node coven make:migration create_classrooms_table
node coven make:migration add_classroom_id_to_students_table   # "…_to_students_table" is read: it opens `students`
```

A migration is a file in `database/migrations/`, named by when it was made (so they run in order):

```ts
import { Migration, Schema } from "@coven-js/coven";

export default class extends Migration {
  async up() {
    await Schema.create("classrooms", (table) => {
      table.id();
      table.string("name").unique();
      table.unsignedSmallInteger("year");
      table.timestamps();
    });
  }

  async down() {
    await Schema.dropIfExists("classrooms");
  }
}
```

Changing a table that exists:

```ts
await Schema.table("students", (table) => {
  table.foreignId("classroom_id").nullable().after("grade").constrained().nullOnDelete();
});
// down(): table.dropConstrainedForeignId("classroom_id");
```

`foreignId("classroom_id").constrained()` points at `classrooms.id` (the table is guessed from the name). Then say what happens to the student when the classroom is deleted: `.nullOnDelete()`, `.cascadeOnDelete()` or `.restrictOnDelete()`.

### Columns you'll use

| | |
|---|---|
| `table.id()` | an auto-incrementing `id` |
| `string("name", 100)` | `VARCHAR` (255 unless said) |
| `text`, `longText` | long text |
| `integer`, `unsignedTinyInteger`, `unsignedBigInteger` … | numbers |
| `decimal("fee", 8, 2)` | money: **never** `float` |
| `boolean("active")` | yes/no |
| `date`, `dateTime`, `timestamp` | times |
| `enum("status", ["active", "withdrawn"])` | one of a few words |
| `json("settings")` | structured data |
| `uuid`, `ulid` | identifiers |
| `timestamps()` | `created_at` and `updated_at` |
| `softDeletes()` | `deleted_at` |
| `foreignId("x_id")` | a number that links to another table |

Modifiers chain on: `.nullable()`, `.default("active")`, `.unique()`, `.index()`, `.after("grade")`, `.unsigned()`, `.comment("…")`.

Also on `table`: `unique(["student_id", "subject"])` (a pair that mustn't repeat), `index([…])`, `dropColumn("x")`, `renameColumn("a", "b")`.

### Running them

```sh
node coven migrate              # run what hasn't run
node coven migrate:status       # what has, what hasn't
node coven migrate:rollback     # undo the last batch
node coven migrate:fresh        # drop everything and run all (development only)
node coven migrate:refresh      # roll back all, then migrate
node coven db:seed              # run database/seeders
```

After each migration Coven writes **`database/tables.d.ts`**, a list of your tables and their columns. That file is why `Student.where("grade", ">=", 5)` is type-checked: a column that isn't there is an error in your editor. If it ever looks stale: `node coven db:types`.

> **Mistake:** editing a migration that has already run (on your machine, or anyone's). It won't run again. Make a new migration that changes the table. Only edit one that hasn't left your machine, and then `migrate:fresh`.

> **Mistake:** running `migrate:fresh` against a database that has data you want. It drops every table. The starter's `pretest` script runs it against the **testing** database (`APP_ENV=testing`), which is the only place it belongs.

## Models

```sh
node coven make:model Classroom
```

```ts
// app/Models/Classroom.ts
import { Model } from "@coven-js/coven";
import Student from "#app/Models/Student";

export default class Classroom extends Model.table("classrooms") {
  readonly relations = {
    students: this.hasMany(() => Student),
  };
}
```

`Model.table("classrooms")` is the table. A model has a property for every column, typed from `tables.d.ts`. There is no list of "fillable" columns to keep.

Options go second:

```ts
Model.table("users", {
  casts: { email_verified_at: "datetime", settings: "json" },   // read as a Date, as an object
  hidden: ["password"],                                          // never in the JSON
  appends: ["full_name"],                                        // a getter, added to the JSON
})
```

A getter is an attribute like any column:

```ts
get full_name() {
  return `${this.first_name} ${this.last_name}`;
}
```

## Reading

```ts
await Student.all();                                    // every row: a Collection
await Student.find(4);                                  // the student, or null
await Student.findOrFail(4);                            // the student, or a 404 for the client
await Student.findMany([1, 2, 3]);

await Student
  .where("grade", ">=", 5)
  .where("status", "active")
  .orderBy("last_name")
  .get();                                               // a Collection
```

`where("status", "active")` is `=`. Add an operator in the middle for anything else: `where("grade", ">=", 5)`.

| | |
|---|---|
| `.first()` | the first, or `null` |
| `.firstOrFail()` | the first, or a 404 |
| `.get()` | all of them (a `Collection`, which has `map`, `filter`, `sum`, `groupBy`, `pluck`…) |
| `.pluck("first_name")` | just that column: `["Ama", "Kofi"]` |
| `.count()`, `.exists()` | a number, a boolean |
| `.sum("mark")`, `.avg("mark")`, `.min()`, `.max()` | |
| `.orderBy("name")`, `.orderByDesc("id")`, `.latest()`, `.oldest()` | `latest()` is newest first by `created_at` |
| `.limit(10)`, `.offset(20)`, `.forPage(page, perPage)` | |
| `.paginate(20)`, `.simplePaginate(20)` | a page, with how many there are: [below](#pages-paginate) |
| `.when(value, query => …)` | add a condition only if `value` is there |

More conditions: `orWhere`, `whereIn("grade", [4, 5])`, `whereNotIn`, `whereNull("email")`, `whereNotNull`, `whereBetween("grade", [4, 6])`, `whereDate`, `whereYear`, `whereMonth`, and a group:

```ts
await Student.where((query) => query.where("grade", 5).orWhere("status", "graduated")).where("last_name", "like", "A%").get();
```

> **Mistake:** `where("grade", "5 or 1=1")`. You can't make an SQL injection this way, since values are always sent apart from the SQL, but a column name is not a value: never put something a user typed into `orderBy(…)`. Check it against a list first.

### Pages: `paginate()`

A list a page at a time is one call. The page is the request's `?page=`:

```ts
const page = await Student.where("status", "active").orderBy("last_name").paginate(20);

page.items;          // this page's students, a Collection
page.total;          // how many there are in all, counted for the whole query
page.currentPage;    // 1, or what `?page=` said
page.lastPage;       // 3
page.nextPageUrl();  // "/api/students?status=active&page=2"

return StudentResource.collection(page);
```

and the client is answered with the students, where the other pages are, and how many there are:

```json
{
  "data": [{ "id": 1, "full_name": "Ama Mensah" }],
  "links": { "first": "/api/students?page=1", "last": "/api/students?page=3", "prev": null, "next": "/api/students?page=2" },
  "meta": { "current_page": 1, "from": 1, "last_page": 3, "path": "/api/students", "per_page": 20, "to": 20, "total": 45 }
}
```

- **What was typed is never an error.** `?page=abc`, `0`, `-1` and `2.5` are the first page. A page past the last is an empty one that says which page it is (`current_page`, `last_page`), not a 404.
- **How many to a page is yours.** `paginate(0)` is an error, so if the client chooses (`?per_page=`), keep it within limits: `Math.max(1, Math.min(request.integer("per_page", 15), 100))`.
- **The links keep the query string:** `?grade=3&page=2` links to `…?grade=3&page=3`. They are a path and a query, with no host.
- `.simplePaginate(20)` doesn't count: it knows only whether there is a next page, for a table too big to count at every request.
- It works on a model, a query and a relation (`student.related("grades").paginate(10)`), and a model's global scopes apply to the count and the page alike.
- `Resource.collection(page)` is the way to answer: it keeps `links` and `meta` and works out each resource. A page returned as it is answers the same `{ data, links, meta }`, its students as their own JSON.

> **Mistake:** the front end following `links.next` blindly when it calls the API through a client that adds `/api` itself: the links already start with `/api`, so it asks for `/api/api/students`. Ask for page `meta.current_page + 1` instead. A Mana project's `getPage()` and `<Pager>` (in `src/api/page.ts` and `src/components/Pager.mana`) already do this.

## Writing

```ts
const student = await Student.create({ first_name: "Ama", last_name: "Mensah", grade: 5 });
student.id;                                     // the new id

await student.update({ grade: 6 });             // set and save in one go
student.last_name = "Asante";                   // or set, then
await student.save();                           // save: only what changed is written

await student.delete();

await Student.where("grade", 5).update({ status: "graduated" });   // many rows: returns how many
await Student.where("status", "withdrawn").delete();               // returns how many
await Student.destroy(4, 7);                                       // by id
```

Other shapes: `Student.firstOrCreate({ email }, { first_name, … })` (find by the first object, or make with both), `Student.updateOrCreate(…)` (all three work on a query too: `Student.where("active", true).firstOrCreate(…)` looks among its rows), `DB.table("students").insert([ {…}, {…} ])` for many rows in one go.

You can ask what a model changed:

```ts
student.last_name = "Asante";
student.isDirty();        // true: unsaved changes
student.getDirty();       // { last_name: "Asante" }
await student.save();
student.wasChanged("last_name");   // true
```

> **Mistake:** expecting a column the database fills in to be on the model after `create()`. `status` has a default of `active` in the table, but the object you get back has only what you sent. Call `await student.refresh()` if you need it.

> **Note:** `Student.where("grade", 5).update(…)` writes straight to the table: `updated_at` is set, but the model's events (`updating`, `saved`, observers) don't run, as in Laravel. Use `student.update()` on each when you need them.

## Relations

Declared on the model, in `relations`. Each takes a function that returns the other model (so two files can name each other):

```ts
export default class Student extends Model.table("students") {
  readonly relations = {
    classroom: this.belongsTo(() => Classroom),     // students.classroom_id → classrooms.id
    scores: this.hasMany(() => Score),              // scores.student_id
  };
}
```

| | the other table has the key | example |
|---|---|---|
| `belongsTo` | **this** table | a student belongs to a classroom |
| `hasMany` / `hasOne` | **the other** table | a classroom has many students |
| `belongsToMany` | a third (pivot) table | students ↔ subjects |

Keys follow Laravel's names (`classroom_id`). Say others with `{ foreignKey: "room_id" }`: and it's checked against the table, so a typo is an error.

### Loading them

**A relation is read only after you ask for it.** Nothing is loaded behind your back, so you never run a query by accident:

```ts
const students = await Student.with("classroom", "scores").get();   // 3 queries, not 1 + 2 per student

students[0]!.classroom?.name;     // "5A" | undefined
students[0]!.scores.length;       // 2

const plain = await Student.findOrFail(1);
plain.classroom;                  // an error: it isn't loaded (and a type error)
await plain.load("classroom");    // now it is
```

> **Mistake:** loading inside a loop (`for (const s of students) await s.load("scores")`). That's one query per student. Use `with()` before `get()`.

A nested relation uses a dot (`with("classroom.students")`); a constrained one uses an object:

```ts
await Student.with({ scores: (query) => query.where("mark", ">=", 50) }).get();
```

### Counting and filtering by relations

```ts
const classrooms = await Classroom.withCount("students").get();
classrooms[0]!.students_count;                      // 1

await Student.whereHas("classroom", (query) => query.where("year", 2026)).get();
await Student.doesntHave("classroom").get();        // students with no classroom
await Classroom.has("students", ">=", 20).get();    // full classrooms
```

### Writing through a relation

```ts
await student.related("scores").create({ subject: "Science", mark: 91 });   // student_id is filled in
await student.related("scores").updateOrCreate({ subject: "Science" }, { mark: 94 });   // among this student's scores only; firstOrCreate() and firstOrNew() likewise

student.related("classroom").associate(classroom);
await student.save();

await subject.related("students").attach(student);              // belongsToMany
await subject.related("students").sync([1, 2, 3]);              // exactly these
```

### Many to many, and a model for the pivot

A student takes many subjects and a subject has many students, so neither table can hold the other's key: a third table, the **pivot**, holds both. By Laravel's names it's the two models in snake case, in alphabetical order, **not plural**: `student_subject`, with a column for each key.

```bash
node coven make:model StudentSubject -pm
# app/Models/StudentSubject.ts, and the migration: its own id, student_id and subject_id (foreign keys), the pair unique
```

`-p` makes a pivot model, `-m` its migration, and flags run together, so `-pm` is both. A name of two models (`StudentSubject`, `RoleUser`) gets their keys written in; any other name (`Enrolment`) gets a note where they go. The migration holds only the keys: a column the pivot has besides them goes in it too, before you migrate (the examples below use these two):

```ts
table.string("term").default("T1");
table.boolean("passed").default(false);
```

Name it in the alphabetical order, `StudentSubject` and not `SubjectStudent`, or the relation won't find the table (`subject_student`) unless it says `table:` or names the model with `using`, below, which doesn't mind the order.

Declare it on both models, and read it:

```ts
// app/Models/Student.ts
relations = { subjects: this.belongsToMany(() => Subject, { pivot: ["term"] }) };

const student = await Student.with("subjects").findOrFail(1);
student.subjects[0]!.pivot.term;                                    // a column of the pivot, named in `pivot`

await student.related("subjects").attach(5, { term: "T1" });        // a row in student_subject
await student.related("subjects").sync([5, 6]);                     // exactly these
await student.related("subjects").updateExistingPivot(5, { term: "T2" });
await student.related("subjects").detach(5);
```

That's a pivot table without a model: `pivot` is a plain object of the columns you named, and the rows are written in one statement. Give the relation the **pivot model** (`using`) when the pivot has behaviour of its own: a cast, a ULID key, an observer.

```ts
// app/Models/StudentSubject.ts
export default class StudentSubject extends Model.pivot("student_subject", { casts: { passed: "boolean" } }) {}

// app/Models/Student.ts
relations = { subjects: this.belongsToMany(() => Subject, { using: () => StudentSubject, pivot: ["term", "passed"] }) };

student.subjects[0]!.pivot;           // a StudentSubject: its id, its casts (`passed` is a boolean)
```

With `using`:
- the relation's pivot table is the model's, so `table` isn't needed;
- each `pivot` is an instance of the model, typed as it, and `attach()` takes its attributes;
- `attach()`, `sync()`, `updateExistingPivot()` and `detach()` write **through the model**, one row at a time, so its casts, a ULID key it makes and its observers apply (without `using` they are single statements, as before);
- the pivot has an `id` of its own, which `make:model -pm` gives it. A pivot model's `timestamps` are off unless it says (`Model.pivot("x", { timestamps: true })`).

`pivot: [...]` still names the columns read besides the two keys and the `id`.

Written through the model, a `sync()` or an `attach()` of several isn't one statement, so it isn't all or nothing: if one row fails, the ones before it stay. Wrap it when that matters: `await DB.transaction(async () => { await student.related("subjects").sync([5, 6]); })`.

`make:model` also takes `-c` for a controller (`StudentController`) and `-r` for a resource one, so `-mcr` is the model, its migration and a resource controller.

## Transactions

Several writes that must all happen or none:

```ts
import { DB } from "@coven-js/coven";

await DB.transaction(async () => {
  const student = await Student.create({ … });
  await student.related("scores").create({ … });
  // throw anywhere in here, and the student is not made either
});
```

Nothing is passed in: every query inside the function belongs to the transaction. A transaction inside another is a savepoint. A deadlock is retried if you say how many attempts: `DB.transaction(fn, 3)`.

> **Mistake:** sending an email or dispatching a job *inside* the transaction. If it rolls back, the email still went. Do that after.

## The query builder, for no model

```ts
await DB.table("students").where("grade", 6).select("first_name", "last_name").get();   // plain rows
await DB.table("scores").avg("mark");

await DB.table("scores")
  .join("students", "students.id", "scores.student_id")
  .groupBy("students.grade")
  .selectRaw("students.grade, avg(scores.mark) as average")
  .get();
```

And plain SQL, with `?` for every value:

```ts
await DB.select("select count(*) as n from students where grade = ?", [6]);    // rows
await DB.selectOne("select … where id = ?", [4]);                               // a row or null
await DB.insert("insert …", [ … ]);
await DB.statement("truncate table cache");
```

> **Mistake:** building SQL from a string: `` `… where name = '${name}'` ``. Always `?` and an array. That is the whole of defending against SQL injection.

## Factories and seeders

A factory makes believable rows, mostly for tests (see [Testing](07-testing.md)):

```ts
const students = await StudentFactory.new().count(30).create();
```

A seeder fills a development database:

```sh
node coven make:seeder StudentSeeder
node coven db:seed
```

## Other connections

`config/database.ts` names connections. `DB.connection("reporting").table(…)` uses another; a model uses it with the `connection` option.

**Next: [Signing in](06-authentication.md).**

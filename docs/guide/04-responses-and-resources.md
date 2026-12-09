# Responses and resources

## What an action may return

Whatever an action returns is made into the response:

| Return | The client gets |
| --- | --- |
| an object or array | `200` and JSON |
| a model | `200` and its JSON (columns in the model's `hidden` list are left out) |
| a [resource](#api-resources) | `200` and the resource's JSON |
| an object or array *holding* resources | `200` and JSON with each resource worked out |
| `null` or nothing | `204 No Content` |
| a string | `200` as `text/html` |
| a `Response` | exactly that |

```ts
async show()   { return { ok: true }; }                          // 200 {"ok":true}
async remove() { return null; }                                   // 204
async create() { return Response.json({ id: 7 }, 201); }         // 201, with a status
```

## Making a `Response` yourself

For a status, headers, a file or a redirect:

```ts
import { response, Response } from "@coven-js/coven";

return Response.json({ id: 7 }, 201, { "x-trace": "abc" });     // body, status, headers
return response().json({ id: 7 }, 201);                         // the same: response() is Laravel's helper
return response().noContent();                                  // 204
return response().redirect("/login");                           // 302; a status second
return response().download(bytes, "report.pdf");                // an attachment, typed by its extension
return await response().file("/srv/files/photo.png");           // from disk, shown in the browser
return Response.make("plain text", 200, { "content-type": "text/plain" });

return Response.json({ ok: true }).header("x-trace", "abc").cookie("theme", "dark", { minutes: 60 });
```

A response is changed as it's made: `.status(201)`, `.header(name, value)`, `.cookie(name, value, options)`, `.withoutCookie(name)`.

> **Mistake:** `response().file()` and `download()` read the whole file into memory. They're for files that fit: a PDF, a photo. Don't use them for a 2 GB backup.

## Statuses people expect

| | |
|---|---|
| `200` | the default |
| `201` | something was made: `new StudentResource(student).status(201)` |
| `204` | nothing to say: `return null` |
| `401` | not signed in (the `auth` middleware) |
| `403` | signed in, not allowed |
| `404` | no such route, or `findOrFail()` found nothing |
| `405` | the path exists, but not for this method (with an `Allow` header) |
| `409` | the `guest` middleware: you're already signed in |
| `419` | the CSRF check failed: see [Signing in](06-authentication.md#why-you-get-a-419) |
| `422` | a rule failed |
| `429` | too many requests (the `throttle` middleware) |
| `500` | a bug: it's logged, and the client is told nothing about it |

## Errors you throw

```ts
import { AuthorisationError, HttpError, ValidationError } from "@coven-js/coven";

throw new HttpError(404);                               // 404 {"message":"Not Found"}
throw new HttpError(409, "That term is closed.");       // your own words
throw new AuthorisationError("Only a teacher may.");    // 403
throw new ValidationError({ email: ["Already taken."] });   // 422, shaped like a failed rule
```

Anything else you throw is a `500`: logged with its stack, and the client sees only a generic message, unless `APP_DEBUG=true` (which you want in development, never in production).

A model that wasn't found is already worded for you by the project's `app/Providers/ErrorServiceProvider.ts`: `findOrFail()` on a `Student` answers `404 {"message":"That student isn't there."}`. That file is the place to change how any error is answered.

## API resources

A model sent as it is shows every column, today's and next year's. A **resource** chooses.

```sh
node coven make:resource StudentResource
```

```ts
import { JsonResource } from "@coven-js/coven";
import type Student from "#app/Models/Student";

export default class StudentResource extends JsonResource<Student> {
  override toArray() {
    const student = this.resource;

    return {
      id: student.id,
      full_name: student.full_name,
      email: this.when(student.verified, student.email),                // left out unless the condition holds
    };
  }
}
```

Using it in an action:

```ts
return new StudentResource(student);                   // 200, the resource's JSON, unwrapped
return new StudentResource(student).status(201);       // 201
return StudentResource.collection(students);           // an array of them
return StudentResource.collection(students).additional({ meta: { total: students.length } });
                                                       // { "data": [ … ], "meta": { … } }
return { student: new StudentResource(student), grades: GradeResource.collection(grades) };
                                                       // a resource inside an object: each is worked out
```

- A resource is **unwrapped**: `{ "id": 1, … }`, not `{ "data": { "id": 1, … } }`. Adding `additional()` wraps it in `data` with your keys beside it, as Laravel does.
- `new StudentResource(null)` is `null` (a student that wasn't found), and you needn't check.
- `toArray()` may be `async`.

### Leaving things out

```ts
this.when(condition, value)            // value, or left out
this.when(condition, value, fallback)  // value, or the fallback
this.whenNotNull(student.email)        // left out when it's null
...this.mergeWhen(isAdmin, { notes: student.notes })   // spread several keys in, or none
```

### Relations in a resource

A resource never queries. It shows a relation only if the controller loaded it:

```ts
// the controller
const student = await Student.with("classroom").findOrFail(4);
return new StudentResource(student);

// the resource
classroom: this.whenLoaded("classroom", classroom => new ClassroomResource(classroom)),
grades_count: this.whenCounted("grades"),     // after `withCount("grades")`
```

If the controller didn't load `classroom`, the key is simply not there. That's how you avoid a query for every row of a list.

### A collection of your own

```ts
import { ResourceCollection } from "@coven-js/coven";

export default class StudentCollection extends ResourceCollection<StudentResource> {
  protected readonly collects = StudentResource;

  override toArray() {
    return this.collection;
  }
}

return new StudentCollection(students).additional({ total: students.length });
```

Most of the time `StudentResource.collection(students)` is all you need.

### A page of results

Give `collection()` a page (`await Student.query().paginate(15)`, [The database](05-database.md#pages-paginate)) and it answers `{ "data": [...], "links": {...}, "meta": {...} }` with each resource worked out. A collection of your own keeps the keys its `toArray()` gives, with `links` and `meta` beside them, and `additional()` keys beside those.

## Sending a resource where you can't return it

A resource is worked out for the request it answers, so it can't be turned into JSON on its own. If you do this:

```ts
return Response.json({ student: new StudentResource(student) });   // throws
```

you get `StudentResource can't be written as JSON on its own: return it, or an object holding it, from the handler, which works it out for the request.` Do one of these:

```ts
return { student: new StudentResource(student) };                  // return the object itself (a 200)
return new StudentResource(student).status(201);                   // or the resource, with its status
return await new StudentResource(student).toResponse(request);     // or make the Response yourself
const plain = await new StudentResource(student).resolve(request); // or the plain data, to put anywhere (await it!)
```

> **Mistake:** `resolve(request)` without `await`. It returns a promise, and a promise in JSON is `{}`.

**Next: [The database](05-database.md).**

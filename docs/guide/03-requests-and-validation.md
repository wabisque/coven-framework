# Requests and validation

## Reading what a client sent

An action that takes a plain `Request` can read everything about it:

```ts
async list(request: Request) {
  request.input("grade");            // the body's field, or the query string's if the body has none: `unknown`
  request.input("lines.0.amount");   // a dot path reaches into nested data
  request.string("search", "");      // as a string; the fallback if it's missing or not text
  request.integer("page", 1);        // as a whole number: "3" and 3 both give 3
  request.boolean("archived");       // true, 1, "1", "true", "on", "yes" are true; false, 0, "0", "false", "off", "no" are false
  request.only("name", "email");     // just those fields, nested as they were sent
  request.has("email");              // whether it was sent
  request.query("page");             // the query string alone (?page=2)
  request.header("authorization");   // a header, whatever the case of its name
  request.cookie("theme");
  request.route("student");          // a URL segment, `{student}`: usually it's the action's second argument instead
  request.ip();
  await request.user();              // whoever is signed in, or null
}
```

JSON bodies and form bodies (`application/x-www-form-urlencoded`) are both read before your action runs; a body over 1 MB is a `413`, JSON that doesn't parse is a `400`.

> **Mistake:** trusting `request.input(...)`. It is `unknown` on purpose: nothing has checked it. Use it for optional things (a search term, a page number) and **validate** everything you write to the database.

## Validating

Validation says what a request must look like and gives back only the data that passed, with its types. There are two ways to write it.

### In an action: `request.validate()`

```ts
async create(request: Request) {
  const data = await request.validate({
    first_name: "required|string|max:100",
    grade: "required|integer|between:1,12",
    status: "required|in:active,withdrawn",
  });

  data.grade;    // number
  data.status;   // "active" | "withdrawn"
}
```

If it fails, the client is answered `422` with every failing field:

```json
{ "message": "The first name field is required.", "errors": { "first_name": ["The first name field is required."] } }
```

and your action goes no further. It's `await`ed because a rule may look something up in the database.

### As a form request (better for anything you'll reuse, or that's long)

A form request is a class whose rules are what it extends. The controller says which action takes it, and the action is given it already checked ([Your first API](02-your-first-api.md#3-what-a-client-must-send) shows it in use). Here's one with most of what you'll need:

```ts
// app/Http/Requests/EnrolRequest.ts
import type { ValidationRule } from "@coven-js/coven";
import { FormRequest, Rule } from "@coven-js/coven";
import Student from "#app/Models/Student";

// A rule of our own: an object with `validate()`, put in an array beside the strings.
const noDigits: ValidationRule = {
  validate(attribute, value, fail) {
    if(typeof value == "string" && /\d/.test(value))
      fail(`The ${attribute} can't contain numbers.`);
  },
};

export default class EnrolRequest extends FormRequest.rules({
  first_name: ["required", "string", noDigits],
  email: ["required", "email", Rule.unique(Student)],
  guardian_id: ["nullable", "integer", Rule.exists("users", "id")],
  subjects: "required|array|min:1",
  "subjects.*": "string|max:50",
  starts_on: "nullable|date|after_or_equal:today",
}) {
  override async authorise() {
    return (await this.user()) !== null;
  }

  override messages() {
    return { "subjects.min": "Pick at least one subject." };
  }

  override attributes() {
    return { starts_on: "start date" };
  }
}
```

Then, in the controller, `static readonly requests = { enrol: EnrolRequest }` and `async enrol(request: EnrolRequest) { … }`.

What a form request does, in order:

1. `prepareForValidation()`: tidy the input first (`this.merge({ email: this.string("email").trim().toLowerCase() })`).
2. `authorise()`: return `false` and the client is answered `403 "This action is unauthorised."`. Here, only someone signed in.
3. the rules, with `messages()` and `attributes()` to word the failures. `422` if any fail.
4. `passedValidation()`, if you've written it, then your action.

In the action:

```ts
request.validated();                          // everything that passed, typed by the rules
request.validated("email");                   // one field
request.safe().only("first_name", "subjects");   // as Laravel's safe(): only(), except(), merge(), all()
```

Fields with no rule aren't in `validated()`, however much the client sent. That's the point: `Student.create(request.validated())` can't be made to set a column the client wasn't allowed to.

## The rules

A rule is a word, or a word and arguments (`max:100`, `in:a,b,c`, `between:1,12`), joined with `|`. These are Laravel's:

| Kind | Rules |
| --- | --- |
| must be there | `required`, `required_if`, `required_unless`, `required_with`, `required_with_all`, `required_without`, `required_without_all`, `present`, `filled`, `nullable`, `sometimes`, `prohibited` |
| type | `string`, `integer`, `numeric`, `decimal`, `boolean`, `array`, `json`, `email`, `url`, `uuid`, `ip`, `date`, `date_format` |
| text | `alpha`, `alpha_dash`, `alpha_num`, `lowercase`, `uppercase`, `starts_with`, `ends_with`, `regex`, `not_regex` |
| size | `min`, `max`, `between`, `size`, `digits`, `digits_between`, `gt`, `gte`, `lt`, `lte` |
| values | `in`, `not_in`, `same`, `different`, `confirmed`, `distinct`, `accepted`, `declined` |
| dates | `after`, `after_or_equal`, `before`, `before_or_equal` |
| flow | `bail` (stop a field at its first failure) |
| database | `Rule.unique(Model)`, `Rule.exists(table, column)` |

- A rule other than `required` is skipped for a field that wasn't sent or is blank; `nullable` also lets it be `null`; `sometimes` checks a field only when it's sent (use it for `PATCH`).
- `confirmed` expects a matching `password_confirmation` field.
- An array's items: `"subjects.*": "string|max:50"`. `*` is every item.
- A field with a number rule comes back as a number, and one with `boolean` as a boolean, even if it was sent as text in a form.

> **Mistake:** a typo in a rule. `"requird|email"` is a **type error**, shown by `npm run typecheck` (and by your editor). Node doesn't read types, so if you never typecheck, the typo only shows when the route is first called. Run `npm run typecheck`.

### `unique` and `exists`

```ts
email: ["required", "email", Rule.unique(Student)],                          // no other student has it
email: ["required", "email", Rule.unique(Student).ignore(student)],          // …except this one, when changing it
teacher_id: ["required", Rule.exists(Teacher, "id").where("active", true)],  // a teacher that's there
```

They go in an array beside the strings. In a form request the rules are fixed when the class is written, so a rule that needs this request's student (`ignore(student)`) can't be there; do what [chapter 2](02-your-first-api.md#5-the-controller) does: check by hand in the action and throw a `ValidationError`.

```ts
throw new ValidationError({ email: ["A student with this email already exists."] });
```

### Your own rule

An object with a `validate(attribute, value, fail)` method goes in an array beside the strings (see `noDigits` above). `fail(message)` fails it. It may be `async`.

### Your own words

```ts
override messages() {
  return {
    "subjects.min": "Pick at least one subject.",   // one field's rule
    "required": "The :attribute is needed.",        // every field's rule
  };
}

override attributes() {
  return { starts_on: "start date" };                // the name used in the default messages
}
```

or `request.validate(rules, { messages, attributes })`.

## Validating outside a request

```ts
import { validate } from "@coven-js/coven";

const data = await validate({ email: "ama@example.test" }, { email: "required|email" });   // throws a ValidationError if it fails
```

For a rule file, a CSV import, a command: anywhere there's data to check. A `ValidationError` thrown inside a request is answered `422`.

**Next: [Responses and resources](04-responses-and-resources.md).**

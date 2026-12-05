// Validation (H7): Laravel's rules and their messages, how a field's rules run, wildcards, the app's messages,
// names and rules, and the validated data — only the fields with rules, typed as their rules say.
import { check } from "@coven-js/suite/check";

const { validate, ValidationError, Validator } = await import("@coven-js/validation");

// The messages for one field, or none.
const messagesOf = async (rules, data, field = Object.keys(rules)[0]) => (await new Validator(data, rules).errors())[field] ?? [];
const failsWith = async (rule, value, expected, extra = {}) => {
  const messages = await messagesOf({ field: rule }, { field: value, ...extra }, "field");

  return messages.join(" | ") == expected || `${rule} on ${JSON.stringify(value)}: ${messages.join(" | ") || "passed"}`;
};
const passes = async (rule, value, extra = {}) => (await messagesOf({ field: rule }, { field: value, ...extra }, "field")).length == 0 || `${rule} on ${JSON.stringify(value)} failed`;
const all = async checks => {
  const results = await Promise.all(checks);
  const wrong = results.filter(result => result !== true);

  return [wrong.length == 0, wrong.join("\n")];
};

// ---------- The validated data ----------
const validated = await validate({
  email: "a@b.co",
  age: "42",
  remember: "1",
  status: "sent",
  lines: [{ account: "1010", memo: null, extra: "dropped" }, { account: 2020 }],
  tags: ["a", "b"],
  address: { city: "Accra", zip: "dropped" },
  unruled: "dropped",
}, {
  email: "required|email|max:255",
  age: "nullable|integer|min:0",
  remember: "boolean",
  status: "required|in:draft,sent",
  nickname: "nullable|string",
  lines: "required|array|min:1",
  "lines.*.account": "required|integer",
  "lines.*.memo": "nullable|string",
  tags: "array",
  "tags.*": "string",
  address: "required",
  "address.city": "required|string",
});
check("validate(): only the fields with rules, nested as their keys say, a missing optional one left out", JSON.stringify(validated) == '{"email":"a@b.co","age":42,"remember":true,"status":"sent","lines":[{"account":1010,"memo":null},{"account":2020}],"tags":["a","b"],"address":{"city":"Accra"}}', JSON.stringify(validated));
check("…a number rule's value a number and a boolean rule's a boolean, as their types say", validated.age === 42 && validated.remember === true && validated.lines[0].account === 1010);

// ---------- Each rule's message ----------
check("required: missing, null, blank text, an empty array", ...await all([
  failsWith("required", undefined, "The field field is required."),
  failsWith("required", null, "The field field is required."),
  failsWith("required", "  ", "The field field is required."),
  failsWith("required", [], "The field field is required."),
  passes("required", 0),
  passes("required", false),
]));
check("the type rules", ...await all([
  failsWith("string", 5, "The field field must be a string."),
  failsWith("integer", "4.5", "The field field must be an integer."),
  passes("integer", "-12"),
  failsWith("numeric", "abc", "The field field must be a number."),
  passes("numeric", "1.5e3"),
  failsWith("boolean", "yes", "The field field must be true or false."),
  passes("boolean", "0"),
  failsWith("array", "x", "The field field must be an array."),
  failsWith("array:a,b", { a: 1, c: 2 }, "The field field must be an array."),
  passes("array:a,b", { a: 1 }),
  failsWith("decimal:0,2", "1.234", "The field field must have 0-2 decimal places."),
  passes("decimal:2", "10.50"),
]));
check("the text rules", ...await all([
  failsWith("email", "nobody", "The field field must be a valid email address."),
  failsWith("url", "not a url", "The field field must be a valid URL."),
  passes("url", "https://ledger.test/invoices?page=2"),
  failsWith("uuid", "123", "The field field must be a valid UUID."),
  failsWith("ulid", "123", "The field field must be a valid ULID."),
  failsWith("ulid", "8ZZZZZZZZZZZZZZZZZZZZZZZZZ", "The field field must be a valid ULID."),
  failsWith("ulid", "01ARZ3NDEKTSV4RRFFQ69G5FAI", "The field field must be a valid ULID."),
  passes("ulid", "01ARZ3NDEKTSV4RRFFQ69G5FAV"),
  passes("ulid", "01arz3ndektsv4rrffq69g5fav"),
  failsWith("ip", "999.1.1.1", "The field field must be a valid IP address."),
  failsWith("json", "{", "The field field must be a valid JSON string."),
  failsWith("alpha", "abc1", "The field field must only contain letters."),
  failsWith("alpha_num", "ab-1", "The field field must only contain letters and numbers."),
  failsWith("alpha_dash", "ab 1", "The field field must only contain letters, numbers, dashes, and underscores."),
  passes("alpha", "Kwamé"),
  failsWith(["regex:/^[A-Z]+|[0-9]+$/"], "abc", "The field field format is invalid."),
  failsWith("not_regex:/^x/", "xyz", "The field field format is invalid."),
  failsWith("starts_with:INV-,BILL-", "CN-1", "The field field must start with one of the following: INV-, BILL-."),
  failsWith("ends_with:.pdf", "a.csv", "The field field must end with one of the following: .pdf."),
  failsWith("lowercase", "Abc", "The field field must be lowercase."),
  failsWith("uppercase", "Abc", "The field field must be uppercase."),
  failsWith("digits:4", "123", "The field field must be 4 digits."),
  failsWith("digits_between:2,3", "1234", "The field field must be between 2 and 3 digits."),
  failsWith("in:draft,sent", "paid", "The selected field is invalid."),
  failsWith("not_in:void", "void", "The selected field is invalid."),
]));
check("the size rules, by what they measure: a number with a number rule, an array's items, text's characters", ...await all([
  failsWith("string|min:3", "ab", "The field field must be at least 3 characters."),
  failsWith("integer|min:3", "2", "The field field must be at least 3."),
  failsWith("array|max:2", [1, 2, 3], "The field field must not have more than 2 items."),
  failsWith("numeric|between:1,5", 6, "The field field must be between 1 and 5."),
  failsWith("size:4", "abc", "The field field must be 4 characters."),
  passes("size:2", "é!"),
  failsWith("integer|gt:other", 3, "The field field must be greater than 5.", { other: 5 }),
  failsWith("numeric|lte:10", 11, "The field field must be less than or equal to 10."),
]));
check("the date rules: ISO 8601 dates, compared with a date, another field, today", ...await all([
  failsWith("date", "2026-02-30", "The field field must be a valid date."),
  passes("date", "2026-11-21T10:30:00Z"),
  failsWith("date_format:Y-m-d", "21/11/2026", "The field field must match the format Y-m-d."),
  passes("date_format:d/m/Y", "21/11/2026"),
  failsWith("date|after:start", "2026-01-01", "The field field must be a date after start.", { start: "2026-01-02" }),
  failsWith("date|before:2026-01-01", "2026-06-01", "The field field must be a date before 2026-01-01."),
  failsWith("date|after_or_equal:today", "2000-01-01", "The field field must be a date after or equal to today."),
]));
check("the rules about other fields", ...await all([
  failsWith("confirmed", "secret", "The field field confirmation does not match.", { field_confirmation: "other" }),
  failsWith("same:other_field", "a", "The field field must match other field.", { other_field: "b" }),
  failsWith("different:other", "a", "The field field and other must be different.", { other: "a" }),
  failsWith("required_if:status,sent,paid", "", "The field field is required when status is sent, paid.", { status: "sent" }),
  passes("required_if:status,sent", "", { status: "draft" }),
  failsWith("required_unless:status,draft", null, "The field field is required unless status is in draft.", { status: "sent" }),
  failsWith("required_with:a,b", undefined, "The field field is required when a / b is present.", { b: 1 }),
  failsWith("required_with_all:a,b", undefined, "The field field is required when a / b are present.", { a: 1, b: 1 }),
  passes("required_with_all:a,b", undefined, { a: 1 }),
  failsWith("required_without:a", undefined, "The field field is required when a is not present."),
  failsWith("required_without_all:a,b", undefined, "The field field is required when none of a / b are present."),
]));
check("accepted, declined, present, filled, prohibited", ...await all([
  failsWith("accepted", "no", "The field field must be accepted."),
  passes("accepted", "Yes"),
  failsWith("declined", true, "The field field must be declined."),
  failsWith("present", undefined, "The field field must be present."),
  passes("present", null),
  failsWith("filled", "", "The field field must have a value."),
  passes("filled", undefined),
  failsWith("prohibited", "x", "The field field is prohibited."),
]));

// ---------- How a field's rules run ----------
check("rules other than the implicit ones skip a missing or blank field, and a null one that's nullable", ...await all([
  passes("string|email", undefined),
  passes("email", ""),
  passes("nullable|integer", null),
  failsWith("integer", null, "The field field must be an integer."),
]));
check("a field's failures all, unless bail stops it at the first; a failed implicit rule stops it", ...await all([
  failsWith("string|email", 5, "The field field must be a string. | The field field must be a valid email address."),
  failsWith("bail|string|email", 5, "The field field must be a string."),
  failsWith("required|string", null, "The field field is required."),
]));
const sometimes = await new Validator({}, { nickname: "sometimes|required|string" }).passes();
check("sometimes: only when the field is there", sometimes && (await messagesOf({ nickname: "sometimes|required" }, { nickname: "" })).length == 1);

// ---------- Wildcards ----------
const lines = await new Validator({ lines: [{ account: 1, amount: "x" }, { account: 1, amount: "5" }], dates: [{ start: "2026-01-05", end: "2026-01-01" }] }, {
  "lines.*.account": "distinct",
  "lines.*.amount": "numeric",
  "dates.*.end": "date|after:dates.*.start",
}).errors();
check("a `*` key: each item's field by its index; distinct among them; another field's `*` the same item's", JSON.stringify(lines) == '{"lines.0.account":["The lines.0.account field has a duplicate value."],"lines.1.account":["The lines.1.account field has a duplicate value."],"lines.0.amount":["The lines.0.amount field must be a number."],"dates.0.end":["The dates.0.end field must be a date after dates.*.start."]}', JSON.stringify(lines));

// ---------- The app's messages, names and rules ----------
const named = await new Validator({ email: "", first_name: 5, lines: [{ amount: "x" }] }, { email: "required", first_name: "string", "lines.*.amount": "numeric" }, {
  messages: { "email.required": "We need your :attribute.", string: ":Attribute must be text.", "lines.*.amount.numeric": "Each :attribute must be a number." },
  attributes: { email: "email address", "lines.*.amount": "amount" },
}).errors();
check("messages by field (a `*` key's too) or by rule, and names for fields; first_name is \"first name\"", JSON.stringify(named) == '{"email":["We need your email address."],"first_name":["First name must be text."],"lines.0.amount":["Each amount must be a number."]}', JSON.stringify(named));

class EvenRule {
  validate(attribute, value, fail) {
    if(Number(value) % 2)
      fail("The :attribute must be even.");
  }
}

const asyncRule = {
  async validate(attribute, value, fail) {
    await new Promise(resolve => setTimeout(resolve, 1));

    if(value == "taken")
      fail("The :attribute has already been taken.");
  },
};
const implicitRule = { implicit: true, validate: (attribute, value, fail) => value === undefined && fail("The :attribute is needed by an implicit rule.") };
const custom = await new Validator({ count: 3, code: "taken" }, { count: ["required", new EvenRule()], code: ["string", asyncRule], other: [implicitRule] }).errors();
check("the app's rules in an array: objects with validate(), async too; an implicit one runs on a missing field", JSON.stringify(custom) == '{"count":["The count must be even."],"code":["The code has already been taken."],"other":["The other is needed by an implicit rule."]}', JSON.stringify(custom));

// ---------- Failing ----------
const thrown = await validate({ email: "x", lines: [{}, {}] }, { email: "required|email", "lines.*.account": "required" }).then(() => null, error => error);
check("validate() throws a ValidationError: each failing field's messages, and the first with how many more", thrown instanceof ValidationError && thrown.status == 422 && thrown.message == "The email field must be a valid email address. (and 2 more errors)" && Object.keys(thrown.errors).join() == "email,lines.0.account,lines.1.account");
const unknown = await validate({ a: 1 }, { a: "required|shiny" }).then(() => null, error => error);
check("a rule there's none of: an error saying so", unknown?.message == 'There\'s no validation rule named "shiny" (in "a").');

// ---------- Rule.unique() and Rule.exists() (H50) ----------
const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, Model } = await import("@coven-js/database");
const { Rule } = await import("@coven-js/validation");

const queries = [];
let counted = 0;
const driver = () => ({
  async query(sql, bindings) {
    queries.push(`${sql} | ${JSON.stringify(bindings)}`);

    return { rows: [{ total: counted }] };
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});
const lookupApp = new Application({ providers: [DatabaseServiceProvider], config: {} });
lookupApp.instance(DatabaseManager, new DatabaseManager({ default: "x", connections: { x: { driver: "mysql", host: "127.0.0.1", port: 3306, database: "d", username: "u", password: "" } } }, { driver }));

class Person extends Model.table("people", { keyType: "string" }) {}
const lookedUp = async (rules, data = { email: "a@b.co" }) => {
  queries.length = 0;

  return JSON.stringify(await new Validator(data, rules).errors());
};

counted = 0;
check("unique: a value no row has passes, asking the table of the field's own name", await lookedUp({ email: [Rule.unique("users")] }) == "{}" && queries[0] == 'select count(*) as total from `users` where `email` = ? | ["a@b.co"]', queries[0]);
counted = 1;
check("unique: a value a row has fails as taken", await lookedUp({ email: [Rule.unique("users")] }) == '{"email":["The email has already been taken."]}');
await lookedUp({ email: [Rule.unique(Person, "mail").ignore(7).where("school_id", 3).where("deleted_at", null)] });
check("unique: a model's table and key, a column given, conditions, a row left out and null columns", queries[0] == 'select count(*) as total from `people` where `mail` = ? and `school_id` = ? and `deleted_at` is null and `id` <> ? | ["a@b.co",3,7]', queries[0]);
await lookedUp({ email: [Rule.unique("users").ignore({ getKey: () => 9, getKeyName: () => "uid" })] });
check("unique: a model to ignore gives its own key", queries[0].endsWith('and `uid` <> ? | ["a@b.co",9]'), queries[0]);
check("unique: a field in a list asks of the column that's its name", (await lookedUp({ "lines.*.code": [Rule.unique("lines")] }, { lines: [{ code: "x" }] }), queries[0].includes("where `code` = ?")), queries[0]);
counted = 0;
check("exists: a value no row has fails as invalid", await lookedUp({ teacher_id: [Rule.exists("teachers", "id")] }, { teacher_id: 4 }) == '{"teacher_id":["The selected teacher id is invalid."]}');
counted = 2;
check("exists: a value a row has passes", await lookedUp({ teacher_id: [Rule.exists("teachers", "id").where("active", true)] }, { teacher_id: 4 }) == "{}" && queries[0] == 'select count(*) as total from `teachers` where `id` = ? and `active` = ? | [4,true]', queries[0]);
const unsafe = await new Validator({ email: "a" }, { email: [Rule.unique("users; drop table users")] }).errors().then(() => null, error => error);
check("a table or column that isn't a name is refused, not sent", unsafe?.message.includes("isn't a name a rule can look up"), unsafe?.message);

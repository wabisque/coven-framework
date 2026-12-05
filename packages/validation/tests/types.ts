// What TypeScript makes of validation (H7): the validated data typed from the rule strings — required or
// not, nullable, the type rules, `in`, nested keys and `*` — and rule objects in arrays. Checked by
// `tsc -p packages/validation/tests`, never run.
import type { ValidationRule } from "@coven-js/validation";
import { validate, Validator } from "@coven-js/validation";

const unique: ValidationRule = {
  async validate(_attribute, value, fail) {
    if(value == "taken")
      fail("The :attribute has already been taken.");
  },
};

const data = await validate({}, {
  email: "required|email|max:255",
  name: ["required", "string", unique],
  age: "nullable|integer|min:0",
  remember: "boolean",
  terms: "accepted",
  status: "required|in:draft,sent",
  price: "required|decimal:0,2",
  notes: "max:500",
  lines: "required|array|min:1",
  "lines.*.account": "required|integer",
  "lines.*.memo": "nullable|string",
  tags: "array",
  "tags.*": "string",
  address: "required",
  "address.city": "required|string",
});

export const email: string = data.email;
export const name: string = data.name;
export const age: number | null | undefined = data.age;
export const remember: boolean | undefined = data.remember;
export const terms: boolean = data.terms;
export const status: "draft" | "sent" = data.status;
export const price: number = data.price;
export const notes: unknown = data.notes;
export const account: number | undefined = data.lines[0]?.account;
export const memo: string | null | undefined = data.lines[0]?.memo;
export const tag: string | undefined = data.tags?.[0];
export const city: string = data.address.city;

export const fromClass: { code: string } = await new Validator({}, { code: "required|string" }).validate();

// @ts-expect-error A field with no rules isn't there.
export const missing = data.nope;
// @ts-expect-error An optional field may be undefined.
export const sure: boolean = data.remember;
// @ts-expect-error `in` gives its values.
export const other: "paid" = data.status;
// @ts-expect-error A field nothing types is unknown.
export const text: string = data.notes;

// A rule string that names no rule there is, an error where it's written (H50).
// @ts-expect-error "requird" is no rule
await validate({}, { email: "requird|email" });
// @ts-expect-error a misspelt rule in an array, with parameters
await validate({}, { email: ["required", "mx:5"] });
await validate({}, { email: ["required", "max:5", unique], other: "bail|nullable|sometimes|in:a,b" });
const dynamic: string = "anything";
await validate({}, { email: dynamic });

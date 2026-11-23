import type { Rules, Validated, ValidatorOptions } from "#validation";
import Validator from "#validation/Validator";

// Validates data against rules (H7), as `Validator.make(data, rules)->validate()` does in Laravel: the
// validated data, typed from the rules, or a ValidationError (422) with every failing field's messages.
export function validate<const TRules extends Rules>(data: unknown, rules: TRules, options: ValidatorOptions = {}): Promise<Validated<TRules>> {
  return new Validator(data, rules, options).validate();
}

// A form request's rules (H24), as they're written: `rules({ email: "required|email" })` gives back the very
// object, its rules kept as the text they are, so `request.validated()` can be typed from them — a method's
// plain object literal would widen each to `string`.
export function rules<const TRules extends Rules>(rules: TRules): TRules {
  return rules;
}

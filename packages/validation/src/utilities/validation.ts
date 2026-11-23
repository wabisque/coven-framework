import type { Rules, Validated, ValidatorOptions } from "#validation";
import Validator from "#validation/Validator";

// Validates data against rules (H7), as `Validator.make(data, rules)->validate()` does in Laravel: the
// validated data, typed from the rules, or a ValidationError (422) with every failing field's messages.
export function validate<const TRules extends Rules>(data: unknown, rules: TRules, options: ValidatorOptions = {}): Promise<Validated<TRules>> {
  return new Validator(data, rules, options).validate();
}

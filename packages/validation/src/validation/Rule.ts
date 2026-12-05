import type { Source } from "#internal/lookup";
import ExistsRule from "#validation/ExistsRule";
import UniqueRule from "#validation/UniqueRule";

// The Rule facade (H50), as Laravel's `Rule`: the rules that need more than a string, which go in an array beside the strings (they don't change the type validated() has) —
//
//   email: ["required", "email", Rule.unique(User)],
//   teacher_id: ["required", Rule.exists(Teacher, "id").where("active", true)],
//
// Each is given a table's name or a model's class, and a column unless the field's own name is the column's.
export default class Rule {
  // The value isn't in the column yet: see UniqueRule.
  static unique(source: Source, column?: string): UniqueRule {
    return new UniqueRule(source, column ?? null);
  }

  // The value is in the column: see ExistsRule.
  static exists(source: Source, column?: string): ExistsRule {
    return new ExistsRule(source, column ?? null);
  }
}

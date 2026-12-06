import type { Rules, Validated, ValidationErrors, ValidatorOptions } from "#validation";
import ValidationError from "#validation/ValidationError";
import { expand, lookup, place } from "#internal/data";
import { FIELD_LIST, MESSAGES, OTHER_FIELD } from "#internal/messages";
import type { RuleContext } from "#internal/rules";
import { MARKERS, RULES, sizeKind } from "#internal/rules";
import type { Outcome, ParsedRule } from "#internal/validation";
import { coerce, isValidated, parseRules, withIndexes } from "#internal/validation";

// Validates data against rules (H7), as Laravel's Validator: each field's rules in order, a field's `*` keys
// over every item there, Laravel's messages (or the app's), and the validated data typed from the rules
// (Validated). Rules other than the implicit ones — required and its kin, present, filled, accepted,
// declined, prohibited — skip a field that's missing or blank, and one that's null when it's `nullable`; a
// `sometimes` field is validated only when it's there. A field stops at its first failure with `bail`, and
// after a failed implicit rule. It's async, as a rule of the app's may be (a database lookup).
//
// The validated data holds only the fields with rules, nested as their keys say. Unlike Laravel's, a number
// rule's value is a number and a boolean rule's a boolean, as their types say, a field from a form or query
// string being text.
export default class Validator<const TRules extends Rules> {
  private readonly data: unknown;
  private readonly rules: TRules;
  private readonly options: ValidatorOptions;
  private outcome: Promise<Outcome> | null = null;

  constructor(data: unknown, rules: TRules, options: ValidatorOptions = {}) {
    this.data = data;
    this.rules = rules;
    this.options = options;
  }

  async passes(): Promise<boolean> {
    return Object.keys((await this.run()).errors).length == 0;
  }

  async fails(): Promise<boolean> {
    return !await this.passes();
  }

  // Each failing field's messages, by its path (`lines.0.amount`).
  async errors(): Promise<ValidationErrors> {
    return (await this.run()).errors;
  }

  // The validated data, or a ValidationError (422) with every failing field's messages.
  async validate(): Promise<Validated<TRules>> {
    const { errors, validated } = await this.run();

    if(Object.keys(errors).length)
      throw new ValidationError(errors);

    if(!isValidated(validated, this.rules))
      throw new Error("The validated data isn't an object.");

    return validated;
  }

  private run() {
    this.outcome ??= this.check();

    return this.outcome;
  }

  private async check(): Promise<Outcome> {
    const errors: Record<string, string[]> = {};
    const validated: Record<string, unknown> = {};
    const patterns = Object.keys(this.rules).sort((a, b) => a.split(".").length - b.split(".").length);

    for(const pattern of patterns) {
      const parsed = parseRules(this.rules[pattern] ?? "");
      const names = new Set(parsed.flatMap(rule => rule.name === null ? [] : [rule.name]));
      const parent = patterns.some(other => other.startsWith(`${pattern}.`));

      for(const attribute of expand(this.data, pattern)) {
        const { present, value } = lookup(this.data, attribute);
        const failed: string[] = [];

        if(names.has("sometimes") && !present)
          continue;

        for(const rule of parsed) {
          if(rule.name !== null && MARKERS.has(rule.name))
            continue;

          const implicit = rule.name === null ? rule.rule.implicit === true : RULES[rule.name]?.implicit === true;
          const blank = !present || value === undefined || (typeof value == "string" && value.trim() === "") || (value === null && names.has("nullable"));

          if(!implicit && blank)
            continue;

          const messages = await this.apply(rule, attribute, pattern, present, value, names);

          failed.push(...messages);

          if(messages.length && (names.has("bail") || implicit))
            break;
        }

        if(failed.length)
          errors[attribute] = [...errors[attribute] ?? [], ...failed];
        else if(present)
          place(validated, attribute, parent && typeof value == "object" && value !== null ? Array.isArray(value) ? [] : {} : coerce(value, names));
      }
    }

    return { errors, validated };
  }

  // Runs one rule on a field, giving back its messages if it fails.
  private async apply(rule: ParsedRule, attribute: string, pattern: string, present: boolean, value: unknown, names: ReadonlySet<string>): Promise<string[]> {
    if(rule.name === null) {
      const messages: string[] = [];

      await rule.rule.validate(attribute, value, message => messages.push(this.format(message, attribute, pattern, {})), this.data);

      return messages;
    }

    const definition = RULES[rule.name];

    if(!definition)
      throw new Error(`There's no validation rule named "${rule.name}" (in "${pattern}").`);

    const context: RuleContext = {
      attribute,
      pattern,
      value,
      present,
      params: rule.params,
      names,
      other: path => lookup(this.data, withIndexes(path, pattern, attribute)),
      siblings: () => expand(this.data, pattern).map(path => lookup(this.data, path).value),
    };

    if(definition.passes(context))
      return [];

    const message = this.options.messages?.[`${attribute}.${rule.name}`]
      ?? this.options.messages?.[`${pattern}.${rule.name}`]
      ?? this.options.messages?.[rule.name];
    const builtIn = MESSAGES[rule.name];
    const template = message ?? (typeof builtIn == "string" ? builtIn : builtIn?.[sizeKind(context)]) ?? "The :attribute field is invalid.";
    const replacements: Record<string, string> = { ...definition.replacements?.(context) };

    if(OTHER_FIELD.has(rule.name))
      replacements["other"] = this.display(rule.params[0] ?? "", rule.params[0] ?? "");

    if(FIELD_LIST.has(rule.name))
      replacements["values"] = rule.params.map(param => this.display(param, param)).join(" / ");

    return [this.format(template, attribute, pattern, replacements)];
  }

  // A message with its placeholders filled: `:attribute` (and `:Attribute`, capitalised) the field's name,
  // the rest the rule's; longer names first, so `:values` isn't read as `:value` and an s.
  private format(template: string, attribute: string, pattern: string, replacements: Readonly<Record<string, string>>) {
    const name = this.display(attribute, pattern);
    const all: Record<string, string> = { ...replacements, attribute: name, Attribute: name.charAt(0).toUpperCase() + name.slice(1) };

    return Object.keys(all)
      .sort((a, b) => b.length - a.length)
      .reduce((message, key) => message.replaceAll(`:${key}`, all[key] ?? ""), template);
  }

  // What a field is called in messages: the app's name for it (by path, or by its rule's key), or its path
  // with underscores as spaces, as Laravel's.
  private display(attribute: string, pattern: string) {
    return this.options.attributes?.[attribute] ?? this.options.attributes?.[pattern] ?? attribute.replaceAll("_", " ");
  }
}

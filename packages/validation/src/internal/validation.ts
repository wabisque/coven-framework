import type { RuleList, Rules, Validated, ValidationErrors, ValidationRule } from "#validation";
import { isNumeric, NUMERIC, toNumber } from "#internal/rules";

// A rule as the validator runs it: a built-in one by name with its parameters, or an object of the app's.
export type ParsedRule = { readonly name: string; readonly params: readonly string[] } | { readonly name: null; readonly rule: ValidationRule };

// What a run of the validator finds: each failing field's messages, and the validated data.
export interface Outcome {
  readonly errors: ValidationErrors;
  readonly validated: Record<string, unknown>;
}

// A field's rules, read: a rule string split at `|`, or an array's strings (each one rule) and objects. A
// rule's parameters follow a colon, split at commas — but `regex`, `not_regex` and `date_format` take theirs
// whole.
export function parseRules(list: RuleList): ParsedRule[] {
  const parts = typeof list == "string" ? list.split("|") : list;

  return parts.flatMap((part): ParsedRule[] => {
    if(typeof part != "string")
      return [{ name: null, rule: part }];

    if(!part.trim())
      return [];

    const colon = part.indexOf(":");
    const name = (colon == -1 ? part : part.slice(0, colon)).trim();
    const rest = colon == -1 ? null : part.slice(colon + 1);
    const params = rest === null ? [] : ["regex", "not_regex", "date_format"].includes(name) ? [rest] : rest.split(",").map(param => param.trim());

    return [{ name, params }];
  });
}

// Another field's path, with a `*` in it read as this field's own index there: for `lines.3.end`, whose rule's
// key is `lines.*.end`, `lines.*.start` is `lines.3.start`.
export function withIndexes(path: string, pattern: string, attribute: string) {
  const indexes = pattern.split(".").flatMap((key, index) => key == "*" ? [attribute.split(".")[index] ?? "*"] : []);
  let next = 0;

  return path.split(".").map(key => key == "*" ? indexes[next++] ?? "*" : key).join(".");
}

// A field's value as its rules type it (see Validated): a number for a number rule, a boolean for a boolean
// one, accepted as true and declined as false.
export function coerce(value: unknown, names: ReadonlySet<string>): unknown {
  if(value === null || value === undefined)
    return value;

  if([...names].some(name => NUMERIC.has(name)) && isNumeric(value))
    return toNumber(value);

  if(names.has("accepted"))
    return true;

  if(names.has("declined"))
    return false;

  if(names.has("boolean"))
    return value === true || value === 1 || value === "1";

  return value;
}

// Whether data a validator made is what its rules say, which it is: every field in it passed them, and was
// given the type they say. It's what lets validate() give it back typed.
export function isValidated<TRules extends Rules>(data: unknown, _rules: TRules): data is Validated<TRules> {
  return typeof data == "object" && data !== null;
}

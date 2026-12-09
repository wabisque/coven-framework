export { default as ExistsRule } from "#validation/ExistsRule";
export { default as Rule } from "#validation/Rule";
export { default as UniqueRule } from "#validation/UniqueRule";
export { default as ValidationError } from "#validation/ValidationError";
export { default as Validator } from "#validation/Validator";

// Each field's validation messages, as a ValidationError carries them.
export type ValidationErrors = Readonly<Record<string, readonly string[]>>;

// A rule of an app's own (H7), as Laravel's ValidationRule: validate() calls `fail` with a message (`:attribute`
// in it is the field's name) when the value doesn't pass, and may be async — a database lookup. It runs only
// when the field has a value, unless it's `implicit`.
export interface ValidationRule {
  readonly implicit?: boolean;
  validate(attribute: string, value: unknown, fail: (message: string) => void, data: unknown): void | Promise<void>;
}

// A field's rules: Laravel's rule string (`"required|email|max:255"`), or an array of rule strings and rule
// objects (`["required", "string", new UniqueCode()]`), which a regex with a `|` in it needs.
export type RuleList = string | readonly (string | ValidationRule)[];

// The rules, by field: a dot path, `*` for every item of an array (`"lines.*.amount"`).
export type Rules = Readonly<Record<string, RuleList>>;

// The rules there are, by name: what a rule string may name (H50), so a typo is an error where it's written, not at the first request.
export type KnownRule =
  | "dimensions" | "extensions" | "file" | "image" | "mimes" | "mimetypes"
  | "accepted" | "after" | "after_or_equal" | "alpha" | "alpha_dash" | "alpha_num" | "array" | "before"
  | "before_or_equal" | "between" | "boolean" | "confirmed" | "date" | "date_format" | "decimal" | "declined"
  | "different" | "digits" | "digits_between" | "distinct" | "email" | "ends_with" | "filled" | "gt"
  | "gte" | "in" | "integer" | "ip" | "json" | "lowercase" | "lt" | "lte"
  | "max" | "min" | "not_in" | "not_regex" | "numeric" | "present" | "prohibited" | "regex"
  | "required" | "required_if" | "required_unless" | "required_with" | "required_with_all" | "required_without" | "required_without_all" | "same"
  | "size" | "starts_with" | "string" | "ulid" | "uppercase" | "url" | "uuid" | "bail"
  | "nullable" | "sometimes";

// The rule strings of a field's rules that name no rule there is (a rule string that isn't a literal, or `""`, is let through).
type Misspelt<TList> = RuleStrings<TList> extends infer IRule
  ? IRule extends string ? string extends IRule ? never : IRule extends "" ? never : RuleName<IRule> extends KnownRule ? never : RuleName<IRule> : never
  : never;

// What the rules given must be (`rules: TRules & Checked<TRules>`): themselves, unless a rule string names no rule there is, which then must be an error saying so.
export type Checked<TRules extends Rules> = {
  [TKey in keyof TRules]: [Misspelt<TRules[TKey]>] extends [never] ? TRules[TKey] : TRules[TKey] & { readonly [TMessage in `There's no validation rule named "${Misspelt<TRules[TKey]>}"`]: never };
};

export interface ValidatorOptions {
  // Messages of the app's own, by `field.rule` (`"lines.*.amount.numeric"` too) or by rule (`"required"`).
  messages?: Readonly<Record<string, string>>;
  // What fields are called in messages, by field (`"lines.*.amount"` too): `{ email: "email address" }`.
  attributes?: Readonly<Record<string, string>>;
}

// ---------- The validated data's type, read from the rules by TypeScript (H7) ----------

// What validation gives back: each field with its rules, nested as its dot path says — `"lines.*.amount"`
// makes `lines` an array of `{ amount }` — typed by its rules. A field is there for sure with `required`,
// `accepted`, `declined` or `present`, and may be left out otherwise; `nullable` adds null. `boolean`,
// `accepted` and `declined` make a boolean; `integer`, `numeric` and `decimal` a number; `array` an array;
// `in:draft,sent` "draft" | "sent"; `string`, `email`, `url`, `uuid`, `ulid`, `date` and the rest of the text rules a
// string; nothing that says, `unknown`.
export type Validated<TRules extends Rules> = Shape<TRules>;

type Flatten<TObject> = { [TKey in keyof TObject]: TObject[TKey] } & {};

// A rule list's rules, one by one (`"required|max:3"` is "required" | "max:3"), and their names.
type RuleStrings<TList> = TList extends string ? Split<TList> : TList extends readonly unknown[] ? Split<Extract<TList[number], string>> : never;
type Split<TText extends string> = TText extends `${infer IHead}|${infer IRest}` ? IHead | Split<IRest> : TText;
type RuleName<TRule extends string> = TRule extends `${infer IName}:${string}` ? IName : TRule;
type Has<TList, TNames extends string> = [Extract<RuleName<RuleStrings<TList>>, TNames>] extends [never] ? false : true;
type InValues<TList> = RuleStrings<TList> extends infer IRule ? IRule extends `in:${infer IValues}` ? SplitComma<IValues> : never : never;
type SplitComma<TText extends string> = TText extends `${infer IHead},${infer IRest}` ? IHead | SplitComma<IRest> : TText;

type TextRule = "string" | "email" | "url" | "uuid" | "ulid" | "ip" | "json" | "date" | "date_format" | "alpha" | "alpha_num" | "alpha_dash"
  | "regex" | "starts_with" | "ends_with" | "lowercase" | "uppercase" | "confirmed";

// What the file rules make a field: the HTTP package says (as it does for a request's session), by declaring `file` here.
export interface ValidatedTypes {}

type FileType = ValidatedTypes extends { file: infer IFile } ? IFile : unknown;

type Scalar<TList> =
  Has<TList, "file" | "image" | "mimes" | "mimetypes" | "extensions" | "dimensions"> extends true ? FileType
  : Has<TList, "boolean" | "accepted" | "declined"> extends true ? boolean
  : Has<TList, "integer" | "numeric" | "decimal"> extends true ? number
  : Has<TList, "array"> extends true ? unknown[]
  : [InValues<TList>] extends [never] ? Has<TList, TextRule> extends true ? string : unknown
  : InValues<TList>;

type Nullable<TList, TValue> = Has<TList, "nullable"> extends true ? TValue | null : TValue;
type IsRequired<TList> = Has<TList, "required" | "accepted" | "declined" | "present">;

type Top<TKey> = TKey extends `${infer IHead}.${string}` ? IHead : TKey;
type Children<TRules extends Rules, TKey extends string> = {
  [TChild in keyof TRules & string as TChild extends `${TKey}.${infer IRest}` ? IRest : never]: TRules[TChild];
};
type RulesOf<TRules extends Rules, TKey extends string> = TKey extends keyof TRules ? TRules[TKey] : "";
type HasKeys<TObject> = [keyof TObject] extends [never] ? false : true;

type FieldValue<TRules extends Rules, TKey extends string> = Nullable<RulesOf<TRules, TKey>, HasKeys<Children<TRules, TKey>> extends true
  ? "*" extends Top<keyof Children<TRules, TKey>> ? Item<Children<TRules, TKey>>[] : Shape<Children<TRules, TKey>>
  : Scalar<RulesOf<TRules, TKey>>>;

type Item<TRules extends Rules> = HasKeys<Children<TRules, "*">> extends true ? Shape<Children<TRules, "*">> : Scalar<RulesOf<TRules, "*">>;

type Shape<TRules extends Rules> = Flatten<
  { [TKey in Top<keyof TRules & string> as IsRequired<RulesOf<TRules, TKey>> extends true ? TKey : never]: FieldValue<TRules, TKey> }
  & { [TKey in Top<keyof TRules & string> as IsRequired<RulesOf<TRules, TKey>> extends true ? never : TKey]?: FieldValue<TRules, TKey> }
>;

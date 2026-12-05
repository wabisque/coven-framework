import type { Checked, Rules, Validated } from "@coven-js/validation";
import type { RulesRequest } from "#http";
import HttpError from "#http/HttpError";
import Request from "#http/Request";
import ValidatedInput from "#http/ValidatedInput";

// A form request (H24), as Laravel's: the request a controller's method is given, which says who may make it
// and what it must send. Its rules are the class it extends — `class LoginRequest extends
// FormRequest.rules({ … })` — so validated() is typed from them everywhere, inside the class too; a
// controller names it for a method (`static readonly requests = { store: LoginRequest }`), and the router
// makes it from the request matched, checks authorise() (403 when it's false) and validates its input
// against the rules (422) before the method runs.
export default abstract class FormRequest<TRules extends Rules = Rules> extends Request<FieldName<keyof TRules & string>> {
  private validatedData: Validated<TRules> | null = null;

  // Made from the request the route matched: its input, route parameters, session and user are this one's.
  constructor(request: Request) {
    super(request);
  }

  // A form request class to extend, its rules these, kept as they're written, and validated() typed by them.
  // Rules that depend on the request go in as rule objects, in an array, which don't change the type.
  static rules<const TRules extends Rules>(rules: TRules & Checked<TRules>): abstract new (request: Request) => RulesRequest<TRules> {
    abstract class Ruled extends FormRequest<TRules> {
      rules(): TRules {
        return rules;
      }
    }

    return Ruled;
  }

  abstract rules(): TRules;

  // Whether the request may be made at all — `(await this.user())?.id == this.route("user")` — checked before
  // its input is; true unless said.
  authorise(): boolean | Promise<boolean> {
    return true;
  }

  // Messages of the request's own, by `field.rule` or by rule, as the validator takes them.
  messages(): Readonly<Record<string, string>> {
    return {};
  }

  // What fields are called in messages: `{ email: "email address" }`.
  attributes(): Readonly<Record<string, string>> {
    return {};
  }

  // The validated input, typed from the rules; or a field of it.
  validated(): Validated<TRules>;
  validated<TKey extends keyof Validated<TRules> & string>(key: TKey): Validated<TRules>[TKey];
  validated(key?: string): unknown {
    const data = this.validatedData;

    if(data === null)
      throw new Error(`${this.constructor.name} hasn't been validated yet: name it in its controller's \`requests\`, for the method it's given to, and the router validates it.`);

    return key === undefined ? data : Reflect.get(data, key);
  }

  // The validated input as Laravel's `safe()` gives it (H50): `only()`, `except()`, `merge()` and the rest, typed by the rules.
  safe(): ValidatedInput<Validated<TRules>> {
    return new ValidatedInput(this.validated());
  }

  // Makes ready, authorises and validates the request, in Laravel's order, as the router does before the
  // controller's method runs: prepareForValidation(), authorise() — failedAuthorisation() when false — then
  // the rules, then passedValidation().
  async validateResolved(): Promise<void> {
    await this.load();
    await this.prepareForValidation();

    if(!await this.authorise())
      this.failedAuthorisation();

    this.validatedData = await this.validate(this.rules(), { messages: this.messages(), attributes: this.attributes() });
    await this.passedValidation();
  }

  // Tidies the input before it's validated — `this.merge({ email: this.string("email").trim() })`.
  protected prepareForValidation(): unknown {
    return undefined;
  }

  // Runs once the input has passed, before the controller's method.
  protected passedValidation(): unknown {
    return undefined;
  }

  // What's thrown when authorise() says no: a 403, "This action is unauthorised.", as Laravel's.
  protected failedAuthorisation(): never {
    throw new HttpError(403, "This action is unauthorised.");
  }
}

// The input's fields a rules' keys name: `lines.*.account` is the field `lines`.
type FieldName<TKey extends string> = TKey extends `${infer IHead}.${string}` ? IHead : TKey;

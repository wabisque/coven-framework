import type { Rules, Validated } from "@hex-js/validation";
import type { RulesOf } from "#http";
import HttpError from "#http/HttpError";
import Request from "#http/Request";

// A form request (H24), as Laravel's: the request a controller's method is given, which says who may make it
// and what it must send. A route names it after the method — `[SessionController, "store", LoginRequest]` —
// and the router makes it from the request matched, checks authorize() (403 when it's false) and validates the
// input against rules() (422) before the method runs; the method then reads `request.validated()`, typed from
// the rules, which rules() writes with `rules({ … })` so their text is kept.
export default abstract class FormRequest extends Request {
  private validatedData: Readonly<Record<string, unknown>> | null = null;

  // Made from the request the route matched: its input, route parameters, session and user are this one's.
  constructor(request: Request) {
    super(request);
  }

  abstract rules(): Rules;

  // Whether the request may be made at all — `(await this.user())?.id == this.route("user")` — checked before
  // its input is; true unless said.
  authorize(): boolean | Promise<boolean> {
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

  // The validated input, typed from rules(); or a field of it.
  validated(): Validated<RulesOf<this>>;
  validated<TKey extends keyof Validated<RulesOf<this>> & string>(key: TKey): Validated<RulesOf<this>>[TKey];
  validated(key?: string): unknown {
    const data = this.validatedData;

    if(data === null)
      throw new Error(`${this.constructor.name} hasn't been validated yet: name it in a route's action, after the method, and the router validates it.`);

    return key === undefined ? data : data[key];
  }

  // Makes ready, authorizes and validates the request, in Laravel's order, as the router does before the
  // controller's method runs: prepareForValidation(), authorize() — failedAuthorization() when false — then
  // the rules, then passedValidation().
  async validateResolved(): Promise<void> {
    await this.load();
    await this.prepareForValidation();

    if(!await this.authorize())
      this.failedAuthorization();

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

  // What's thrown when authorize() says no: a 403, "This action is unauthorized.", as Laravel's.
  protected failedAuthorization(): never {
    throw new HttpError(403, "This action is unauthorized.");
  }
}

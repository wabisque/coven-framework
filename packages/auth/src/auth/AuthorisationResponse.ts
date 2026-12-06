import AuthorisationError from "#auth/AuthorisationError";

// What a policy answers (H25), as Laravel's Illuminate\Auth\Access\Response: allowed or denied, and why, in the
// policy's words — `return this.deny("Only the owner can change or remove an admin.")`. Gate.inspect() gives
// one; Gate.authorise() throws its AuthorisationError when it's a denial.
export default class AuthorisationResponse {
  private readonly allowing: boolean;
  private readonly words: string | null;

  private constructor(allowed: boolean, message: string | null) {
    this.allowing = allowed;
    this.words = message;
  }

  static allow(message: string | null = null): AuthorisationResponse {
    return new AuthorisationResponse(true, message);
  }

  static deny(message: string | null = null): AuthorisationResponse {
    return new AuthorisationResponse(false, message);
  }

  allowed(): boolean {
    return this.allowing;
  }

  denied(): boolean {
    return !this.allowing;
  }

  // Why, if the policy said; null when it only said yes or no.
  message(): string | null {
    return this.words;
  }

  // Itself when it allows; otherwise its AuthorisationError, thrown: a 403 with its words, or Laravel's
  // "This action is unauthorised." without any.
  authorise(): this {
    if(this.denied())
      throw new AuthorisationError(this.words ?? undefined, this);

    return this;
  }
}

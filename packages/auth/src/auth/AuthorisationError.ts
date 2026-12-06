import type AuthorisationResponse from "#auth/AuthorisationResponse";

// What's thrown when a policy says no (H25), as Laravel's AuthorisationException: 403, in the policy's words or
// "This action is unauthorised.", unreported — the error handler answers its `httpStatus`.
export default class AuthorisationError extends Error {
  readonly httpStatus = 403;
  // The policy's answer it was thrown for, when there was one.
  readonly response: AuthorisationResponse | null;

  constructor(message = "This action is unauthorised.", response: AuthorisationResponse | null = null) {
    super(message);
    this.name = "AuthorisationError";
    this.response = response;
  }
}

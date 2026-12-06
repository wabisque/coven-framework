// What a request without a signed-in user gets where one is needed (H20), as Laravel's AuthenticationException:
// 401, "Unauthenticated.", unreported — the error handler answers its `httpStatus`.
export default class AuthenticationError extends Error {
  readonly httpStatus = 401;
  // The guards it was checked against.
  readonly guards: readonly string[];

  constructor(guards: readonly string[] = [], message = "Unauthenticated.") {
    super(message);
    this.name = "AuthenticationError";
    this.guards = guards;
  }
}

import type { ValidationErrors } from "#validation";

// Input that didn't pass validation (H5, H7): each field's messages, rendered as a 422 in Laravel's shape,
// `{ message, errors: { email: ["The email field is required."] } }`, which Ledger's front end maps onto its
// ApiError. Its message is the first error's, with how many more there are.
export default class ValidationError extends Error {
  override name = "ValidationError";
  readonly status = 422;
  readonly errors: ValidationErrors;

  constructor(errors: ValidationErrors, message?: string) {
    const messages = Object.values(errors).flat();
    const more = messages.length - 1;

    super(message ?? `${messages[0] ?? "The given data was invalid."}${more > 0 ? ` (and ${more} more error${more == 1 ? "" : "s"})` : ""}`);
    this.errors = errors;
  }
}

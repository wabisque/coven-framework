import type { Request, Response } from "@coven-js/http";
import { HttpError } from "@coven-js/http";
import type { Next } from "@coven-js/routing";
import type AuthManager from "#auth/AuthManager";
import { isVerified } from "#internal/auth";

// The `verified` middleware (H20), as Laravel's EnsureEmailIsVerified: a route only for a signed-in user whose
// email is confirmed — hasVerifiedEmail(), or `email_verified_at` set — or 403, "Your email address is not
// verified.". After `auth`.
export default class EnsureEmailIsVerified {
  private readonly auth: AuthManager;

  constructor(auth: AuthManager) {
    this.auth = auth;
  }

  async handle(request: Request, next: Next, guard?: string): Promise<Response> {
    const user = await this.auth.guard(guard).user();

    if(!user || !isVerified(user))
      throw new HttpError(403, "Your email address is not verified.");

    return next(request);
  }
}

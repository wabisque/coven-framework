import type { Container } from "@coven-js/container";
import type { Request, Response } from "@coven-js/http";
import { HttpError } from "@coven-js/http";
import type { Next } from "#routing";
import { appKey, validSignature } from "#internal/signing";

// The `signed` middleware (H22), as Laravel's ValidateSignature (`signed:relative`): a route only for a URL the
// app signed — URL.signedRoute() or temporarySignedRoute() — not changed since and not expired, or 403,
// "Invalid signature.".
export default class ValidateSignature {
  private readonly app: Container;

  constructor(app: Container) {
    this.app = app;
  }

  async handle(request: Request, next: Next): Promise<Response> {
    if(!validSignature(appKey(this.app), request.path, request.url.searchParams))
      throw new HttpError(403, "Invalid signature.");

    return next(request);
  }
}

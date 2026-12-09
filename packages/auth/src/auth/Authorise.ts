import type { Request, Response } from "@coven-js/http";
import type { Next } from "@coven-js/routing";
import type AuthManager from "#auth/AuthManager";
import AuthenticationError from "#auth/AuthenticationError";
import type AuthorisationGate from "#auth/AuthorisationGate";

// The `can` middleware (H71), as Laravel's Authorize: a route the signed-in user may use only if the ability named is theirs — `can:view-reports`, or with strings the ability is asked with, `can:view-term,2026` —
// else 403 in the ability's words. An ability defined on no model (Gate.define()); one that belongs to a model needs the model, which a middleware's text can't carry, so that's the controller's Gate.authorise().
// Someone not signed in is 401, as `auth`'s (and `abilities`'s): the front end learns to sign in, not that it was refused. A name never defined is an error, the first time the route is used. After `auth`, or
// without it: the check signs no one in.
export default class Authorise {
  private readonly auth: AuthManager;
  private readonly gate: AuthorisationGate;

  constructor(auth: AuthManager, gate: AuthorisationGate) {
    this.auth = auth;
    this.gate = gate;
  }

  async handle(request: Request, next: Next, ability?: string, ...args: string[]): Promise<Response> {
    if(!ability)
      throw new Error("The `can` middleware needs an ability: `can:view-reports`.");

    const guard = this.auth.guard();

    if(!await guard.check())
      throw new AuthenticationError([guard.name]);

    await Reflect.apply(this.gate.authorise, this.gate, [ability, ...args]);

    return next(request);
  }
}

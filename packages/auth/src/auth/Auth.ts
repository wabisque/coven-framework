import type { AnyModel } from "@coven-js/database";
import type { AuthUser, Credentials } from "#auth";
import type { Guard } from "#auth";
import type SessionGuard from "#auth/SessionGuard";
import { manager } from "#internal/auth";

// The Auth facade (H20), as Laravel's: the default guard of the request being answered — the kernel runs each
// in its own async context, so it's found wherever it's awaited — `await Auth.attempt({ email, password })`,
// `await Auth.user()`; `Auth.guard("admin")` for another. Signing in and out (attempt, login, logout…) is the session's: `Auth.guard("api")` of a token guard (H66) has only the user. Outside a request, an error.
export default class Auth {
  static guard(name?: string): Guard {
    return manager().guard(name);
  }

  // The session guard signing in and out is done through: the one named, or the default (or the first) of the configuration's.
  static sessionGuard(name?: string): SessionGuard {
    return manager().sessionGuard(name);
  }

  static user(): Promise<AuthUser | null> {
    return Auth.guard().user();
  }

  static id(): Promise<unknown> {
    return Auth.guard().id();
  }

  static check(): Promise<boolean> {
    return Auth.guard().check();
  }

  static guest(): Promise<boolean> {
    return Auth.guard().guest();
  }

  static attempt(credentials: Credentials): Promise<boolean> {
    return Auth.sessionGuard().attempt(credentials);
  }

  static validate(credentials: Credentials): Promise<boolean> {
    return Auth.sessionGuard().validate(credentials);
  }

  static login(user: AuthUser & AnyModel): Promise<void> {
    return Auth.sessionGuard().login(user);
  }

  static loginUsingId(id: number | string): Promise<AuthUser | null> {
    return Auth.sessionGuard().loginUsingId(id);
  }

  static logout(): Promise<void> {
    return Auth.sessionGuard().logout();
  }

  static shouldUse(name: string): void {
    manager().shouldUse(name);
  }
}


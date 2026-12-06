import type { AnyModel } from "@coven-js/database";
import type { AuthUser, Credentials } from "#auth";
import type SessionGuard from "#auth/SessionGuard";
import { manager } from "#internal/auth";

// The Auth facade (H20), as Laravel's: the default guard of the request being answered — the kernel runs each
// in its own async context, so it's found wherever it's awaited — `await Auth.attempt({ email, password })`,
// `await Auth.user()`; `Auth.guard("admin")` for another. Outside a request, an error.
export default class Auth {
  static guard(name?: string): SessionGuard {
    return manager().guard(name);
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
    return Auth.guard().attempt(credentials);
  }

  static validate(credentials: Credentials): Promise<boolean> {
    return Auth.guard().validate(credentials);
  }

  static login(user: AuthUser & AnyModel): Promise<void> {
    return Auth.guard().login(user);
  }

  static loginUsingId(id: number | string): Promise<AuthUser | null> {
    return Auth.guard().loginUsingId(id);
  }

  static logout(): Promise<void> {
    return Auth.guard().logout();
  }

  static shouldUse(name: string): void {
    manager().shouldUse(name);
  }
}


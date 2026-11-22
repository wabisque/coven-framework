import type { AnyModel } from "@hex-js/database";
import { currentRequest } from "@hex-js/http/internal/http";
import type { AuthUser, Credentials } from "#auth";
import AuthManager from "#auth/AuthManager";
import type SessionGuard from "#auth/SessionGuard";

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

function manager() {
  const current = currentRequest();

  if(!current)
    throw new Error("Auth answers for the request being answered, and there's none here: "
      + "use it in a route, a controller or middleware.");

  return current.scope.make(AuthManager);
}

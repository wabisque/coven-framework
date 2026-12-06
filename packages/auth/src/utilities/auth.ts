import Auth from "#auth/Auth";
import type SessionGuard from "#auth/SessionGuard";

// The helper `auth()`, as Laravel's (H50): the default guard of the request being answered, or the one named — `await auth().user()`, `await auth().check()`, `auth("admin").attempt(…)`.
// What the Auth facade's `Auth.guard()` gives; outside a request, an error.
export function auth(guard?: string): SessionGuard {
  return Auth.guard(guard);
}

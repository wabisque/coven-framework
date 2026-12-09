import type { Guard } from "#auth";
import Auth from "#auth/Auth";

// The helper `auth()`, as Laravel's (H50): the default guard of the request being answered, or the one named — `await auth().user()`, `await auth().check()`, `auth("api").token()`. A session
// guard also signs in and out: `Auth.sessionGuard()` gives one that does, and `auth("web")` is one at runtime. What the Auth facade's `Auth.guard()` gives; outside a request, an error.
export function auth(guard?: string): Guard {
  return Auth.guard(guard);
}

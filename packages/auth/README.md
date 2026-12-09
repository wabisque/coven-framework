# @coven-js/auth

Authentication and authorisation, as Laravel's `illuminate/auth`. Apps install [`@coven-js/coven`](../coven/README.md), which includes
this package.

```ts
// config/auth.ts
export default {
  defaults: { guard: "web" },
  guards: { web: { driver: "session", provider: "users" } },
  providers: { users: { driver: "model", model: User } },
};

declare module "@coven-js/coven" {
  interface CovenAuth {
    user: User;
  }
}
```

```ts
if(!await Auth.attempt({ email, password }))
  throw new ValidationError({ email: ["These credentials do not match our records."] });

await request.user();             // User | null, read once a request
await Auth.user();                // the same, anywhere in the request
await Auth.logout();

Route.get("/user", [UserController, "show"]).middleware("auth");
Route.post("/login", [LoginController, "store"]).middleware("guest");
```

- Signing in regenerates the session and keeps the user's key in it, with a fingerprint of their password —
  so changing the password signs every other session out.
- `auth` answers 401, `guest` 409, `verified` 403.

```ts
// A policy for a model, each ability a method
export default class MembershipPolicy extends Policy.for(Membership) {
  update(user: User, membership: Membership) {
    return membership.role == "owner" ? this.deny("The owner's role can't change.") : true;
  }
}

// CovenAuth names them, beside the user; a provider's boot() registers them
interface CovenAuth { user: User; policies: [MembershipPolicy] }
Gate.policies(MembershipPolicy);

await Gate.authorise("update", membership);   // checked against MembershipPolicy; 403 in its words

// Before any policy: administrators may do anything. `null` leaves it to the policy; `false` would deny.
Gate.before((user) => user.role == "admin" ? true : null);

// An ability on no model, named in CovenAuth's `abilities`: Gate.define(), asked by name, or a route's .can()
Gate.define("view-reports", (user) => user.role == "admin");
await Gate.allows("view-reports");
Route.get("/reports", reports).can("view-reports");   // 403 in its words, 401 for no one signed in
```

See [Authentication](../coven/README.md#authentication) and [Authorisation](../coven/README.md#authorisation) for more.

# @hex-js/auth

Authentication and authorisation, as Laravel's `illuminate/auth`. Apps install [`@hex-js/hex`](../hex/README.md), which includes
this package.

```ts
// config/auth.ts
export default {
  defaults: { guard: "web" },
  guards: { web: { driver: "session", provider: "users" } },
  providers: { users: { driver: "model", model: User } },
};

declare module "@hex-js/hex" {
  interface HexAuth {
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

// HexAuth names them, beside the user; a provider's boot() registers them
interface HexAuth { user: User; policies: [MembershipPolicy] }
Gate.policies(MembershipPolicy);

await Gate.authorise("update", membership);   // checked against MembershipPolicy; 403 in its words
```

See [Authentication](../hex/README.md#authentication) and [Authorisation](../hex/README.md#authorisation) for more.

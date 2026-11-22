# @hex-js/auth

Authentication, as Laravel's `illuminate/auth`. Apps install [`@hex-js/hex`](../hex/README.md), which includes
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

See [Authentication](../hex/README.md#authentication) for more.

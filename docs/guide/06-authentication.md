# Signing in

A new project comes with sign-in already working: register, log in, log out, who am I, forgot password, reset password, confirm email. They're all in one controller, `app/Http/Controllers/AuthenticationController.ts`, and its routes are in `routes/api.ts`. Read both. They're short, and they're yours to change.

| Method and path | Who | What it does |
|---|---|---|
| `GET /api/csrf-cookie` | anyone | gives the browser its CSRF cookie (explained below) |
| `POST /api/register` | guests | makes the account, signs it in, `201` and the user |
| `POST /api/login` | guests | `email` and `password`: the user |
| `POST /api/logout` | signed in | `204` |
| `GET /api/user` | signed in | the user (what a front end asks as it starts) |
| `POST /api/forgot-password` | guests | mails a reset link: always `204`, so nobody can tell who has an account |
| `POST /api/reset-password` | guests | `token`, `email`, `password`, `password_confirmation` |
| `POST /api/verify-email/{id}/{hash}` | anyone with the signed link | confirms the email |
| `POST /api/email/verification-notification` | signed in | mails the confirmation link again |

"Guests" means *not* signed in: someone who is gets `409 You're already signed in.`

## Two ways to be signed in

This is the one thing to understand, because it decides which one you use.

| | **Session** (cookie) | **Token** |
|---|---|---|
| For | a web page that is on **the same domain as the API** | a mobile app, a script, Postman, a page on **another domain** |
| The browser/client keeps | a cookie, which it sends by itself | a string, which your code sends as `Authorization: Bearer …` |
| CSRF check | yes | no, there's no cookie to forge |
| Comes with the project | **yes** | the module is there; **you write the endpoint** that hands one out |

The built-in routes above are the session way. If your front end is on `school.example.com` and your API is on `school.example.com/api` (the starter sets this up: nginx serves both, and Vite's proxy does the same while you develop), use the session way, and you needn't read the token section.

## The session way, and CSRF

### What CSRF is, in one paragraph

A browser sends your cookies to a site *whatever page made the request*. So an evil page could contain a form that posts to `school.example.com/api/students/4/delete`, and your browser would helpfully attach your login cookie. **CSRF protection** stops that: every request that *changes something* (anything but `GET`) must also carry a secret that only the real front end knows. An evil page can't read your cookies, so it can't send it.

### How Coven does it (the same as Laravel Sanctum)

1. The front end asks `GET /api/csrf-cookie`. The response sets two cookies: the session's, and **`XSRF-TOKEN`**, which holds the secret.
2. On every request that changes something, the front end copies the value of the `XSRF-TOKEN` cookie into a header named **`X-XSRF-TOKEN`**.
3. Coven compares the header with what the session holds. Same: go ahead. Missing or different: **`419 CSRF token mismatch.`**

Real front end code:

```js
await fetch("/api/csrf-cookie", { credentials: "include" });          // once, before the first POST

function xsrf() {                                                     // read it each time: it changes
  const pair = document.cookie.split("; ").find((c) => c.startsWith("XSRF-TOKEN="));
  return pair ? decodeURIComponent(pair.split("=")[1]) : "";
}

await fetch("/api/login", {
  method: "POST",
  credentials: "include",                                             // send and keep cookies
  headers: { "Content-Type": "application/json", Accept: "application/json", "X-XSRF-TOKEN": xsrf() },
  body: JSON.stringify({ email, password }),
});
```

`axios` does step 2 by itself (`axios.defaults.withCredentials = true` is all it needs). `Accept: application/json` makes sure errors come back as JSON, not a redirect or a web page.

### Why you get a 419

| You did | Why it fails |
|---|---|
| `POST` without asking `/api/csrf-cookie` first | there's no session, so no secret |
| didn't send `credentials: "include"` | the cookies aren't kept or sent |
| sent the header but not the cookie (or the cookie of another session) | the secret is of *that session*; they must travel together |
| the page is on another domain | the browser won't keep or send the cookie: use tokens |
| logged out, then posted with the old header | logging out gives a new secret; the cookie is refreshed in the response, so read it again |

### Postman (and any tool that isn't a browser)

Postman is **not** a browser page, and the session way is built for browsers. You *can* do it (call `GET /api/csrf-cookie`, then add a header `X-XSRF-TOKEN` holding the `XSRF-TOKEN` cookie's value, with Postman's cookie jar keeping the session cookie), but it's fiddly and you'll fight it. **Use a token** instead (next section): one header, no cookies, no CSRF.

## The token way

A token is a long string that stands for a user. Whoever holds it *is* that user, so treat it like a password. Only its SHA-256 hash is kept in the database, so a leaked table gives nobody a working token, and the client sees the real thing only once, when it's made.

### 1. Turn it on

```sh
node coven make:token-table    # a migration for `personal_access_tokens`
node coven migrate
```

Add a guard beside `web` in `config/auth.ts`:

```ts
guards: {
  web: { driver: "session", provider: "users" },
  api: { driver: "token", provider: "users" },      // add `expire: 60 * 24 * 30` to make them last 30 days
},
```

### 2. Write the endpoint that hands one out

Coven doesn't give you this one: *you* decide what proves who someone is (their password, an invitation, an admin's say-so). The usual one is "post your email and password, get a token":

```ts
// app/Http/Controllers/TokenController.ts
import type { Request } from "@coven-js/coven";
import { Hash, Token, ValidationError } from "@coven-js/coven";
import User from "#app/Models/User";

export default class TokenController {
  async store(request: Request) {
    const input = await request.validate({
      email: "required|email",
      password: "required|string",
      device_name: "required|string|max:60",
    });

    const user = await User.where("email", input.email).first();

    if(!user || !await Hash.check(input.password, user.password))
      throw new ValidationError({ email: ["Wrong email or password."] });

    const { plainText } = await Token.create(user, input.device_name, { abilities: ["*"] });

    return { token: plainText };       // "7|Yq…": show it now; it can't be read back
  }

  async destroy(request: Request) {
    const token = await Token.current();

    if(token)
      await Token.revoke((await request.user())!, token.id);

    return null;
  }
}
```

The route has to sit **outside the session middleware**: a client with no token yet has no cookie and no CSRF secret either.

```ts
import { Route, StartSession, ValidateCsrfToken } from "@coven-js/coven";

Route.post("/token", [TokenController, "store"])
  .withoutMiddleware(StartSession, ValidateCsrfToken)
  .middleware("throttle:6,1,token");                   // 6 tries a minute: it's a password check
```

> **Mistake:** forgetting `.withoutMiddleware(...)`. Then `POST /api/token` answers `419` for everyone, since a first-time client can't have a CSRF secret.

### 3. Use it

```
POST /api/token            {"email":"…","password":"…","device_name":"postman"}   →  {"token":"7|Yq…"}
GET  /api/students         Authorization: Bearer 7|Yq…
```

In Postman: *Authorization* tab → *Bearer Token* → paste it.

Routes accept a token by naming its guard:

```ts
Route.middleware("auth:api").group(() => { … });        // a token only; no token: 401
Route.middleware("auth:web,api").group(() => { … });    // the page's session *or* a token: whichever has a user
```

The existing `Route.middleware("auth")` group uses the default guard (`web`, the session), so a token **doesn't** open those routes until you move them to `auth:web,api`.

> **Mistake:** sending the token *and* a stale session cookie (for example from a browser). A request with the session cookie is treated as the browser's, whatever else it carries, and gets the CSRF check. Tokens are for clients with no cookie.

### Abilities: tokens that can only do some things

```ts
await Token.create(user, "grade-sync", { abilities: ["grades:read"] });
```

```ts
Route.get("/grades", [GradeController, "list"]).middleware("ability:grades:read,grades:write");    // any one of them
Route.post("/grades", [GradeController, "create"]).middleware("abilities:grades:write");           // all of them: 403 otherwise
```

`await Token.can("grades:read")` asks inside an action. The page's own session passes everything, as it's the app itself.

### Managing them

```ts
await Token.for(user);                // their tokens, newest first (never the secrets)
await Token.revoke(user, tokenId);    // take one back
await Token.revokeAll(user);          // sign every device out
await Token.current();                // the token this request came with: name, abilities, lastUsedAt, expiresAt
```

If you gave tokens an end (`expire`), schedule `AccessTokenRepository.deleteExpired()` to clear the dead ones (see the scheduler chapter).

### Extra columns on a token

A token can carry columns of your own: the school it was made for, the device, anything the app wants to know when the token comes back. Add them to the table (`make:token-table` writes the standard columns; the rest is yours), then give them to `Token.create()`:

```ts
// a migration, after the token table's
await Schema.table("personal_access_tokens", (table) => {
  table.bigInteger("school_id").unsigned().nullable();
  table.string("device").default("unknown");
});

const { plainText } = await Token.create(user, input.device_name, {
  abilities: ["grades:read"],
  attributes: { school_id: user.school_id, device: input.device_name },
});

// on a request signed in by that token (or in Token.for(user)):
const token = await Token.current();
token?.attributes.school_id;            // 3, as the database gave it
```

They're written in the same `INSERT` that makes the token, so there is never a token without them, and a column the table hasn't makes `create()` fail, with no token made.

- **`attributes` is the row's other columns, uncast** (`unknown` in TypeScript: narrow it where you use it). A `bigint` or a date is what the database driver returns (a number, for a `bigint` here).
- **The token `create()` gives back has what you gave it; a column's default shows when the token is read.** `made.token.attributes` is your `{ school_id, device }`, while `Token.current()` on the next request also has a column you left out, with its default (`device: "unknown"`).
- **A column that needs a value needs a default, or an attribute.** A `NOT NULL` column with neither makes `Token.create()` fail (MySQL: `Field 'school_id' doesn't have a default value`).
- **The token's own columns can't be attributes** (`id`, `user_id`, `name`, `token`, `abilities`, `last_used_at`, `expires_at`, `created_at`): `Token.create()` says which and makes nothing.
- **They aren't in `token.toJSON()`**, so a list of a user's devices doesn't tell the client what you keep: add what you mean to show.
- **A foreign key from the table works**, and can keep a token to its user's school: `table.foreign(["user_id", "school_id"]).references("id", "school_id").on("users").cascadeOnDelete()`, with `table.unique(["id", "school_id"])` on `users` (MySQL needs an index on what's referenced). A token for a user with another school is refused by MySQL. **Only if `school_id` is `NOT NULL` and given on every `create()`:** MySQL doesn't check a composite key while one of its columns is `NULL`, so with the nullable column of the example above, a token made with no school passes. (A token made with another school's is refused either way.)

### A page on another domain

Add its origin to `CORS_ORIGINS` in `.env` (comma separated, never `*`): the browser asks the API's permission before it sends a call from another origin, and without this, every call fails in the browser's console with a CORS error, before it reaches Coven.

## Passwords: forgot and reset

How it works, as built:

1. `POST /api/forgot-password` with `email`. If there's such an account (and none was asked for in the last minute) it's mailed a link to **your front end's** `/reset-password?token=…&email=…` page (`FRONTEND_URL` in `.env`). The answer is `204` either way.
2. That page posts `token`, `email`, `password`, `password_confirmation` to `POST /api/reset-password`.
3. The password changes, and **every session of that user is signed out**. A wrong or expired token (they last 60 minutes) is a `422` on `email`.

In development `MAIL_MAILER=log` prints each mail in the terminal that runs the server (between `---- Mail (…) ----` and `---- End of mail ----`) instead of sending it: copy the link out of there. If the queue is `database`, it's the terminal running `queue:work` that prints it. See [Mail](09-mail.md) for real sending.

## Confirming an email

Registering sends a link to `FRONTEND_URL/verify-email/{id}/{hash}?…`; the front end posts that on to `POST /api/verify-email/{id}/{hash}`. The link is **signed** (it carries a signature only your server can make), so opening it confirms the account whoever opens it, signed in or not.

By default this restricts nothing. To make routes wait for a confirmed email, add `verified`:

```ts
Route.middleware("auth", "verified").group(() => { … });     // unconfirmed: 403
```

## Asking who is signed in

```ts
async show(request: Request) {
  const user = await request.user();       // the User, or null
  …
}

import { Auth } from "@coven-js/coven";
await Auth.check();      // true/false
await Auth.id();
```

Behind the `auth` middleware there's always a user; `request.user()` returns `User | null` for TypeScript's sake, so the kit's controller has a tiny `signedIn()` helper to say "it's there".

## What to change, and what not to

- **Change freely:** the controller, the form requests, the mails in `app/Mail/`, the routes, the `User` model and its table (add `role`, `phone`…).
- **Leave alone:** the `StartSession` and `ValidateCsrfToken` entries in the `api` middleware group (that's what keeps the session way safe), and `APP_KEY` (it signs links and encrypts cookies; change it and every link and session already out stops working).

**Next: [Testing](07-testing.md).**

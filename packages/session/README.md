# @coven-js/session

Sessions, cookies and CSRF protection, as Laravel's `illuminate/session`. Apps install
[`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
// bootstrap/app.ts: SessionServiceProvider among the providers. A route group then has sessions:
router.middlewareGroup("api", [StartSession, ValidateCsrfToken]);

// In a handler:
request.session().put("step", 2);
request.session().get("step");          // unknown, or the type CovenSession declares
request.session().regenerate();         // on signing in: a new id
request.session().invalidate();         // on signing out: emptied, a new id and token
```

- **Where sessions are kept:** a `sessions` table (`coven make:session-table` writes its migration), or in memory
  for tests (`driver: "array"`). The browser holds only the session's id, in an HttpOnly, SameSite=Lax cookie.
- **CSRF:** `ValidateCsrfToken` answers 419 to a POST, PUT, PATCH or DELETE without the session's token (the
  `_token` input, or the X-CSRF-TOKEN or X-XSRF-TOKEN header), and sends the token as the `XSRF-TOKEN` cookie,
  which a page on the app's origin copies into X-XSRF-TOKEN.
- **Configuration:** `config/session.ts` — `driver`, `lifetime` (minutes, 120), `expireOnClose`, `connection`,
  `table`, `lottery`, `cookie`, `path`, `domain`, `secure`, `httpOnly`, `sameSite`.

See [Sessions and CSRF](../coven/README.md#sessions-and-csrf) for more.

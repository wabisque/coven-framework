# @coven-js/log

Logging, as Laravel's `illuminate/log`. Apps install [`@coven-js/coven`](../coven/README.md), which includes this
package.

```ts
Log.error("The confirmation mail wasn't sent", { user: user.id, exception: error });
Log.info("Invoice issued", { invoice: 12 });
Log.channel("daily").warning("…");
```

- The eight levels of PSR-3 (`emergency` to `debug`), Laravel's `Log` facade, and channels from `config/logging.ts`: `stack`,
  `single`, `daily`, `stderr`, `array` and `null`.
- Laravel's line: `[2026-11-29 04:50:07] local.ERROR: message {"user":7}`, an `exception` in the context written with
  its stack and what caused it. Errors an app doesn't handle are logged the same way, with the request's method and path.
- `Log.handleUncaught()` logs an unhandled rejection or an uncaught exception as `critical`, then ends the process with 1.
- `Log.fake()` keeps what's logged, and asserts on it: `assertLogged("error", (record) => …)`.

See [Logging](../coven/README.md#logging) for more.

# @coven-js/health

Health checks and a production audit, as Laravel's `/up` and a doctor command would be. Apps install [`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
Health.check("payments", async () => ({ status: await gateway.ping() ? "ok" : "fail", message: "gateway" }), { critical: false, timeout: 2000 });
const report = await Health.run();            // { status: "ok" | "degraded" | "fail", checks: { database: { status, message, milliseconds }, … } }
```

- `GET /up` — the process answers. `GET /health` — the checks: **503** if one the app can't serve without fails, 200 `degraded` if another needs a look; statuses only, the words for the caller with `HEALTH_TOKEN`.
- Built in: database, cache, storage, queue backlog and failed jobs, a worker and the scheduler that have reported lately, the WebSocket server, the last backup.
- `coven health:check [--wait=60] [--strict] [--json]` and `coven doctor [--strict] [--json]` (is the app set up to run for real).

See [Health and the audit](../coven/README.md#health-and-the-audit) for more.

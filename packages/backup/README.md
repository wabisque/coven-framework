# @hex-js/backup

Database backups with `mysqldump`. Apps install [`@hex-js/hex`](../hex/README.md), which includes this package.

```ts
// routes/console.ts
schedule.command("backup:run").dailyAt("02:00").onOneServer();
```

- `hex backup:run` dumps the database — consistent while the app runs — compresses it, checks it, keeps the newest `keep` and writes `latest.json`, which `health` reads.
- `hex backup:list`, `backup:clean [--keep=7]`, `backup:restore [name] --force`.
- The password is in a private options file, never on a command line. A file only takes its name when the dump is whole.

See [Backups](../hex/README.md#backups) for more.

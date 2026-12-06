# @coven-js/backup

Database backups with `mysqldump`. Apps install [`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
// routes/console.ts
schedule.command("backup:run").dailyAt("02:00").onOneServer();
```

- `coven backup:run` dumps the database — consistent while the app runs — compresses it, checks it, keeps the newest `keep` — or, with `retention`, the newest of each of the last days, weeks and months — and writes `latest.json`, which `health` reads (and warns when the last run failed or is more than 26 hours old).
- `coven backup:list`, `backup:clean [--keep=7]`, `backup:restore [name] --force`.
- `config/backup.ts`: `retention: { daily: 7, weekly: 4, monthly: 12 }` keeps the newest dump of each of the last 7 days, 4 ISO weeks and 12 months that have one (UTC), and always the newest of all; it replaces `keep`, and setting both is an error. `backup:clean --keep=N` is still a count of the newest.
- `encryptionKey: env("BACKUP_KEY")` (16 characters or more) encrypts each dump with AES-256-GCM (the key stretched with scrypt, a salt and IV of its own per file): `….sql.gz.enc`. Old plain dumps stay readable beside them — the file's name, not the setting, decides — and `backup:restore` checks a whole encrypted dump (its tag) before it feeds `mysql` a byte. **A lost key can't be recovered, and takes every encrypted dump with it**: keep it somewhere other than the server the dumps are on. Getting the files off the server is the app's.
- The password is in a private options file, never on a command line. A file only takes its name when the dump is whole.

See [Backups](../coven/README.md#backups) for more.

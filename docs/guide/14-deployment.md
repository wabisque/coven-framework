# Putting it on a server

> **What I could and couldn't check.** The files described here are in the starter and are tested as files (`tests/Feature/Deploy.test.ts` and `Production.test.ts` check the scripts, the units and the config). I have **not** run them on a real server while writing this guide, so the first deploy is the first real test. `node coven doctor` and `deploy/README.md` are written to catch what goes wrong.

## Get the deployment files

A project made with the **Deployment** option has a `deploy/` folder. If yours doesn't (you said no at `coven new`), add it from the project's folder:

```sh
npx @coven-js/installer add deployment
```

It writes `deploy/` and the two deploy tests (`tests/Feature/Deploy.test.ts`, `Production.test.ts`), named after your app, and never replaces a file you have: one of the same name is left and said. `--dry-run` lists what it would add first. (It reads what the project was made with from `package.json`'s `"coven"` entry, which `coven new` writes; a project without one has it worked out from its files.)

**`deploy/README.md` is the whole of the procedure**, in order, with each command. This chapter is the map to read it by.

## What runs

One Linux server, behind **nginx**, which ends HTTPS:

| Process | Does | Stops by |
|---|---|---|
| `…-api` (`node server.ts`) | the API | finishing the requests it's on (25 s), then exiting |
| `…-queue` (`node coven queue:work`) | mail, notifications, queued listeners, jobs | finishing its job |
| `…-schedule` (`node coven schedule:work`) | [the scheduler](10-queues-and-scheduler.md) | finishing its tasks |
| `…-websockets` (only with Realtime) | live pushes | closing connections |

A **systemd** unit for each keeps it running, restarts it if it dies, and starts it at boot. A queue worker or scheduler that is *not* running is the most common reason "email never arrives" and "the nightly task never ran": see [Troubleshooting](08-troubleshooting.md#it-works-for-me-but-not-on-the-server).

Open ports **22, 80 and 443** and nothing else: the API listens on `127.0.0.1:3000`, reachable only through nginx.

## The order

1. **The server**: the firewall, Node 22.18 or later, nginx, MySQL, a user for the app (not root).
2. **The database**: edit `mysql.sql` with a long random password; it gives the app its own user, with rights on its own database only.
3. **The environment**: `deploy/env.production.example` becomes the server's `.env` (mode `600`). The ones that bite:
   - `APP_KEY`: made **once** and **never changed** on a running system (every signed link and every session already out stops working);
   - `APP_DEBUG=false`, `APP_ENV=production`;
   - `TRUSTED_PROXIES=loopback` (or every user shares one IP, and the login throttle punishes everyone together);
   - `SESSION_SECURE_COOKIE=true`;
   - `QUEUE_CONNECTION=database` (and the worker running);
   - `MAIL_MAILER=smtp` with real `MAIL_*` values ([Mail](09-mail.md)).
4. **nginx and the certificate**: `certbot` gets a free HTTPS certificate and renews it by itself.
5. **The first release**: on your machine, `deploy/build-release.sh` makes a `.tar.gz` of the app with its dependencies; copy it to the server; `deploy.sh` unpacks it, runs the migrations, runs `node coven doctor`, switches to it and waits for the app to be healthy.
6. **Check it**: `node coven doctor`, `node coven health:check`, `curl https://your.domain/up`, then **send yourself a password reset**: that exercises the database, the queue, the worker and the mail all at once.

## Deploying again

```sh
deploy/build-release.sh && scp dist-release/…tar.gz* server:
sudo -u <app-user> ./deploy.sh <the release>.tar.gz
```

`deploy.sh` stops at the first thing that goes wrong; it dumps the database first (with Backups), migrates, audits, **switches**, restarts, waits for `health:check`, and **switches back by itself if the app isn't healthy**. A release the audit refuses is never switched to.

> **Mistake:** believing a roll back undoes migrations. It doesn't. Write each migration so the *previous* release still works against it: add a column and deploy; remove the old one only in a later release.

> **Mistake:** forgetting `queue:restart`-style restarts. A worker keeps running the code it started with; `deploy.sh` restarts them for you. If you ever copy files by hand, run `node coven queue:restart` or you'll have an old worker on new data.

## Backups

With the Backups option, `routes/console.ts` runs `backup:run` every night at 02:00: `mysqldump`, compressed, verified, the newest 14 kept in `storage/backups`; the `health` check goes to warning if the last is over 26 hours old.

```sh
node coven backup:run         node coven backup:list
node coven backup:restore [name] --force
```

> **Mistake:** leaving the backups on the same disk as the database. A failed disk takes both. Copy them off the machine every night (`rsync` or `rclone`; the README has the line).

**Practise a restore once**, on a spare database, before you need one.

## Watching it

```sh
journalctl -u <app>-api -f           # the API's output (and `-queue`, `-schedule`)
tail -f storage/logs/*.log           # the app's own log
node coven health:check              # what a monitor should call, or /health with the HEALTH_TOKEN
```

Point an uptime monitor at `https://your.domain/health` with `Authorization: Bearer <HEALTH_TOKEN>`: it answers `503` when the database or cache is down, and `degraded` (still `200`) when a worker has gone quiet or a backup is late.

## Before you tell people it's live

- [ ] `node coven doctor` shows no `FAIL`.
- [ ] A password reset email arrives.
- [ ] A backup exists, and has been copied off the server.
- [ ] You know where the logs are and how to roll back.
- [ ] `APP_KEY` and `.env` are saved somewhere safe that is **not** the server.

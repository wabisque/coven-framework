# Coven

Coven is a framework for web server applications, written in TypeScript on Node, in the spirit of Laravel:
a service container filled by service providers, and, as it's built, requests and responses, routes,
middleware, validation and a database layer. This repository holds its packages and its documents.
Ledger's API, `coven-project`, is its test bed.

**Using Coven?** Start with [`@coven-js/coven`](packages/coven/README.md), the package an app installs.

## The packages

Each is in `packages/`, published under `@coven-js`, and all of them are released together, at one version.

| Package | What it holds | Depends on |
| --- | --- | --- |
| [`coven`](packages/coven) | All of Coven for an app: the packages below, but testing | all of them |
| [`testing`](packages/testing) | HTTP tests for an app, Laravel's way, on Node's test runner, and tests with the database | database, foundation, http |
| [`routing`](packages/routing) | The router, the `Route` facade, controllers and middleware | container, foundation, http |
| [`database`](packages/database) | Connections to MySQL, raw queries, transactions, the typed query builder, the schema builder, migrations and their commands, models, relations, collections and factories | config, console, foundation, `mysql2` |
| [`storage`](packages/storage) | Files: disks, uploads kept privately, Laravel's `Storage` | config, container, foundation, http |
| [`hashing`](packages/hashing) | Password hashing with scrypt, Node's own | — |
| [`support`](packages/support) | `Str`: UUIDs and ULIDs, random and ordered | — |
| [`websockets`](packages/websockets) | WebSockets (RFC 6455): the handshake, frames, connections | — |
| [`spreadsheets`](packages/spreadsheets) | CSV and Excel (.xlsx) files: `Csv`, `Workbook` | — |
| [`pdf`](packages/pdf) | PDF documents: a builder and HTML with CSS, fonts, pictures | — |
| [`health`](packages/health) | `/up` and `/health`, health checks and `coven doctor`, the audit | cache, config, console, container, database, foundation, http, log, queue, routing |
| [`backup`](packages/backup) | Database backups with `mysqldump`: run, list, clean, restore | config, console, foundation |
| [`broadcasting`](packages/broadcasting) | Pushing to open pages: channels, the WebSocket server, `websockets:start`, the `Broadcast` facade | config, console, container, events, foundation, http, log, queue, routing, websockets |
| [`http`](packages/http) | Requests, responses, errors and the HTTP server | config, container, foundation, validation |
| [`validation`](packages/validation) | Laravel's validation rules, the validated data typed from them | — |
| [`console`](packages/console) | The command line: commands with Laravel's signatures, typed, and the kernel an app's `coven.ts` runs | foundation |
| [`foundation`](packages/foundation) | The application and service providers | config, container |
| [`container`](packages/container) | The service container | — |
| [`config`](packages/config) | The environment (`.env`, `env()`) and configuration (`config()`) | — |

`suite/` (`@coven-js/suite`) holds the helpers Coven's own suites share, and is never published.

## Working on Coven

```sh
npm install
npm test
```

`npm test` builds every package, type-checks each package's `tests/types.ts`, then runs every package's
suites with Node's test runner. `npm run build` only builds: each package's TypeScript into its `build/`
with `tsc -b`, in the order they depend on each other. `npm run dev` rebuilds as files change. Coven runs on
Node 22 or later; its suites are run on 22, 24 and 26. The database's MySQL checks run when MySQL answers at
`DB_HOST` (see [`@coven-js/database`](packages/database/README.md)), and are skipped otherwise.

- A package's `src/` has a folder per area (`container`, `foundation`…), its helpers in `internal/`, and
  what it exports besides its classes in `utilities/`. Its files import each other by the package's own
  aliases (`#container`, `#internal/…`), and other packages by name.
- TypeScript without casts, `as const` or `!`; options objects; a class file has only its class, as its
  default export; plain-English comments. The same rules as Mana's.
- `docs/roadmap.md`, `docs/decisions.md` and `docs/architecture.md` are for building Coven: what's planned,
  what was decided and why, and how the code fits together.

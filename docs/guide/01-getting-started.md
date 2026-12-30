# Getting started

## What you need

- **Node 22.18 or later** (24 is current). Coven runs your TypeScript as it is: there's no build step, and nothing to compile before you run it.
- **MySQL**. Coven talks to MySQL and nothing else for now.

## Make a project

```sh
npx @coven-js/installer new school
```

or install the installer once, and use it whenever you need a project:

```sh
npm install -g @coven-js/installer
coven new school
```

It asks which options you want (a WebSocket server, nightly backups, PDF/Excel/CSV files, deployment scripts: you can say none), what the database is called, and whether to install and make the
tables now. Everything it asks can be said on the command line, so it can run with no one there:

```sh
coven new school --with=backups,files --db=school --migrate -y
```

| | |
|---|---|
| `--name="My School"` | the app's name as people see it (the folder's, unless said) |
| `--with=realtime,backups,files,deployment` | the options |
| `--db=<name>` | the database's name |
| `--no-install` | don't run `npm install` |
| `--migrate` | make the database and its tables when it's installed |
| `--yes`, `-y` | ask nothing |

Every project starts with the **Auth kit**: the server, sessions, a queue, mail, health checks, and the API for registering, signing in and out, resetting a password and confirming an email.

## Run it

```sh
cd school
mysql -uroot -e "create database school; create database school_testing"   # if `coven new` didn't make them
node coven migrate                                                          # make the tables
node coven db:seed                                                          # an administrator: admin@example.test, password "password"
npm run dev                                                                 # http://localhost:3000, restarting as you save
```

Open <http://localhost:3000/up>: it answers `{"status":"ok"}`. If your MySQL user has a password, set `DB_PASSWORD` in `.env` (and in `.env.testing`).

`npm test` runs the project's tests, each in a transaction that's rolled back. `npm run typecheck` checks the types. `npm run dev:all` runs the server, the queue worker and the scheduler together.

## What's where

```
app/
  Console/Commands/   your own `node coven` commands
  Http/Controllers/   the code a route runs
  Http/Requests/      what a route must be sent (form requests)
  Http/Resources/     what a route answers with (API resources)
  Mail/               emails
  Models/             a class for each table
  Providers/          what's registered when the app starts
bootstrap/app.ts      makes the app: the list of providers
config/               one file for each part of Coven; values come from `.env`
database/
  factories/          make rows for tests and seeders
  migrations/         the tables, as code
  seeders/            starting rows
  tables.d.ts         the tables' types: written by `node coven migrate`, never by hand
routes/api.ts         the API's routes, under /api
routes/console.ts     what the app does on its own, and when (the schedule)
tests/                tests
server.ts             starts the server
coven.ts              the `node coven …` commands
.env                  this machine's settings (not committed)
.env.testing          what the tests change
```

You will spend nearly all your time in `routes/api.ts`, `app/Http`, `app/Models` and `database/migrations`.

## How a request is answered

A request to `GET /api/students/7` goes:

1. **Middleware** that every request passes: CORS and security headers, a session, the CSRF check.
2. The **route** in `routes/api.ts` that matches, and its own middleware (`auth` says: only someone signed in).
3. A **form request**, if the action takes one: the rules are checked, and a failure is answered with a 422 before your code runs.
4. Your **controller's action**, which does the work and returns something.
5. What it returns is made the **response**: a model or an object becomes JSON, `null` becomes a 204, a resource is worked out for the request.

An error thrown anywhere along the way is answered for you: a failed check is 422, a model that isn't there is 404, not signed in is 401, and anything unexpected is a 500 that's logged and tells the client nothing.

## The commands you'll use

```sh
node coven                             # every command there is
node coven make:model Student -m       # app/Models/Student.ts and the migration for `students`
node coven make:controller StudentController
node coven make:request StoreStudentRequest
node coven make:resource StudentResource
node coven make:migration add_phone_to_students_table
node coven make:policy StudentPolicy   # …and make:middleware, make:job, make:event, make:listener, make:mail,
                                       # make:notification, make:rule, make:provider: see "All the commands"
node coven migrate                     # run migrations that haven't run; rewrite database/tables.d.ts
node coven migrate:rollback            # undo the last batch
node coven migrate:fresh --seed        # drop everything, migrate, seed (development only)
node coven db:seed
node coven tinker                      # a prompt in the app, for a quick try
```

Commands that change the database refuse in production unless you add `--force`.

### Trying something out: `tinker`

`node coven tinker` opens a prompt in your app, with `await` at the top level, your models by their names, and the facades (`DB`, `Hash`, `Cache`, `Schema`, …) already in reach:

```
$ node coven tinker
Coven tinker. Models: Student, Subject, User. The facades, `app`, and `await` are in reach; .exit leaves.
coven> await Student.where("grade", ">", 70).count()
12
coven> const ama = await Student.where("name", "Ama").first()
coven> ama
Student { id: 3, name: 'Ama', grade: 81 }
coven> .exit
```

`node coven tinker --execute="await Student.count()"` runs one expression, prints it and ends, for a script. It is JavaScript, not TypeScript: no type annotations at the prompt.

- It doesn't open in production without `--force`.
- Anything that answers for a *request*, `Auth` and `Token.create()` among them, doesn't work here: there's no request, and it says so. Make a token in a route or a test.
- An error doesn't end the session, whether it's thrown, a rejected `await`, or one that nothing caught.
- It changes your real database, as any code you run does: use a development one.
- Where Node has a global of a name Coven uses (`Storage`, `Request`, `Event`, `URL`), Coven's is the one in reach, and the banner says which.
- A terminal session's history is kept in `storage/framework/tinker_history`.

## Keeping a project up to date

```sh
cd school
npx @coven-js/installer@latest upgrade
```

It moves the project to the newest Coven, runs your typecheck, and tells you what the changelog says to do and which files differ from a fresh project. It changes `package.json` and nothing else.

**Next: [Your first API](02-your-first-api.md).**

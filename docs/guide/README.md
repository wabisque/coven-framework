# The Coven guide

Coven is a framework for web APIs, written in TypeScript on Node, in the spirit of Laravel. If you know
Laravel, most of it will feel familiar; if you don't, this guide starts from nothing.

Every chapter has code you can paste into a project made by `coven new`. The examples were run, not just
written: the students API in [chapter 2](02-your-first-api.md) is built and tested as it's shown.

## Start here

1. [Getting started](01-getting-started.md) — install, make a project, run it, find your way round.
2. [Your first API](02-your-first-api.md) — build a complete resource, one step at a time. Read this one even if you read nothing else.

## Then, as you need them

3. [Requests and validation](03-requests-and-validation.md): reading what a client sent, rules, form requests.
4. [Responses and resources](04-responses-and-resources.md): what to return, status codes, API resources, errors.
5. [The database](05-database.md): migrations, models, queries, relations, transactions, factories.
6. [Signing in](06-authentication.md): sessions and CSRF, tokens for other domains and apps, password resets.
7. [Testing](07-testing.md): HTTP tests, tests with the database, fakes.
8. [When something goes wrong](08-troubleshooting.md): an error you've met, and what it means.
9. [Mail](09-mail.md): writing, sending and queueing email, SMTP, attachments.
10. [Queues and the scheduler](10-queues-and-scheduler.md): jobs, workers, failed jobs, scheduled tasks.
11. [Files: uploads, storage, PDF, Excel and CSV](11-files.md): receiving a file, keeping it, giving it back; making and sending reports.
12. [Events and notifications](12-events-and-notifications.md): reacting to what happened; telling people.
13. [Who may do what](13-authorisation.md): policies and the Gate.
14. [Putting it on a server](14-deployment.md): what runs, the order, deploying again, backups.

Not in the guide yet, only in the [reference](../../packages/coven/README.md): views, broadcasting (live pushes over WebSockets), logging, health checks, configuration, the cache.

## I want to…

| I want to | Read |
| --- | --- |
| make a new project | [Getting started](01-getting-started.md#make-a-project) |
| add a table, a model and an endpoint | [Your first API](02-your-first-api.md) |
| check what a client sends | [Requests and validation](03-requests-and-validation.md) |
| answer with JSON shaped the way I choose | [Responses and resources](04-responses-and-resources.md#api-resources) |
| list rows a page at a time | [The database](05-database.md#pages-paginate) |
| start a policy, middleware, job, mail… with a command | [All the commands](08-troubleshooting.md#all-the-commands) |
| let a front end on the same domain sign in | [Signing in](06-authentication.md#the-session-way-and-csrf) |
| let a mobile app, another domain or Postman sign in | [Signing in](06-authentication.md#the-token-way) |
| understand `CSRF token mismatch` | [Signing in](06-authentication.md#why-you-get-a-419) |
| understand `can't be written as JSON on its own` | [Responses](04-responses-and-resources.md#sending-a-resource-where-you-cant-return-it) |
| write a test | [Testing](07-testing.md) |
| send an email, or send it in the background | [Mail](09-mail.md) |
| run something later, or every night | [Queues and the scheduler](10-queues-and-scheduler.md) |
| let a user upload a photo or a document, and keep it | [Files](11-files.md#receiving-a-file) |
| make a PDF report card, an Excel roster or a CSV | [Files](11-files.md#making-files-sending-one-to-the-client) |
| do something after an event, or notify a user | [Events and notifications](12-events-and-notifications.md) |
| let only some users do something | [Who may do what](13-authorisation.md) |
| let administrators do anything | [Who may do what](13-authorisation.md#let-an-administrator-do-anything-gatebefore) |
| put it on a server | [Putting it on a server](14-deployment.md) |

## How these pages are written

- `node coven …` runs a command of the project (`node coven migrate`). `npm run …` runs a script of `package.json`.
- Paths such as `#app/Models/Student` are the project's own import aliases: `#app` is the `app/` folder, `#bootstrap`, `#config`, `#database`, `#routes` and `#tests` are their folders.
- A line that ends in a comment such as `// a Student, or a 404` says what the line gives.
- **A mistake box** says what people trip on.

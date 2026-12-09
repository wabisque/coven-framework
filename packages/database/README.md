# @coven-js/database

Coven's database, as Laravel's `illuminate/database`: connections to MySQL over `mysql2`, raw queries with `?`
bindings, transactions that every query inside joins, the query builder, typed by the tables the database
declares (`tableTypes()`), the schema builder, migrations and seeders, and the commands that run them
(`migrate` and the rest, through `@coven-js/console`), and Eloquent's models, typed through, with their
relations, collections (`@coven-js/collections`' `Collection`, exported here too) and factories, and a test's
transaction, which `@coven-js/testing`'s `useDatabase()`
holds. Apps install [`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
import { Application, DB, DatabaseServiceProvider } from "@coven-js/coven";

const app = new Application({ providers: [DatabaseServiceProvider] });   // reads config/database.ts
await app.boot();

await DB.transaction(async () => {
  const id = await DB.table("invoices").insertGetId({ number: "INV-9", contact_id: 4, total: 125000 });
  await DB.table("invoice_lines").insert({ invoice_id: id, amount: 125000 });
});

const sent = await DB.table("invoices").where("status", "sent").select("id", "total").get();
```

```ts
const page = await Student.query().orderBy("name").paginate(20);   // page.items, page.total, page.nextPageUrl() — and as JSON, { data, links, meta }
```

See [`@coven-js/coven`](../coven/README.md#the-database) for the rest, and [Pagination](../coven/README.md#pagination).

Its suite runs its MySQL checks when MySQL answers at `DB_HOST` (with `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`
and `DB_PASSWORD`; `127.0.0.1`, `3306`, `coven_test`, `root` and none unless they're set), and skips them
otherwise. They make and drop tables of their own, named `coven_test_…` and `coven_query_…`.

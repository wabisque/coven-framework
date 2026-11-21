# @hex-js/database

Hex's database, as Laravel's `illuminate/database`: connections to MySQL over `mysql2`, raw queries with `?`
bindings, and transactions that every query inside joins. The query builder, migrations and models come
next. Apps install [`@hex-js/hex`](../hex/README.md), which includes this package.

```ts
import { Application, DB, DatabaseServiceProvider } from "@hex-js/hex";

const app = new Application({ providers: [DatabaseServiceProvider] });   // reads config/database.ts
await app.boot();

await DB.transaction(async () => {
  const { insertId } = await DB.insert("insert into invoices (number, total) values (?, ?)", ["INV-9", 125000]);
  await DB.insert("insert into invoice_lines (invoice_id, amount) values (?, ?)", [insertId, 125000]);
});
```

See [`@hex-js/hex`](../hex/README.md#the-database) for the rest.

Its suite runs its MySQL checks when MySQL answers at `DB_HOST` (with `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`
and `DB_PASSWORD`; `127.0.0.1`, `3306`, `hex_test`, `root` and none unless they're set), and skips them
otherwise. They make and drop a table of their own, `hex_test_accounts`.

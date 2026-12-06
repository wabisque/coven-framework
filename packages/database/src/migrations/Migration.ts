// A migration (H12), as Laravel's: a file in `database/migrations/`, named by when it was made
// (`2026_11_21_120000_create_invoices_table.ts`), whose default export extends this —
//
//   export default class extends Migration {
//     async up() {
//       await Schema.create("invoices", (table) => { … });
//     }
//
//     async down() {
//       await Schema.dropIfExists("invoices");
//     }
//   }
//
// up() changes the schema, and down() undoes it, for migrate:rollback. MySQL commits each change to a table
// as it's made, so a migration isn't run in a transaction: one that fails partway is undone by hand.
export default abstract class Migration {
  abstract up(): unknown;

  down?(): unknown;
}

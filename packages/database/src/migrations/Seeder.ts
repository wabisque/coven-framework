import type { SeederClass } from "#internal/migrations";
import { seedingReporter, setSeedingReporter } from "#internal/migrations";

// A seeder (H12), as Laravel's: a file in `database/seeders/` whose default export extends this, filling
// tables for development or a test — `db:seed` runs DatabaseSeeder, which calls the rest:
//
//   export default class DatabaseSeeder extends Seeder {
//     async run() {
//       await this.call(ContactSeeder, InvoiceSeeder);
//     }
//   }
export default abstract class Seeder {
  abstract run(): unknown;

  // Runs other seeders, in order, each after the last.
  async call(...seeders: SeederClass[]): Promise<void> {
    const report = seedingReporter(this);

    for(const seeder of seeders) {
      const made = new seeder();
      const started = performance.now();

      if(report)
        setSeedingReporter(made, report);

      await made.run();
      report?.(seeder.name, performance.now() - started);
    }
  }
}

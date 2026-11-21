import type Connection from "#database/Connection";
import type { MigrationReporter, MigrationStatus, MigratorOptions } from "#migrations";
import { loadMigration, migrationFiles } from "#internal/migrations";

// The migrator (H12), as Laravel's: runs the migrations in its folders that haven't run, in order, keeping
// each in its table with the batch it ran in, and rolls back the last batch, the last steps, or all of them.
export default class Migrator {
  readonly connection: Connection;
  readonly paths: readonly string[];
  readonly table: string;

  constructor(connection: Connection, options: MigratorOptions) {
    this.connection = connection;
    this.paths = options.paths;
    this.table = options.table ?? "migrations";
  }

  // Runs the migrations that haven't run, in one batch — or, with `step`, each in its own — giving back their
  // names.
  async run(options: { step?: boolean; report?: MigrationReporter } = {}): Promise<string[]> {
    await this.ensureTable();

    const files = await migrationFiles(this.paths);
    const ran = new Set((await this.ranMigrations()).map((row) => row.name));
    const pending = [...files].filter(([name]) => !ran.has(name));
    let batch = await this.lastBatch() + 1;

    for(const [name, path] of pending) {
      const migration = await loadMigration(path);
      const started = performance.now();

      await migration.up();
      await this.connection.table(this.table).insert({ migration: name, batch });
      options.report?.(name, performance.now() - started);

      if(options.step)
        batch++;
    }

    return pending.map(([name]) => name);
  }

  // Rolls back the last batch — or the last `steps` migrations — newest first, giving back their names.
  async rollback(options: { steps?: number; report?: MigrationReporter } = {}): Promise<string[]> {
    await this.ensureTable();

    const ran = await this.ranMigrations();
    const last = ran.at(-1)?.batch;
    const rolling = options.steps === undefined
      ? ran.filter((row) => row.batch == last)
      : ran.slice(-Math.max(0, options.steps));

    return this.rollBackEach(rolling.reverse(), options.report);
  }

  // Rolls back every migration that has run, newest first.
  async reset(options: { report?: MigrationReporter } = {}): Promise<string[]> {
    await this.ensureTable();

    return this.rollBackEach((await this.ranMigrations()).reverse(), options.report);
  }

  // Each migration, run or not: those in the folders, and any that ran whose file has gone.
  async status(): Promise<MigrationStatus[]> {
    await this.ensureTable();

    const files = await migrationFiles(this.paths);
    const ran = new Map((await this.ranMigrations()).map((row) => [row.name, row.batch]));
    const names = [...new Set([...files.keys(), ...ran.keys()])].sort((a, b) => a.localeCompare(b));

    return names.map((name) => ({ name, batch: ran.get(name) ?? null, missing: !files.has(name) }));
  }

  // Makes its table, if there isn't one.
  async ensureTable() {
    const schema = this.connection.schema();

    if(await schema.hasTable(this.table))
      return;

    await schema.create(this.table, (table) => {
      table.increments("id");
      table.string("migration");
      table.integer("batch");
    });
  }

  private async rollBackEach(rows: readonly { name: string; batch: number }[], report?: MigrationReporter) {
    const files = await migrationFiles(this.paths);

    for(const row of rows) {
      const path = files.get(row.name);

      if(!path)
        throw new Error(`The migration ${row.name} ran, but its file isn't in ${this.paths.join(", ")}, so it can't be rolled back.`);

      const migration = await loadMigration(path);
      const started = performance.now();

      await migration.down?.();
      await this.connection.table(this.table).where("migration", row.name).delete();
      report?.(row.name, performance.now() - started);
    }

    return rows.map((row) => row.name);
  }

  // What has run, in the order it ran.
  private async ranMigrations() {
    const rows = await this.connection.table(this.table).orderBy("batch").orderBy("id").get();

    return rows.map((row) => ({ name: String(row["migration"]), batch: Number(row["batch"]) }));
  }

  private async lastBatch() {
    return Number(await this.connection.table(this.table).max("batch") ?? 0);
  }
}

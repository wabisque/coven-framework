export { default as Migration } from "#migrations/Migration";
export { default as Migrator } from "#migrations/Migrator";
export { default as Seeder } from "#migrations/Seeder";

export interface MigratorOptions {
  // The folders its migrations are in.
  readonly paths: readonly string[];
  // The table it keeps what has run in: `migrations` unless said.
  readonly table?: string;
}

// A migration as migrate:status shows it: the batch it ran in, or null while it's pending; and whether its file
// is missing.
export interface MigrationStatus {
  readonly name: string;
  readonly batch: number | null;
  readonly missing: boolean;
}

// What the migrator says after each migration it runs or rolls back: its name, and the milliseconds it took.
export type MigrationReporter = (name: string, time: number) => void;

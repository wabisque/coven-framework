export { default as Backups } from "#backup/Backups";
export { default as BackupServiceProvider } from "#backup/BackupServiceProvider";

// `config("backup")`, checked (H42): where the dumps go (`path`, from the app's base path unless it starts with a /), how many are kept (`keep`, 14, or `retention`'s days, weeks and
// months, H54), the secret they're encrypted with (`encryptionKey`, from BACKUP_KEY: without it they aren't, and one lost can't be decrypted), which database connection (the default),
// the programs (`mysqldump`, `mysql`: found on the PATH unless named), `timeout` in seconds a dump may take (1 hour), and whether the dump includes `routines`, `events` and `triggers`.
export interface BackupConfig {
  readonly path: string;
  readonly keep: number;
  readonly retention: BackupRetention | null;
  readonly encryptionKey: string | null;
  readonly connection: string | null;
  readonly mysqldump: string;
  readonly mysql: string;
  readonly timeout: number;
  readonly extraArguments: readonly string[];
}

// How many days, weeks and months of dumps are kept (`retention`, instead of `keep`): the newest dump of each of the last `daily` days, `weekly` ISO weeks and `monthly` months that
// have one (UTC), and always the newest of all.
export interface BackupRetention {
  readonly daily: number;
  readonly weekly: number;
  readonly monthly: number;
}

// What a backup run found, and what `latest.json` keeps for the health check and `backup:list`.
export interface BackupResult {
  readonly ok: boolean;
  readonly file?: string;
  readonly bytes?: number;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly seconds: number;
  readonly error?: string;
}

// A dump on disk.
export interface BackupFile {
  readonly name: string;
  readonly path: string;
  readonly bytes: number;
  readonly modified: Date;
}

// The connection a dump is made from.
export interface DumpTarget {
  readonly host: string;
  readonly port: number;
  readonly database: string;
  readonly username: string;
  readonly password: string;
}

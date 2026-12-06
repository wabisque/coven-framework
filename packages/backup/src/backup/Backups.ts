import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Config } from "@coven-js/config";
import type { Application } from "@coven-js/foundation";
import type { BackupConfig, BackupFile, BackupResult } from "#backup";
import { backupConfigOf, dumpArguments, dumpTo, fileNameOf, filesIn, folderOf, isBackupName, keptBy, restoreFrom, targetOf, verifyDump, withCredentials } from "#internal/backup";

// An app's database backups (H42): `run()` dumps the database with `mysqldump` — consistent without locking (a single transaction), with its routines, events and triggers — compresses
// it as it comes, checks it, and keeps the last `keep`; `latest.json` beside the dumps says how the last went, which `health` reads. The password goes to the MySQL programs in a file
// only this user can read, not on their command line. `restore()` feeds a dump back through `mysql`. The dump is the one thing a company's books can't be rebuilt from, so each step
// checks itself and none leaves a half-written file under a good one's name. Getting the files off the server is the app's: see the deployment guide.
export default class Backups {
  readonly config: BackupConfig;
  private readonly app: Application;

  constructor(app: Application) {
    this.app = app;
    this.config = backupConfigOf(app.make(Config).get("backup"));
  }

  get folder(): string {
    return folderOf(this.app, this.config);
  }

  async run(): Promise<BackupResult> {
    const started = new Date();
    const target = targetOf(this.app, this.config);
    const name = fileNameOf(target.database, started, this.config.encryptionKey !== null);
    let result: BackupResult;

    await mkdir(this.folder, { recursive: true, mode: 0o700 });

    try {
      const bytes = await withCredentials(target, optionsFile => dumpTo(join(this.folder, name), this.config.mysqldump, dumpArguments(optionsFile, target, this.config.extraArguments), this.config.timeout, this.config.encryptionKey));
      const finished = new Date();

      result = { ok: true, file: name, bytes, startedAt: started.toISOString(), finishedAt: finished.toISOString(), seconds: Math.round((finished.getTime() - started.getTime()) / 100) / 10 };
    } catch(error) {
      const finished = new Date();

      result = { ok: false, startedAt: started.toISOString(), finishedAt: finished.toISOString(), seconds: Math.round((finished.getTime() - started.getTime()) / 100) / 10, error: error instanceof Error ? error.message : String(error) };
    }

    await writeFile(join(this.folder, "latest.json"), JSON.stringify(result, null, 2), { mode: 0o600 });

    if(result.ok)
      await this.clean();

    return result;
  }

  // The dumps, newest first.
  list(): Promise<BackupFile[]> {
    return filesIn(this.folder, targetOf(this.app, this.config).database);
  }

  // Removes the dumps not kept, never the newest, and only files a backup made: beyond the newest `keep` (a number given here or `backup:clean --keep`, or the configuration's), or, when
  // the configuration has `retention` and no number is given, those no day, week or month of it keeps. Gives the names removed.
  async clean(keep?: number): Promise<string[]> {
    const files = await this.list();
    const kept = keep === undefined && this.config.retention ? keptBy(files.map(file => file.name), this.config.retention) : new Set(files.slice(0, Math.max(1, keep ?? this.config.keep)).map(file => file.name));
    const old = files.filter(file => !kept.has(file.name));

    for(const file of old)
      await rm(file.path);

    return old.map(file => file.name);
  }

  // The last run's account, or null if there's been none.
  async latest(): Promise<BackupResult | null> {
    try {
      return JSON.parse(await readFile(join(this.folder, "latest.json"), "utf8")) as BackupResult;
    } catch {
      return null;
    }
  }

  // A dump's file in the folder, by its name — only a name a backup would have made, so a path (`../../etc/passwd`) is no name — or the newest if none is given.
  async find(name?: string): Promise<BackupFile> {
    const files = await this.list();

    if(name === undefined) {
      if(!files[0])
        throw new Error(`There are no backups in ${this.folder}.`);

      return files[0];
    }

    if(!isBackupName(name))
      throw new Error(`"${name}" isn't the name of a backup: they're named like ledger-20261129-020000.sql.gz (.enc when encrypted).`);

    const found = files.find(file => file.name == name);

    if(!found)
      throw new Error(`There's no backup named ${name} in ${this.folder}.`);

    return found;
  }

  // Checks a dump reads back whole — an encrypted one decrypted through to its tag, so a wrong key or a damaged file is said here, before anything is restored from it.
  async verify(file: BackupFile): Promise<void> {
    await verifyDump(file.path, this.config.encryptionKey);
  }

  // Loads a dump into the database, over what's there: a dump holds `DROP TABLE` for each table, so the database is what the dump was.
  async restore(file: BackupFile): Promise<void> {
    const target = targetOf(this.app, this.config);

    await this.verify(file);
    await withCredentials(target, optionsFile => restoreFrom(file.path, this.config.mysql, [`--defaults-extra-file=${optionsFile}`, "--default-character-set=utf8mb4"], this.config.timeout, this.config.encryptionKey));
  }
}

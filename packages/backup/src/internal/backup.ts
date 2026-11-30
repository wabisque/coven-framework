import { spawn } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { chmod, mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import type { Application } from "@coven-js/foundation";
import { Config } from "@coven-js/config";
import type { BackupConfig, BackupFile, DumpTarget } from "#backup";

// `config("backup")` read and checked: a wrong value is an error naming it, at boot.
export function backupConfigOf(value: unknown): BackupConfig {
  const given = value === undefined || value === null ? {} : value;

  if(typeof given != "object" || Array.isArray(given))
    throw new Error("The backup configuration must be an object: config/backup.ts's default export.");

  const { path = "storage/backups", keep = 14, connection = null, mysqldump = "mysqldump", mysql = "mysql", timeout = 3600, extraArguments = [] } = given as Record<string, unknown>;
  const whole = (name: string, number: unknown, least: number) => {
    const value = Number(number);

    if(!Number.isInteger(value) || value < least)
      throw new Error(`The backup configuration's ${name} must be a whole number, ${least} or more.`);

    return value;
  };

  if(typeof path != "string" || !path)
    throw new Error("The backup configuration's path must be the folder the dumps are kept in.");

  if(typeof mysqldump != "string" || !mysqldump || typeof mysql != "string" || !mysql)
    throw new Error("The backup configuration's mysqldump and mysql must be the programs' names or paths.");

  if(!Array.isArray(extraArguments) || extraArguments.some(argument => typeof argument != "string" || !argument.startsWith("--")))
    throw new Error("The backup configuration's extraArguments must be a list of options for mysqldump, each starting with --.");

  return { path, keep: whole("keep", keep, 1), connection: typeof connection == "string" && connection ? connection : null, mysqldump, mysql, timeout: whole("timeout", timeout, 1), extraArguments: extraArguments as string[] };
}

// The folder dumps are kept in.
export function folderOf(app: Application, settings: BackupConfig): string {
  return isAbsolute(settings.path) ? settings.path : join(app.basePath, settings.path);
}

// The database a dump is made of, from the app's own database configuration.
export function targetOf(app: Application, settings: BackupConfig): DumpTarget {
  const database = app.make(Config).get("database") as { default?: string; connections?: Record<string, Record<string, unknown>> } | undefined;
  const name = settings.connection ?? database?.default ?? "mysql";
  const connection = database?.connections?.[name];

  if(!connection || connection.driver != "mysql")
    throw new Error(`There's no MySQL connection named ${name} to back up: set backup.connection to one of the database configuration's.`);

  if(typeof connection.database != "string" || !/^[A-Za-z0-9_$.-]+$/.test(connection.database))
    throw new Error("The database's name has characters a backup can't take: letters, digits, underscores, dots, hyphens and $.");

  return { host: String(connection.host ?? "127.0.0.1"), port: Number(connection.port ?? 3306), database: connection.database, username: String(connection.username ?? "root"), password: String(connection.password ?? "") };
}

// What a dump's file is called: the database and the moment (UTC), so they sort by when they were made.
export function fileNameOf(database: string, date: Date): string {
  return `${database}-${date.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "").replace("T", "-")}.sql.gz`;
}

const NAME = /^[A-Za-z0-9_$.-]+-\d{8}-\d{6}\.sql\.gz$/;

export function isBackupName(name: string): boolean {
  return NAME.test(name);
}

// When a dump was made, from its name: `20261129-020000`, which sorts as the time does.
export function stampOf(name: string): string {
  return /(\d{8}-\d{6})\.sql\.gz$/.exec(name)?.[1] ?? "";
}

// The dumps of one database in a folder, newest first. Only files this wrote, and of this database: another's, or anything else in the folder, is never touched.
export async function filesIn(folder: string, database: string): Promise<BackupFile[]> {
  const names = await readdir(folder).catch(() => [] as string[]);
  const files: BackupFile[] = [];

  for(const name of names.filter(each => isBackupName(each) && each.startsWith(`${database}-`) && /^\d{8}-\d{6}\.sql\.gz$/.test(each.slice(database.length + 1)))) {
    const info = await stat(join(folder, name));

    files.push({ name, path: join(folder, name), bytes: info.size, modified: info.mtime });
  }

  return files.sort((a, b) => stampOf(b.name).localeCompare(stampOf(a.name)));
}

// An options file for the MySQL programs, so the password isn't on their command line (where every user's `ps` shows it) and a file only this user can read: removed when `run` is done.
export async function withCredentials<TResult>(target: DumpTarget, run: (optionsFile: string) => Promise<TResult>): Promise<TResult> {
  const folder = join(tmpdir(), `coven-backup-${process.pid}-${Date.now()}`);
  const file = join(folder, "client.cnf");
  const quoted = (text: string) => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;

  await mkdir(folder, { mode: 0o700 });

  try {
    await writeFile(file, `[client]\nhost=${quoted(target.host)}\nport=${target.port}\nuser=${quoted(target.username)}\npassword=${quoted(target.password)}\n`, { mode: 0o600 });
    await chmod(file, 0o600);

    return await run(file);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

// Runs a program, giving back its code and what it wrote to its error output; it and whatever it started are killed if it takes longer than `seconds`.
export function runProgram(program: string, args: readonly string[], seconds: number, handle: (child: ReturnType<typeof spawn>) => Promise<void>): Promise<{ code: number | null; error: string; timedOut: boolean }> {
  return new Promise((resolve, reject) => {
    // Its own process group, so the whole of what it started can be stopped, not only the program.
    const child = spawn(program, [...args], { stdio: ["pipe", "pipe", "pipe"], detached: true });
    let error = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;

      try {
        process.kill(-child.pid!, "SIGKILL");
      } catch {
        child.kill("SIGKILL");
      }
    }, seconds * 1000);

    child.stderr!.on("data", chunk => {
      error = (error + String(chunk)).slice(-4000);
    });
    child.once("error", failure => {
      clearTimeout(timer);
      reject(new Error((failure as NodeJS.ErrnoException).code == "ENOENT" ? `${program} isn't installed, or isn't on the PATH: install the MySQL client tools, or set backup.mysqldump to its path.` : failure.message));
    });
    child.once("close", code => {
      clearTimeout(timer);
      resolve({ code, error: error.trim(), timedOut });
    });
    handle(child).catch(() => {});
  });
}

// The arguments of a dump: consistent without locking (InnoDB's single transaction), with what a restore needs of the database's own code (routines, events, triggers), no tablespace
// privilege asked, binary and big values kept exactly. `--result-file` isn't used: it's written to the pipe, so it's compressed as it comes.
export function dumpArguments(optionsFile: string, target: DumpTarget, extra: readonly string[]): string[] {
  return [`--defaults-extra-file=${optionsFile}`, "--single-transaction", "--quick", "--routines", "--events", "--triggers", "--no-tablespaces", "--hex-blob", "--default-character-set=utf8mb4", "--set-gtid-purged=OFF", ...extra, "--databases", target.database];
}

// Writes a dump to `path`, compressed and then moved into place, so a half-written file never has the name of a good one. Checked: the program's code, the dump's own closing line
// ("-- Dump completed", which a dump cut short lacks) and that the file reads back as gzip. Gives the size.
export async function dumpTo(path: string, program: string, args: readonly string[], seconds: number): Promise<number> {
  const partial = `${path}.partial`;
  let tail = "";
  const { code, error, timedOut } = await runProgram(program, args, seconds, async child => {
    const out = createWriteStream(partial, { mode: 0o600 });
    const counter = async function*(source: AsyncIterable<Buffer>) {
      for await (const chunk of source) {
        tail = (tail + chunk.toString("latin1")).slice(-300);
        yield chunk;
      }
    };

    await pipeline(child.stdout!, counter, createGzip({ level: 9 }), out);
  });

  try {
    if(timedOut)
      throw new Error(`The dump took longer than ${seconds} seconds and was stopped: raise backup.timeout, or dump a smaller database.`);

    if(code !== 0)
      throw new Error(`mysqldump ended with code ${code}${error ? `: ${error}` : "."}`);

    if(!tail.includes("-- Dump completed"))
      throw new Error("The dump has no closing line: it was cut short.");

    await readsAsGzip(partial);
    await rename(partial, path);

    return (await stat(path)).size;
  } catch(failure) {
    await rm(partial, { force: true });

    throw failure;
  }
}

// Whether a file reads back whole as gzip: a bad one fails here, not when it's needed.
export async function readsAsGzip(path: string): Promise<void> {
  await pipeline(createReadStream(path), createGunzip(), async function(source) {
    for await (const chunk of source)
      void chunk;
  });
}

// Feeds a dump to `mysql`, decompressed, as it's read.
export async function restoreFrom(path: string, program: string, args: readonly string[], seconds: number): Promise<void> {
  const { code, error, timedOut } = await runProgram(program, args, seconds, async child => {
    await pipeline(createReadStream(path), createGunzip(), child.stdin!);
  });

  if(timedOut)
    throw new Error(`The restore took longer than ${seconds} seconds and was stopped: raise backup.timeout.`);

  if(code !== 0)
    throw new Error(`mysql ended with code ${code}${error ? `: ${error}` : "."}`);
}

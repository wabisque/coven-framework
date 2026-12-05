import { spawn } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { chmod, mkdir, open, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { compose, PassThrough, Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import type { Application } from "@coven-js/foundation";
import { Config } from "@coven-js/config";
import type { BackupConfig, BackupFile, BackupRetention, DumpTarget } from "#backup";

// `config("backup")` read and checked: a wrong value is an error naming it, at boot.
export function backupConfigOf(value: unknown): BackupConfig {
  const given = value === undefined || value === null ? {} : value;

  if(typeof given != "object" || Array.isArray(given))
    throw new Error("The backup configuration must be an object: config/backup.ts's default export.");

  const { path = "storage/backups", keep = 14, retention = null, encryptionKey = null, connection = null, mysqldump = "mysqldump", mysql = "mysql", timeout = 3600, extraArguments = [] } = given as Record<string, unknown>;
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

  if(retention !== null && "keep" in given)
    throw new Error("The backup configuration has both keep and retention: keep is a count of the newest, retention is how many days, weeks and months; use one.");

  if(encryptionKey !== null && (typeof encryptionKey != "string" || encryptionKey.length < 16))
    throw new Error("The backup configuration's encryptionKey must be a secret of 16 characters or more (BACKUP_KEY), or null for dumps that aren't encrypted.");

  return { path, keep: whole("keep", keep, 1), retention: retentionOf(retention, whole), encryptionKey, connection: typeof connection == "string" && connection ? connection : null, mysqldump, mysql, timeout: whole("timeout", timeout, 1), extraArguments: extraArguments as string[] };
}

function retentionOf(value: unknown, whole: (name: string, number: unknown, least: number) => number): BackupRetention | null {
  if(value === null)
    return null;

  if(typeof value != "object" || Array.isArray(value))
    throw new Error("The backup configuration's retention must be { daily, weekly, monthly }: how many days, weeks and months to keep a dump of.");

  const { daily = 0, weekly = 0, monthly = 0, ...others } = value as Record<string, unknown>;

  if(Object.keys(others).length)
    throw new Error(`The backup configuration's retention has no "${Object.keys(others)[0]}": daily, weekly, monthly.`);

  const retention = { daily: whole("retention.daily", daily, 0), weekly: whole("retention.weekly", weekly, 0), monthly: whole("retention.monthly", monthly, 0) };

  if(!retention.daily && !retention.weekly && !retention.monthly)
    throw new Error("The backup configuration's retention keeps nothing: give daily, weekly or monthly a number of 1 or more.");

  return retention;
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
export function fileNameOf(database: string, date: Date, encrypted = false): string {
  return `${database}-${date.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "").replace("T", "-")}.sql.gz${encrypted ? ".enc" : ""}`;
}

const NAME = /^[A-Za-z0-9_$.-]+-\d{8}-\d{6}\.sql\.gz(\.enc)?$/;

export function isBackupName(name: string): boolean {
  return NAME.test(name);
}

// When a dump was made, from its name: `20261129-020000`, which sorts as the time does.
export function stampOf(name: string): string {
  return /(\d{8}-\d{6})\.sql\.gz(?:\.enc)?$/.exec(name)?.[1] ?? "";
}

// The dumps of one database in a folder, newest first. Only files this wrote, and of this database: another's, or anything else in the folder, is never touched.
export async function filesIn(folder: string, database: string): Promise<BackupFile[]> {
  const names = await readdir(folder).catch(() => [] as string[]);
  const files: BackupFile[] = [];

  for(const name of names.filter(each => isBackupName(each) && each.startsWith(`${database}-`) && /^\d{8}-\d{6}\.sql\.gz(\.enc)?$/.test(each.slice(database.length + 1)))) {
    const info = await stat(join(folder, name));

    files.push({ name, path: join(folder, name), bytes: info.size, modified: info.mtime });
  }

  return files.sort((a, b) => stampOf(b.name).localeCompare(stampOf(a.name)));
}

// The names of the dumps retention keeps, from the names of all, newest first: for each of the last `daily` days, `weekly` ISO weeks and `monthly` months that have a dump, the newest
// of that day, week or month (UTC) — as restic's --keep-daily, --keep-weekly and --keep-monthly do — and always the newest of all. A period with no dump isn't counted: a week the server was
// off doesn't use one of the four.
export function keptBy(names: readonly string[], retention: BackupRetention): Set<string> {
  const kept = new Set<string>(names.slice(0, 1));
  const tiers: [number, (stamp: string) => string][] = [
    [retention.daily, stamp => stamp.slice(0, 8)],
    [retention.weekly, isoWeekOf],
    [retention.monthly, stamp => stamp.slice(0, 6)],
  ];

  for(const [count, periodOf] of tiers) {
    const seen = new Set<string>();

    for(const name of names) {
      if(seen.size >= count)
        break;

      const period = periodOf(stampOf(name));

      if(!seen.has(period)) {
        seen.add(period);
        kept.add(name);
      }
    }
  }

  return kept;
}

// The ISO week a stamp (`20261129-020000`, UTC) is in, as `2026-W48`: the week of its Thursday, which names the year.
function isoWeekOf(stamp: string): string {
  const date = new Date(Date.UTC(Number(stamp.slice(0, 4)), Number(stamp.slice(4, 6)) - 1, Number(stamp.slice(6, 8))));
  const day = date.getUTCDay() || 7;

  date.setUTCDate(date.getUTCDate() + 4 - day);

  const year = date.getUTCFullYear();

  return `${year}-W${Math.ceil(((date.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7)}`;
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
    // Done when the program has ended and what `handle` does with its streams has too: a dump's file isn't whole until its last stage has written it.
    const handled = handle(child).catch(() => {});

    child.once("close", code => {
      clearTimeout(timer);
      void handled.then(() => resolve({ code, error: error.trim(), timedOut }));
    });
  });
}

// The arguments of a dump: consistent without locking (InnoDB's single transaction), with what a restore needs of the database's own code (routines, events, triggers), no tablespace
// privilege asked, binary and big values kept exactly. `--result-file` isn't used: it's written to the pipe, so it's compressed as it comes.
export function dumpArguments(optionsFile: string, target: DumpTarget, extra: readonly string[]): string[] {
  return [`--defaults-extra-file=${optionsFile}`, "--single-transaction", "--quick", "--routines", "--events", "--triggers", "--no-tablespaces", "--hex-blob", "--default-character-set=utf8mb4", "--set-gtid-purged=OFF", ...extra, "--databases", target.database];
}

// The encrypted dump's layout (version 1): `CVBK`, a version byte, the 16-byte salt the key is made from (scrypt, of the passphrase) and the 12-byte IV, then the
// ciphertext (AES-256-GCM, those first 33 bytes its additional data, so a changed header fails as a changed body does), then the 16-byte tag. The version byte is how the
// layout can change later without a dump made now becoming unreadable.
const MAGIC = Buffer.from("CVBK");
const VERSION = 1;
const SALT = 16;
const IV = 12;
const TAG = 16;
const HEADER = MAGIC.length + 1 + SALT + IV;

function keyFor(passphrase: string, salt: Buffer) {
  return scryptSync(passphrase, salt, 32);
}

// Encrypts what's piped through it, as a stage of a pipeline: the header, the ciphertext, the tag.
function encrypting(passphrase: string) {
  return async function*(source: AsyncIterable<Buffer>) {
    const salt = randomBytes(SALT);
    const iv = randomBytes(IV);
    const header = Buffer.concat([MAGIC, Buffer.from([VERSION]), salt, iv]);
    const cipher = createCipheriv("aes-256-gcm", keyFor(passphrase, salt), iv, { authTagLength: TAG });

    cipher.setAAD(header);
    yield header;

    for await (const chunk of source)
      yield cipher.update(chunk);

    yield cipher.final();
    yield cipher.getAuthTag();
  };
}

// A dump's plain text, as a stream: gunzipped, and decrypted first when its name ends `.enc` — chosen by the name, not by whether a key is set, so a folder of old and new
// dumps reads alike. Decrypted text arrives before its tag has been checked (that's the end of the file), so nothing may be done with it until the stream has ended without
// an error: `verifyDump()` reads one through first.
export async function openDump(path: string, key: string | null, encrypted = path.endsWith(".enc")): Promise<Readable> {
  const out = new PassThrough();

  if(!encrypted) {
    pipeline(createReadStream(path), createGunzip(), out).catch(failure => out.destroy(failure));

    return out;
  }

  if(key === null)
    throw new Error("This backup is encrypted, and no key is set: set backup.encryptionKey (BACKUP_KEY) to the one it was made with.");

  const damaged = (detail: string) => new Error(`The backup couldn't be decrypted: the key isn't the one it was made with, or the file is damaged (${detail}).`);
  const handle = await open(path, "r");
  const header = Buffer.alloc(HEADER);
  const tag = Buffer.alloc(TAG);
  let size: number;

  try {
    size = (await handle.stat()).size;

    if(size <= HEADER + TAG)
      throw damaged("it's too short");

    await handle.read(header, 0, HEADER, 0);
    await handle.read(tag, 0, TAG, size - TAG);
  } finally {
    await handle.close();
  }

  if(!header.subarray(0, MAGIC.length).equals(MAGIC))
    throw new Error("This isn't an encrypted Coven backup.");

  if(header[MAGIC.length] !== VERSION)
    throw new Error(`This backup is of layout ${header[MAGIC.length]}, which this version of Coven can't read: update @coven-js/backup.`);

  const decipher = createDecipheriv("aes-256-gcm", keyFor(key, header.subarray(MAGIC.length + 1, MAGIC.length + 1 + SALT)), header.subarray(MAGIC.length + 1 + SALT), { authTagLength: TAG });

  decipher.setAAD(header);
  decipher.setAuthTag(tag);
  const plain = compose(createReadStream(path, { start: HEADER, end: size - TAG - 1 }), decipher, createGunzip());

  // Any failure of the three — a tag that doesn't hold, text that isn't gzip because the key was another's — is said as the one thing it means.
  return Readable.from((async function*() {
    try {
      for await (const chunk of plain)
        yield chunk;
    } catch(failure) {
      throw damaged(failure instanceof Error ? failure.message : String(failure));
    }
  })());
}

// Writes a dump to `path`, compressed (and encrypted, with a key) and then moved into place, so a half-written file never has the name of a good one. Checked: the program's
// code, the dump's own closing line ("-- Dump completed", which a dump cut short lacks) and that the file reads back whole. Gives the size.
export async function dumpTo(path: string, program: string, args: readonly string[], seconds: number, key: string | null = null): Promise<number> {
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

    if(key === null)
      await pipeline(child.stdout!, counter, createGzip({ level: 9 }), out);
    else
      await pipeline(child.stdout!, counter, createGzip({ level: 9 }), encrypting(key), out);
  });

  try {
    if(timedOut)
      throw new Error(`The dump took longer than ${seconds} seconds and was stopped: raise backup.timeout, or dump a smaller database.`);

    if(code !== 0)
      throw new Error(`mysqldump ended with code ${code}${error ? `: ${error}` : "."}`);

    if(!tail.includes("-- Dump completed"))
      throw new Error("The dump has no closing line: it was cut short.");

    await verifyDump(partial, key, key !== null);
    await rename(partial, path);

    return (await stat(path)).size;
  } catch(failure) {
    await rm(partial, { force: true });

    throw failure;
  }
}

// Whether a dump reads back whole — decrypted with its tag checked, and gunzipped to its end: a bad one fails here, not when it's needed. `encrypted` for a file that isn't named `.enc` yet
// (one being written).
export async function verifyDump(path: string, key: string | null, encrypted = path.endsWith(".enc")): Promise<void> {
  for await (const chunk of await openDump(path, key, encrypted))
    void chunk;
}

// Feeds a dump to `mysql`, decompressed, as it's read.
export async function restoreFrom(path: string, program: string, args: readonly string[], seconds: number, key: string | null = null): Promise<void> {
  const { code, error, timedOut } = await runProgram(program, args, seconds, async child => {
    await pipeline(await openDump(path, key), child.stdin!);
  });

  if(timedOut)
    throw new Error(`The restore took longer than ${seconds} seconds and was stopped: raise backup.timeout.`);

  if(code !== 0)
    throw new Error(`mysql ended with code ${code}${error ? `: ${error}` : "."}`);
}

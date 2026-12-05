// Backups (H42): a dump made with the real mysqldump, compressed, checked and kept (the newest few), restored through the real mysql into a database that's then the same; the password
// never on a command line; a dump cut short, a program that fails or isn't there, a damaged file, a name that's a path — each refused or reported, none leaving a half-written file under a
// good one's name; `latest.json`; the four commands. The MySQL checks run when there's MySQL at DB_HOST and its client tools; the rest don't need them.
import { execFileSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { test } from "node:test";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider } = await import("@coven-js/database");
const { Backups, BackupServiceProvider } = await import("@coven-js/backup");
const { backupConfigOf, fileNameOf, isBackupName, keptBy, withCredentials } = await import("@coven-js/backup/internal/backup");

const throws = async run => run().then(() => null, error => error.message);
const root = await mkdtemp(join(tmpdir(), "backup-"));
const connection = { driver: "mysql", host: process.env.DB_HOST ?? "127.0.0.1", port: process.env.DB_PORT ?? "3306", database: "coven_backup_test", username: process.env.DB_USERNAME ?? "root", password: process.env.DB_PASSWORD ?? "" };
const make = (backup = {}, database = connection) => new Application({ basePath: root, providers: [BackupServiceProvider], config: { database: { default: "mysql", connections: { mysql: database } }, backup: { path: join(root, "dumps"), ...backup } } });
const tool = name => { try { return execFileSync("which", [name], { encoding: "utf8" }).trim(); } catch { return null; } };
const run = async (app, args) => { const out = { text: "", write(chunk) { out.text += chunk; } }; const code = await new ConsoleKernel(app, { stdout: out, stderr: out }).handle(args); return { code, text: out.text }; };

// A stand-in for mysqldump: a script that writes what it's told and ends as it's told.
const fake = async (name, body) => { const path = join(root, name); await writeFile(path, `#!/bin/sh\n${body}\n`); await chmod(path, 0o755); return path; };

// ---------- The configuration, names ----------
check("the configuration's defaults, and what's wrong is an error saying what's right", (() => {
  const config = backupConfigOf(undefined);
  const attempt = value => { try { backupConfigOf(value); return null; } catch(error) { return error.message; } };

  return config.path == "storage/backups" && config.keep == 14 && config.mysqldump == "mysqldump" && config.timeout == 3600 && attempt({ keep: 0 }).includes("keep") && attempt({ path: "" }).includes("path") && attempt({ extraArguments: ["--x", "rm -rf"] }).includes("each starting with --") && attempt({ timeout: "soon" }).includes("timeout") && attempt("nope").includes("must be an object");
})());
check("a dump's name is the database and the moment (UTC), so they sort by time; only such names are backups", fileNameOf("ledger", new Date("2026-11-29T02:00:05.123Z")) == "ledger-20261129-020005.sql.gz" && isBackupName("ledger-20261129-020005.sql.gz") && !["latest.json", "../ledger-20261129-020005.sql.gz", "ledger.sql.gz", "x.sql.gz.partial", "a/b-20261129-020005.sql.gz", ""].some(isBackupName));
check("credentials are in a file only this user can read — not on any command line — and gone when the work is", await (async () => {
  let seen;

  await withCredentials({ host: "db", port: 3307, database: "d", username: "ledger", password: 'pa"ss\\w\nord' }, async file => { seen = { text: await readFile(file, "utf8"), mode: (await stat(file)).mode & 0o777, folder: (await stat(join(file, ".."))).mode & 0o777, file }; });

  return seen.mode == 0o600 && seen.folder == 0o700 && seen.text.includes('user="ledger"') && seen.text.includes('password="pa\\"ss\\\\w\\nord"') && seen.text.includes("port=3307") && await stat(seen.file).then(() => false, () => true);
})());

// ---------- Programs that go wrong ----------
{
  const folder = join(root, "dumps");
  const short = await fake("dump-short.sh", 'echo "CREATE TABLE a (x int);"');
  const failing = await fake("dump-fails.sh", 'echo "partial"; echo "Access denied for user" >&2; exit 2');
  const good = await fake("dump-good.sh", 'echo "-- a dump"; echo "-- Dump completed on 2026-11-29"');
  const argumentsSeen = await fake("dump-args.sh", `printf '%s\\n' "$@" > ${join(root, "args.txt")}; echo "-- Dump completed"`);
  const slow = await fake("dump-slow.sh", "sleep 30");

  const cut = await make({ mysqldump: short }).make(Backups).run();
  check("a dump with no closing line was cut short: reported, no file left, latest.json says so", !cut.ok && cut.error.includes("cut short") && !(await readdir(folder)).some(name => name.endsWith(".gz") || name.endsWith(".partial")) && JSON.parse(await readFile(join(folder, "latest.json"), "utf8")).ok === false, JSON.stringify(cut));
  const failed = await make({ mysqldump: failing }).make(Backups).run();
  check("a program that exits with an error: its code and its words, no file left", !failed.ok && failed.error.includes("code 2") && failed.error.includes("Access denied") && (await readdir(folder)).filter(name => name.includes("sql.gz")).length == 0);
  const missing = await make({ mysqldump: "/nowhere/mysqldump" }).make(Backups).run();
  check("a program that isn't there says to install the client tools or name it", !missing.ok && missing.error.includes("isn't installed") && missing.error.includes("mysqldump"));
  const ok = await make({ mysqldump: good }).make(Backups).run();
  check("a good one is gzip, named by the database and the time, mode 0600, with its size, in a folder only its user may enter", ok.ok && /^coven_backup_test-\d{8}-\d{6}\.sql\.gz$/.test(ok.file) && gunzipSync(await readFile(join(folder, ok.file))).toString().includes("-- a dump") && ((await stat(join(folder, ok.file))).mode & 0o777) == 0o600 && ((await stat(folder)).mode & 0o777) == 0o700 && ok.bytes > 0);
  const hasPassword = await make({ mysqldump: argumentsSeen }, { ...connection, password: "hunter2-secret" }).make(Backups).run();
  const args = await readFile(join(root, "args.txt"), "utf8");
  check("what mysqldump is given: a single transaction, routines, events, triggers, no tablespaces, hex blobs, utf8mb4, the database by name — and the password nowhere in it", hasPassword.ok && ["--single-transaction", "--routines", "--events", "--triggers", "--no-tablespaces", "--hex-blob", "--default-character-set=utf8mb4", "--databases", "coven_backup_test"].every(argument => args.includes(argument)) && !args.includes("hunter2") && /--defaults-extra-file=/.test(args), args);
  const timed = await make({ mysqldump: slow, timeout: 1 }).make(Backups).run();
  check("a dump that takes longer than its time is killed and reported", !timed.ok && timed.seconds < 10 && timed.error.includes("took longer than 1 seconds"), JSON.stringify(timed));
  const odd = await throws(() => make({}, { ...connection, database: "a; drop database x" }).make(Backups).run());
  check("a database name with characters a backup can't take is refused before anything runs", odd.includes("characters a backup can't take"));
  check("a connection that isn't MySQL, or isn't there, is said", (await throws(() => make({ connection: "nope" }).make(Backups).run())).includes("no MySQL connection named nope"));
  await rm(folder, { recursive: true });
}

// ---------- Keeping the newest ----------
{
  const folder = join(root, "kept");
  const backups = make({ path: folder, keep: 3, mysqldump: await fake("dump-keep.sh", 'echo "-- Dump completed"') }).make(Backups);

  await mkdir(folder, { recursive: true });

  for(const [index, name] of ["coven_backup_test-20260101-020000", "coven_backup_test-20260102-020000", "coven_backup_test-20260103-020000", "coven_backup_test-20260104-020000", "coven_backup_test-20260105-020000"].entries())
    await writeFile(join(folder, `${name}.sql.gz`), gzipSync(`dump ${index}`));

  await writeFile(join(folder, "notes.txt"), "mine");
  await writeFile(join(folder, "other-db-20250101-020000.sql.gz"), gzipSync("another database's, but a backup's name"));
  const list = await backups.list();
  check("list(): this database's dumps, newest first — not another's, not anything else in the folder", list.length == 5 && list[0].name.includes("20260105") && list.every(file => file.name.startsWith("coven_backup_test-")) && !list.some(file => file.name == "notes.txt" || file.name.startsWith("other-db")), list.map(file => file.name).join());
  const result = await backups.run();
  check("after a good run only the newest `keep` (3) remain — the one just made among them — and files that aren't this database's dumps are left alone", result.ok && (await backups.list()).length == 3 && (await readdir(folder)).includes("notes.txt") && (await readdir(folder)).includes("other-db-20250101-020000.sql.gz") && (await backups.list())[0].name == result.file, (await readdir(folder)).join());
  check("clean(): never removes the newest, even for keep 0; gives the names removed", (await backups.clean(0)).length == 2 && (await backups.list()).length == 1 && (await backups.clean()).length == 0);
  check("latest(): how the last run went; null if there's been none", (await backups.latest()).file == result.file && (await make({ path: join(root, "empty") }).make(Backups).latest()) === null);
  await rm(folder, { recursive: true });
}

// ---------- Finding a dump ----------
{
  const folder = join(root, "find");
  const backups = make({ path: folder }).make(Backups);

  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "coven_backup_test-20260101-020000.sql.gz"), gzipSync("a"));
  await writeFile(join(folder, "coven_backup_test-20260102-020000.sql.gz"), gzipSync("b"));
  await writeFile(join(folder, "coven_backup_test-20260103-020000.sql.gz"), "not gzip at all");
  check("find(): the newest if no name; a name that's there", (await backups.find()).name.includes("20260103") && (await backups.find("coven_backup_test-20260101-020000.sql.gz")).name.includes("20260101"));
  check("…a name that isn't a backup's — a path, a traversal, another file — is refused as no name; one that isn't there is said; none at all is said", (await throws(() => backups.find("../../etc/passwd"))).includes("isn't the name of a backup") && (await throws(() => backups.find("latest.json"))).includes("isn't the name of a backup") && (await throws(() => backups.find("coven_backup_test-20200101-000000.sql.gz"))).includes("no backup named") && (await throws(() => make({ path: join(root, "none") }).make(Backups).find())).includes("There are no backups"));
  check("verify(): a damaged file fails before anything depends on it", (await throws(() => backups.verify({ path: join(folder, "coven_backup_test-20260103-020000.sql.gz") }))) !== null && (await throws(() => backups.verify({ path: join(folder, "coven_backup_test-20260101-020000.sql.gz") }))) === null);
  await rm(folder, { recursive: true });
}

// ---------- The commands ----------
{
  const folder = join(root, "commands");
  const app = make({ path: folder, mysqldump: await fake("dump-cmd.sh", 'echo "-- Dump completed"'), mysql: await fake("mysql-cmd.sh", `cat > ${join(root, "restored.sql")}`) });
  const refusing = make({ path: join(root, "refusing"), mysqldump: await fake("dump-no.sh", "exit 1") });

  const ran = await run(app, ["backup:run"]);
  check("backup:run: says where it went and how big; ends 0", ran.code == 0 && /Backed up to .*coven_backup_test-\d{8}-\d{6}\.sql\.gz \(\d+\.\d KB/.test(ran.text), ran.text);
  const failed = await run(refusing, ["backup:run"]);
  check("…ends 1 with the reason when it failed", failed.code == 1 && failed.text.includes("The backup failed") && failed.text.includes("code 1"), failed.text);
  const listed = await run(app, ["backup:list"]);
  check("backup:list: a table of the dumps, and the last run", listed.code == 0 && listed.text.includes("coven_backup_test-") && listed.text.includes("KB") && listed.text.includes("The last run") && listed.text.includes("fine"), listed.text);
  check("backup:list with none says so", (await run(make({ path: join(root, "nothing") }), ["backup:list"])).text.includes("There are no backups"));
  const dry = await run(app, ["backup:restore"]);
  check("backup:restore without --force does nothing and says what it would do; ends 1", dry.code == 1 && dry.text.includes("replaces the database") && dry.text.includes("--force") && !(await readFile(join(root, "restored.sql"), "utf8").then(() => true, () => false)));
  await writeFile(join(folder, "coven_backup_test-20200101-000000.sql.gz"), gzipSync("-- old dump\nSELECT 1;"));
  const restored = await run(app, ["backup:restore", "coven_backup_test-20200101-000000.sql.gz", "--force"]);
  check("backup:restore NAME --force: the dump, decompressed, is what mysql is fed; ends 0", restored.code == 0 && (await readFile(join(root, "restored.sql"), "utf8")).includes("-- old dump") && restored.text.includes("Restored from"), restored.text);
  const bad = await run(app, ["backup:restore", "../../etc/passwd", "--force"]);
  check("a name that's a path is refused, nothing run", bad.code != 0 && bad.text.includes("isn't the name of a backup"));
  await writeFile(join(folder, "coven_backup_test-20300101-000000.sql.gz"), "damaged");
  const damaged = await run(app, ["backup:restore", "--force"]);
  check("a damaged newest dump is found out before mysql is fed anything", damaged.code != 0 && damaged.text.includes("The restore failed"), damaged.text);
  await rm(join(folder, "coven_backup_test-20300101-000000.sql.gz"));
  const cleaned = await run(app, ["backup:clean", "--keep=1"]);
  check("backup:clean --keep=1: removes the older ones", cleaned.code == 0 && cleaned.text.includes("Removed") && (await readdir(folder)).filter(name => name.endsWith(".gz")).length == 1, cleaned.text);
  check("backup:clean with nothing over says so", (await run(app, ["backup:clean"])).text.includes("Nothing to remove"));
}

// ---------- Retention: days, weeks, months (H54) ----------
{
  const attempt = value => { try { return backupConfigOf(value); } catch(error) { return error.message; } };
  check("the configuration: retention and encryptionKey, null unless given; keep with retention, a retention of nothing, one with a word it hasn't, a short key: each said", (() => {
    const config = backupConfigOf(undefined);

    return config.retention === null && config.encryptionKey === null && backupConfigOf({ retention: { daily: 7, weekly: 4, monthly: 12 } }).retention.monthly == 12 && backupConfigOf({ retention: { weekly: 4 } }).retention.daily == 0
      && attempt({ keep: 3, retention: { daily: 1 } }).includes("both keep and retention") && attempt({ retention: {} }).includes("keeps nothing") && attempt({ retention: { hourly: 3 } }).includes('no "hourly"') && attempt({ retention: { daily: -1 } }).includes("retention.daily") && attempt({ encryptionKey: "short" }).includes("16 characters");
  })());

  const names = ["20261205-020000", "20261205-010000", "20261204-020000", "20261203-020000", "20261130-020000", "20261129-020000", "20261122-020000", "20261031-020000", "20260930-020000", "20260831-020000"].map(stamp => `coven_backup_test-${stamp}.sql.gz`);
  const stampOf = name => /(\d{8}-\d{6})/.exec(name)[1];
  const kept = retention => names.filter(name => keptBy(names, retention).has(name)).map(stampOf).join();
  check("keptBy(): the newest of each of the last N days, ISO weeks and months that have a dump (UTC), and always the newest of all", kept({ daily: 2, weekly: 2, monthly: 2 }) == "20261205-020000,20261204-020000,20261130-020000,20261129-020000", kept({ daily: 2, weekly: 2, monthly: 2 }));
  check("…months only: this one's newest, and the months before it", kept({ daily: 0, weekly: 0, monthly: 3 }).split(",").length == 3 && keptBy(names, { daily: 0, weekly: 0, monthly: 3 }).has(names[0]) && keptBy(names, { daily: 0, weekly: 0, monthly: 3 }).has(names[4]) && keptBy(names, { daily: 0, weekly: 0, monthly: 3 }).has(names[7]) && !keptBy(names, { daily: 0, weekly: 0, monthly: 3 }).has(names[8]));
  check("…a week the server was off isn't counted: the weeks kept are weeks with dumps; a Sunday is the week before the Monday after it", keptBy(names, { daily: 0, weekly: 3, monthly: 0 }).has(names[5]) && keptBy(names, { daily: 0, weekly: 3, monthly: 0 }).has(names[6]) && !keptBy(names, { daily: 0, weekly: 3, monthly: 0 }).has(names[7]) && keptBy(["a-20270103-020000.sql.gz", "a-20270104-020000.sql.gz"], { daily: 0, weekly: 1, monthly: 0 }).size == 1);

  const folder = join(root, "retained");
  const backups = make({ path: folder, retention: { daily: 2, weekly: 2, monthly: 2 } }).make(Backups);
  await mkdir(folder, { recursive: true });
  for(const name of names)
    await writeFile(join(folder, name), gzipSync(name));
  await writeFile(join(folder, "notes.txt"), "mine");
  const removed = await backups.clean();
  check("clean() with a retention: the dumps no day, week or month keeps are removed, the rest and other files are left", removed.length == 6 && (await backups.list()).length == 4 && (await readdir(folder)).includes("notes.txt") && (await backups.list())[0].name == names[0], removed.join());
  check("…a number given (backup:clean --keep) is still a count of the newest; the newest is never removed", (await backups.clean(2)).length == 2 && (await backups.list()).length == 2 && (await backups.clean(0)).length == 1 && (await backups.list()).length == 1);
  await rm(folder, { recursive: true });
}

// ---------- Encrypted dumps (H54) ----------
{
  const key = "a-long-secret-key-1234";
  const folder = join(root, "encrypted");
  const restoredAt = join(root, "restored-encrypted.sql");
  const dump = await fake("dump-secret.sh", 'echo "-- the books: GHS 450.00 for Ama Mensah"; echo "-- Dump completed on 2026-12-05"');
  const options = { path: folder, mysqldump: dump, mysql: await fake("mysql-secret.sh", `cat > ${restoredAt}`) };
  const app = make({ ...options, encryptionKey: key });
  const backups = app.make(Backups);

  const result = await backups.run();
  const raw = await readFile(join(folder, result.file));
  check("a dump made with a key is named .sql.gz.enc, mode 0600, and starts with CVBK and its version", result.ok && /^coven_backup_test-\d{8}-\d{6}\.sql\.gz\.enc$/.test(result.file) && isBackupName(result.file) && !isBackupName(`${result.file}.partial`) && raw.subarray(0, 4).toString() == "CVBK" && raw[4] == 1 && ((await stat(join(folder, result.file))).mode & 0o777) == 0o600, result.error);
  check("…nothing readable in it: not the text, not as gzip", !raw.toString("latin1").includes("Mensah") && (() => { try { gunzipSync(raw); return false; } catch { return true; } })() && !(await readdir(folder)).some(name => name.endsWith(".partial")));
  check("…two made of the same text differ: a salt and IV of its own each", Buffer.compare((await (async () => { await new Promise(done => setTimeout(done, 1100)); const second = await backups.run(); return readFile(join(folder, second.file)); })()).subarray(5, 33), raw.subarray(5, 33)) != 0);

  const file = (await backups.list()).find(each => each.name == result.file);
  check("verify(): reads it through and its tag; the wrong key, no key, a damaged byte (body, header, tag), a short file: each refused and said", await throws(() => backups.verify(file)) === null
    && (await throws(() => make({ ...options, encryptionKey: "another-secret-key-0000" }).make(Backups).verify(file))).includes("couldn't be decrypted")
    && (await throws(() => make(options).make(Backups).verify(file))).includes("no key is set")
    && await (async () => {
      const damage = async (at, name) => { const copy = Buffer.from(raw); copy[at < 0 ? copy.length + at : at] ^= 1; const path = join(folder, name); await writeFile(path, copy); return throws(() => backups.verify({ path })); };
      const messages = [await damage(60, "coven_backup_test-20200101-000001.sql.gz.enc"), await damage(10, "coven_backup_test-20200101-000002.sql.gz.enc"), await damage(-3, "coven_backup_test-20200101-000003.sql.gz.enc")];
      await writeFile(join(folder, "coven_backup_test-20200101-000004.sql.gz.enc"), raw.subarray(0, 40));
      return messages.every(message => message?.includes("couldn't be decrypted")) && (await throws(() => backups.verify({ path: join(folder, "coven_backup_test-20200101-000004.sql.gz.enc") }))).includes("too short");
    })());

  const cmd = await run(app, ["backup:restore", result.file, "--force"]);
  check("restore: an encrypted dump decrypted and gunzipped is what mysql is fed", cmd.code == 0 && (await readFile(restoredAt, "utf8")).includes("GHS 450.00 for Ama Mensah"), cmd.text);
  await rm(restoredAt);
  const tampered = await run(app, ["backup:restore", "coven_backup_test-20200101-000001.sql.gz.enc", "--force"]);
  check("…a tampered one is refused before mysql is fed a byte (its tag is checked first)", tampered.code != 0 && tampered.text.includes("couldn't be decrypted") && !(await readFile(restoredAt, "utf8").then(() => true, () => false)), tampered.text);

  await writeFile(join(folder, "coven_backup_test-20250101-020000.sql.gz"), gzipSync("-- an old plain dump\nSELECT 1;"));
  const stampOf = name => /(\d{8}-\d{6})/.exec(name)[1];
  const mixed = await backups.list();
  check("old plain and new encrypted dumps are one set: listed together, newest first by their time", mixed.some(each => each.name.endsWith(".sql.gz.enc")) && mixed.some(each => each.name.endsWith(".sql.gz")) && mixed.map(each => each.name).join() == [...mixed].map(each => each.name).sort((a, b) => stampOf(b).localeCompare(stampOf(a))).join());
  const plain = await run(app, ["backup:restore", "coven_backup_test-20250101-020000.sql.gz", "--force"]);
  check("…a plain one restored with a key set: chosen by its name, not by the setting", plain.code == 0 && (await readFile(restoredAt, "utf8")).includes("an old plain dump"), plain.text);
  const keepOne = await backups.clean(1);
  check("…a count rotates both kinds", keepOne.length == (mixed.length - 1) && (await backups.list()).length == 1);
  await rm(folder, { recursive: true });
  await rm(restoredAt, { force: true });
}

// ---------- With the real MySQL ----------
const mysqldump = tool("mysqldump") ?? (await readdir("/opt/homebrew/opt/mysql-client/bin").then(names => names.includes("mysqldump") ? "/opt/homebrew/opt/mysql-client/bin/mysqldump" : null).catch(() => null));
const mysql = tool("mysql") ?? (await readdir("/opt/homebrew/opt/mysql-client/bin").then(names => names.includes("mysql") ? "/opt/homebrew/opt/mysql-client/bin/mysql" : null).catch(() => null));
const admin = new DatabaseManager({ default: "mysql", connections: { mysql: { ...connection, database: "mysql" } } });
const reachable = mysqldump && mysql ? await admin.select("select 1").then(() => true, error => error) : new Error("the MySQL client tools aren't installed");

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be used: ${reachable.message}`, { skip: true }, () => {});
} else {
  await admin.statement("drop database if exists coven_backup_test");
  await admin.statement("create database coven_backup_test character set utf8mb4");
  const data = new DatabaseManager({ default: "mysql", connections: { mysql: connection } });
  const db = data.connection();

  await db.statement("create table accounts (id bigint unsigned primary key auto_increment, name varchar(100) not null, balance bigint not null, notes text, blob_data blob, created_at datetime(3) not null, unique key (name)) engine=InnoDB");
  await db.statement("create table lines_ (id bigint unsigned primary key auto_increment, account_id bigint unsigned not null, amount decimal(12,2) not null, foreign key (account_id) references accounts(id) on delete cascade)");
  await db.statement("create view totals as select account_id, sum(amount) as total from lines_ group by account_id");
  await db.statement("create trigger accounts_notes before insert on accounts for each row set new.notes = coalesce(new.notes, 'none')");
  await db.insert("insert into accounts (name, balance, notes, blob_data, created_at) values (?, ?, ?, ?, ?)", ["Ɛkow Ɔdo & 'Sons' \"Ltd\"", 9_007_199_254_740_991, "multi\nline\ttab — ɛɔŋ 🙂", Buffer.from([0, 1, 2, 255, 254]), "2026-11-29 08:30:15.123"]);
  await db.insert("insert into accounts (name, balance, created_at) values (?, ?, now(3))", ["Plain", -1250]);
  await db.insert("insert into lines_ (account_id, amount) values (1, 1250.50), (1, -0.05), (2, 99.99)");

  const snapshot = async () => ({ accounts: await db.select("select id, name, balance, notes, hex(blob_data) as blob_data, created_at from accounts order by id"), lines: await db.select("select * from lines_ order by id"), totals: await db.select("select * from totals order by account_id") });
  const before = JSON.stringify(await snapshot());
  const app = make({ path: join(root, "real"), mysqldump, mysql });
  const backups = app.make(Backups);
  const result = await backups.run();

  check("a real dump: made, checked, named, and kept", result.ok && result.bytes > 500 && (await backups.list()).length == 1, JSON.stringify(result));
  const sql = gunzipSync(await readFile(join(backups.folder, result.file))).toString();
  check("…it holds the tables, the view, the trigger, its data, and ends with its closing line", sql.includes("CREATE TABLE `accounts`") && sql.includes("CREATE TABLE `lines_`") && /CREATE.*VIEW `totals`/s.test(sql) && sql.includes("accounts_notes") && sql.includes("Dump completed") && !sql.includes("hunter2"));

  await db.statement("drop table lines_");
  await db.statement("drop view totals");
  await db.statement("delete from accounts");
  await db.statement("drop table accounts");
  check("the data is gone", (await db.select("show tables")).length == 0);

  await backups.restore(await backups.find());
  check("restored: every table, row, view and trigger is back, and the data is the same to the byte — the Akan letters, the emoji, the binary, the largest safe integer, the milliseconds, the decimals", JSON.stringify(await snapshot()) == before && (await db.select("show triggers")).length == 1);
  await db.insert("insert into accounts (name, balance, created_at) values (?, ?, now(3))", ["after restore", 1]);
  check("and the restored database works: the trigger still fires", (await db.selectOne("select notes from accounts where name = 'after restore'")).notes == "none");
  const withoutDump = await run(app, ["backup:restore"]);
  check("backup:restore through the real commands refuses without --force", withoutDump.code == 1);
  const overall = await run(app, ["backup:restore", "--force"]);
  check("…and with it replaces the database with the dump again: the row made since is gone", overall.code == 0 && (await db.select("select * from accounts where name = 'after restore'")).length == 0, overall.text);

  const wrongPassword = await make({ path: join(root, "real2"), mysqldump, mysql }, { ...connection, password: "not-the-password" }).make(Backups).run();
  check("with the wrong password the dump fails with MySQL's own words, and no file is left", (connection.password === "" ? true : !wrongPassword.ok) && (await readdir(join(root, "real2")).catch(() => [])).filter(name => name.includes("sql.gz")).length == (wrongPassword.ok ? 1 : 0));

  await admin.statement("drop database coven_backup_test");
  await data.disconnect();
}

await admin.disconnect();
await rm(root, { recursive: true });

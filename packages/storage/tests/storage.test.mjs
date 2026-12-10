// Files on disks (H67): kept inside their folder whatever the path says, uploads kept under names made for them, and a request's file stored through its own.
import { check } from "@coven-js/suite/check";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Application } from "@coven-js/foundation";
import { Config } from "@coven-js/config";
import { ErrorHandler, UploadedFile, serve } from "@coven-js/http";
import { Disk, LocalDriver, Storage, StorageError, StorageManager, StorageServiceProvider } from "@coven-js/storage";

const base = await mkdtemp(join(tmpdir(), "coven-storage-test-"));
const outside = join(base, "outside");
const root = join(base, "disk");

await mkdir(outside);
await writeFile(join(outside, "secret.txt"), "secret");

const disk = new Disk(new LocalDriver(root));
const failure = async action => action().then(() => null, error => error);
const unsafe = async action => (await failure(action))?.code == "unsafe_path";

// Keeping and finding.
{
  check("put gives the path, tidied, and the file is there", await disk.put("notes//a.txt", "hello") == "notes/a.txt" && await disk.text("notes/a.txt") == "hello");
  check("a file is private to its user", ((await stat(join(root, "notes/a.txt"))).mode & 0o077) == 0 && ((await stat(join(root, "notes"))).mode & 0o077) == 0);
  check("put replaces, and leaves no temporary file", await disk.put("notes/a.txt", "again") == "notes/a.txt" && await disk.text("notes/a.txt") == "again" && (await readdir(join(root, "notes"))).join() == "a.txt");
  check("exists, missing and size", await disk.exists("notes/a.txt") && await disk.missing("notes/b.txt") && await disk.size("notes/a.txt") == 5);
  check("a file that isn't there is a not_found", (await failure(() => disk.get("nope.txt")))?.code == "not_found" && !(await disk.exists("notes")));
  await disk.put("notes/deep/b.txt", new Uint8Array([1, 2, 3]));
  check("files lists a folder, allFiles every folder in it", (await disk.files("notes")).join() == "notes/a.txt" && (await disk.allFiles()).join() == "notes/a.txt,notes/deep/b.txt");
  await disk.copy("notes/a.txt", "copies/a.txt");
  await disk.move("copies/a.txt", "moved/a.txt");
  check("copy and move", await disk.exists("moved/a.txt") && await disk.missing("copies/a.txt") && await disk.exists("notes/a.txt"));
  check("delete says whether there was one", await disk.delete("moved/a.txt") && !(await disk.delete("moved/a.txt")) && !(await disk.delete("x", "notes/deep/b.txt")));
  await disk.deleteDirectory("notes");
  check("deleteDirectory removes a folder, and never the root", await disk.allFiles() .then(files => files.length == 0) && await unsafe(() => disk.deleteDirectory("")) && await unsafe(() => disk.deleteDirectory("/")));
}

// Nothing leaves the disk's folder.
{
  await symlink(outside, join(root, "link"));
  await symlink(join(outside, "secret.txt"), join(root, "file-link"));

  const attempts = [
    () => disk.get("../outside/secret.txt"),
    () => disk.get("a/../../outside/secret.txt"),
    () => disk.get("/etc/passwd"),
    () => disk.put("../escape.txt", "x"),
    () => disk.put("a\\..\\escape.txt", "x"),
    () => disk.put("a\u0000.txt", "x"),
    () => disk.get("link/secret.txt"),
    () => disk.get("file-link"),
    () => disk.put("link/new.txt", "x"),
    () => disk.put("file-link", "x"),
    () => disk.copy("notes.txt", "../x"),
    () => disk.files("link"),
    () => disk.put("", "x"),
    () => disk.exists("./a"),
  ];
  const results = await Promise.all(attempts.map(attempt => unsafe(attempt)));

  check("a path that leaves the disk is refused: .., a slash, a backslash, NUL, a link out", results.every(Boolean));
  check("what was outside is untouched", await readFile(join(outside, "secret.txt"), "utf8") == "secret" && (await readdir(outside)).join() == "secret.txt" && (await readdir(base)).includes("escape.txt") === false);
}

// Uploads: named for themselves, copied as they're read.
{
  const image = UploadedFile.fakeImage("../../me.php", 30, 30);
  const path = await disk.putFile("avatars", image);
  const named = await disk.putFileAs("avatars", image, "mine.png");

  check("putFile names the file itself: random, with the extension its bytes say", /^avatars\/[0-9a-f]{40}\.png$/.test(path) && named == "avatars/mine.png");
  check("the file is what was sent", (await disk.get(path)).equals(await image.bytes()));
  check("a name with a folder in it is refused", await unsafe(() => disk.putFileAs("avatars", image, "../x.png")) && await unsafe(() => disk.putFileAs("avatars", image, "a/b.png")) && await unsafe(() => disk.putFile("../out", image)));
}

// The app: the facade, the config, fakes, and a request's file stored through its own.
{
  const app = new Application({ basePath: base });

  app.instance(Config, new Config({ filesystems: { default: "local", disks: { local: { driver: "local", root: "storage/app" }, scratch: { driver: "memory" } } } }));
  app.instance(ErrorHandler, new ErrorHandler({ log: () => {} }));
  await app.register(StorageServiceProvider);

  await Storage.put("a/b.txt", "kept");

  check("Storage keeps on the default disk, relative to the app", await readFile(join(base, "storage/app/a/b.txt"), "utf8") == "kept" && await Storage.text("a/b.txt") == "kept");
  check("another disk by name", await Storage.disk("scratch").put("x.txt", "m") == "x.txt" && await Storage.disk("scratch").text("x.txt") == "m" && await Storage.exists("x.txt") === false);
  check("a disk that isn't configured says so", (await failure(async () => Storage.disk("nope")))?.message.includes("no disk named nope"));

  const download = await Storage.download("a/b.txt", "report.txt");

  check("download gives a response with its own name", download.status() == 200 && String(download.header("content-disposition") ?? "").includes('filename="report.txt"'));

  const server = await serve(app, {
    port: 0,
    host: "127.0.0.1",
    uploads: { tempPath: join(base, "tmp"), memoryBytes: 100 },
    handler: async request => {
      const file = request.file("photo");
      const path = await file.store("avatars");
      const named = await file.storeAs("avatars", "fixed.png", { disk: "scratch" });

      return { path, named, onDisk: file.path() !== null };
    },
  });
  const form = new FormData();

  form.set("photo", new Blob([await UploadedFile.fakeImage("p.png", 200, 200).bytes()]), "photo.png");

  const sent = await fetch(`http://127.0.0.1:${server.port}/`, { method: "POST", body: form }).then(response => response.json());

  check("file.store() keeps a request's file, even one spilled to disk", sent.onDisk && /^avatars\/[0-9a-f]{40}\.png$/.test(sent.path) && (await readFile(join(base, "storage/app", sent.path))).length > 100 && await Storage.disk("scratch").exists("avatars/fixed.png"));

  await server.close();

  const fake = Storage.fake();

  await Storage.put("z.txt", "z");
  await fake.assertExists("z.txt");
  await fake.assertMissing("y.txt");
  check("Storage.fake() puts memory in place of the disk", await readdir(join(base, "storage/app")).then(names => !names.includes("z.txt")) && (await failure(() => fake.assertExists("y.txt"))) instanceof Error);
}

// Settings are checked.
{
  const app = new Application({ basePath: base });

  check("a disk the configuration doesn't have is an error naming the ones it has", (await failure(async () => new StorageManager(app, { default: "x", disks: { y: { driver: "memory" } } }).disk()))?.message.includes("has y"));
  check("a local disk with no root is refused", (await failure(async () => new StorageManager(app, { default: "d", disks: { d: { driver: "local" } } }).disk()))?.code == "invalid");
  check("an unknown driver names the choices", (await failure(async () => new StorageManager(app, { default: "d", disks: { d: { driver: "ftp" } } }).disk()))?.message.includes("Storage.extend"));
  const extended = new StorageManager(app, { default: "d", disks: { d: { driver: "mine", flag: 7 } } });

  extended.extend("mine", settings => new LocalDriver(join(base, `mine-${settings.flag}`)));
  await extended.disk().put("a.txt", "x");
  check("extend adds a driver", await readFile(join(base, "mine-7/a.txt"), "utf8") == "x");
  check("StorageError carries a code", new StorageError("not_found", "x").code == "not_found");
}

await rm(base, { recursive: true, force: true });

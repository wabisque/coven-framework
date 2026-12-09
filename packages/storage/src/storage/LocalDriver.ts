import { randomBytes } from "node:crypto";
import { createWriteStream } from "node:fs";
import { copyFile, lstat, mkdir, readdir, readFile, realpath, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { FileContents, Filesystem } from "#storage";
import StorageError from "#storage/StorageError";

// A disk that's a folder on this machine (H67). Everything is kept inside the folder, whatever the path says — a symlink in it that leads out is refused, as `..` is — and a file is
// written to a temporary name and renamed, so it's never seen half written. Folders are made as they're needed, private to the user the app runs as (0700; files 0600).
export default class LocalDriver implements Filesystem {
  private readonly root: string;
  private real: string | null = null;

  constructor(root: string) {
    this.root = resolve(root);
  }

  async put(path: string, contents: FileContents): Promise<void> {
    const target = await this.place(path);
    const temporary = join(dirname(target), `.${randomBytes(8).toString("hex")}.tmp`);

    try {
      if(typeof contents == "string" || contents instanceof Uint8Array)
        await writeFile(temporary, contents, { mode: 0o600, flag: "wx" });
      else
        await pipeline(Readable.from(contents), createWriteStream(temporary, { mode: 0o600, flags: "wx" }));

      await rename(temporary, target);
    } catch(error) {
      await rm(temporary, { force: true });
      throw error;
    }
  }

  async get(path: string): Promise<Buffer> {
    return readFile(await this.existing(path));
  }

  async exists(path: string): Promise<boolean> {
    try {
      await this.existing(path);

      return true;
    } catch(error) {
      if(error instanceof StorageError && error.code == "not_found")
        return false;

      throw error;
    }
  }

  async delete(path: string): Promise<boolean> {
    try {
      await unlink(await this.existing(path));

      return true;
    } catch(error) {
      if(error instanceof StorageError && error.code == "not_found")
        return false;

      throw error;
    }
  }

  async copy(from: string, to: string): Promise<void> {
    const source = await this.existing(from);
    const target = await this.place(to);

    await copyFile(source, target);
  }

  async move(from: string, to: string): Promise<void> {
    const source = await this.existing(from);
    const target = await this.place(to);

    await rename(source, target);
  }

  async size(path: string): Promise<number> {
    return (await stat(await this.existing(path))).size;
  }

  async lastModified(path: string): Promise<Date> {
    return (await stat(await this.existing(path))).mtime;
  }

  async files(directory: string, recursive: boolean): Promise<string[]> {
    const base = await this.contained(join(await this.base(), directory));
    const found: string[] = [];

    try {
      for(const entry of await readdir(base, { withFileTypes: true, recursive })) {
        if(!entry.isFile() || entry.name.endsWith(".tmp") && entry.name.startsWith("."))
          continue;

        const relative = join(entry.parentPath, entry.name).slice((await this.base()).length + 1).split(sep).join("/");

        found.push(relative);
      }
    } catch(error) {
      if((error as NodeJS.ErrnoException).code != "ENOENT")
        throw error;
    }

    return found.sort();
  }

  async deleteDirectory(directory: string): Promise<void> {
    if(directory == "")
      throw new StorageError("unsafe_path", "A disk's root isn't deleted: name the folder in it.");

    const base = await this.base();
    const target = join(base, directory);

    try {
      await rm(await this.contained(target), { recursive: true });
    } catch(error) {
      if((error as NodeJS.ErrnoException).code != "ENOENT")
        throw error;
    }
  }

  // The disk's real folder, made if it isn't there.
  private async base(): Promise<string> {
    if(this.real === null) {
      await mkdir(this.root, { recursive: true, mode: 0o700 });
      this.real = await realpath(this.root);
    }

    return this.real;
  }

  // Whether a real path is inside the disk's folder: else a StorageError (a symlink led out).
  private async contained(path: string): Promise<string> {
    const base = await this.base();

    if(path != base && !path.startsWith(base + sep))
      throw new StorageError("unsafe_path", "That path leads outside the disk.");

    // What exists of it is looked at for symlinks: the closest part that exists must be inside too.
    let probe = path;

    for(;;) {
      try {
        const real = await realpath(probe);

        if(real != base && !real.startsWith(base + sep))
          throw new StorageError("unsafe_path", "That path leads outside the disk.");

        return path;
      } catch(error) {
        if(error instanceof StorageError)
          throw error;

        if((error as NodeJS.ErrnoException).code != "ENOENT" || probe == base)
          throw error;

        probe = dirname(probe);
      }
    }
  }

  // Where an existing file is, or a not_found.
  private async existing(path: string): Promise<string> {
    const target = await this.contained(join(await this.base(), path));

    try {
      if(!(await stat(target)).isFile())
        throw new StorageError("not_found", `There's no file at ${path}.`);
    } catch(error) {
      if((error as NodeJS.ErrnoException).code == "ENOENT")
        throw new StorageError("not_found", `There's no file at ${path}.`);

      throw error;
    }

    return target;
  }

  // Where a file will go: its folders made, and not over a symlink.
  private async place(path: string): Promise<string> {
    if(path == "")
      throw new StorageError("unsafe_path", "A file needs a name.");

    const target = join(await this.base(), path);

    await this.contained(dirname(target));
    await mkdir(dirname(target), { recursive: true, mode: 0o700 });
    await this.contained(dirname(target));

    const existing = await lstat(target).catch(() => null);

    if(existing?.isSymbolicLink())
      throw new StorageError("unsafe_path", "That path is a link, which isn't written through.");

    if(existing?.isDirectory())
      throw new StorageError("unsafe_path", `${path} is a folder.`);

    return target;
  }
}

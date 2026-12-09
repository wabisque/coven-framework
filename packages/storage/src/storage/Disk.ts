import type { UploadedFile } from "@coven-js/http";
import { Response } from "@coven-js/http";
import type { FileContents, Filesystem } from "#storage";
import StorageError from "#storage/StorageError";
import { joinPath, safeName, safePath } from "#internal/storage";

// One disk (H67), as Laravel's: a driver's files by path, with what's built on them — an upload kept under a name made for it, a file given to the browser. A path is relative to the
// disk and is checked before the driver sees it, so `..`, a leading slash and the like are refused here (a StorageError), whoever's they were. A path built from anything a user sent
// is still a decision to make: `putFile()` names the file itself, so it needn't be.
export default class Disk {
  readonly driver: Filesystem;

  constructor(driver: Filesystem) {
    this.driver = driver;
  }

  // Keeps text, bytes or a stream at a path, replacing what's there: the path, tidied.
  async put(path: string, contents: FileContents): Promise<string> {
    const safe = safePath(path);

    await this.driver.put(this.file(safe), contents);

    return safe;
  }

  // Keeps an uploaded file in a folder under a name made for it — random, with the extension its bytes say (`avatars/3f9a….png`) — and says where: what's kept in the database. The
  // file is copied as it's read, never held whole.
  async putFile(directory: string, file: UploadedFile): Promise<string> {
    return this.put(joinPath(directory, file.hashName()), file.stream());
  }

  // Keeps an uploaded file under a name of your own (a single piece, no folder in it).
  async putFileAs(directory: string, file: UploadedFile, name: string): Promise<string> {
    return this.put(joinPath(directory, safeName(name)), file.stream());
  }

  // A file's bytes; a StorageError (`not_found`) if there's none.
  async get(path: string): Promise<Buffer> {
    return this.driver.get(this.file(safePath(path)));
  }

  // A file's text, as UTF-8.
  async text(path: string): Promise<string> {
    return (await this.get(path)).toString("utf8");
  }

  async exists(path: string): Promise<boolean> {
    return this.driver.exists(this.file(safePath(path)));
  }

  async missing(path: string): Promise<boolean> {
    return !(await this.exists(path));
  }

  // Removes files (a path, or several): whether every one was there.
  async delete(...paths: (string | readonly string[])[]): Promise<boolean> {
    let all = true;

    for(const path of paths.flat())
      all = await this.driver.delete(this.file(safePath(path))) && all;

    return all;
  }

  async copy(from: string, to: string): Promise<void> {
    await this.driver.copy(this.file(safePath(from)), this.file(safePath(to)));
  }

  async move(from: string, to: string): Promise<void> {
    await this.driver.move(this.file(safePath(from)), this.file(safePath(to)));
  }

  // A file's size in bytes.
  async size(path: string): Promise<number> {
    return this.driver.size(this.file(safePath(path)));
  }

  async lastModified(path: string): Promise<Date> {
    return this.driver.lastModified(this.file(safePath(path)));
  }

  // The files in a folder (the root, unless given one), as paths from the disk's root, sorted.
  async files(directory = ""): Promise<string[]> {
    return this.driver.files(safePath(directory, "folder"), false);
  }

  // The files in a folder and every folder in it.
  async allFiles(directory = ""): Promise<string[]> {
    return this.driver.files(safePath(directory, "folder"), true);
  }

  // Removes a folder and what's in it. The disk's root isn't a folder this removes.
  async deleteDirectory(directory: string): Promise<void> {
    const safe = safePath(directory, "folder");

    if(safe == "")
      throw new StorageError("unsafe_path", "A disk's root isn't deleted: name the folder in it.");

    await this.driver.deleteDirectory(safe);
  }

  // A file as a response, to give a user what they're allowed — after your own checks (`Gate.authorise`) — since the disk's files aren't served otherwise: `return Storage.download(report.path, "report.pdf")`.
  // Its name is the file's own unless given; `inline: true` shows it in the browser where it can.
  async download(path: string, name?: string, options: { type?: string; inline?: boolean } = {}): Promise<Response> {
    const safe = safePath(path);

    return Response.download(await this.get(safe), name ?? safe.slice(safe.lastIndexOf("/") + 1), options);
  }

  // For a test of a fake disk (`Storage.fake()`): fails unless there's a file at the path.
  async assertExists(path: string): Promise<void> {
    if(!(await this.exists(path)))
      throw new Error(`There's no file at ${path}; the disk has ${JSON.stringify(await this.allFiles())}.`);
  }

  // Fails if there's a file at the path.
  async assertMissing(path: string): Promise<void> {
    if(await this.exists(path))
      throw new Error(`There's a file at ${path}, and there should be none.`);
  }

  // A path that names a file, not the root.
  private file(path: string): string {
    if(path == "")
      throw new StorageError("unsafe_path", "A file needs a path.");

    return path;
  }
}

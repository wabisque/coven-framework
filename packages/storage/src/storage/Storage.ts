import type { UploadedFile } from "@coven-js/http";
import type { Response } from "@coven-js/http";
import type { FileContents, DiskDriverFactory } from "#storage";
import type Disk from "#storage/Disk";
import StorageManager from "#storage/StorageManager";
import { storageApplication } from "#internal/storage";

// The Storage facade (H67), as Laravel's: the default disk of the app that last registered StorageServiceProvider —
// `await Storage.putFile("avatars", file)` — and `Storage.disk("backups")` for another. Files are kept on the server and are not served: give one to a user through a route of
// your own that has checked they may have it (`Storage.download(path)`).
export default class Storage {
  static disk(name?: string): Disk {
    return storageApplication().make(StorageManager).disk(name);
  }

  // Puts memory in place of a disk, for a test, and gives it to look at: `const disk = Storage.fake(); … await disk.assertExists("avatars/…")`.
  static fake(name?: string): Disk {
    return storageApplication().make(StorageManager).fake(name);
  }

  // Adds a driver a disk's configuration can name (`{ driver: "s3", … }`).
  static extend(driver: string, factory: DiskDriverFactory): void {
    storageApplication().make(StorageManager).extend(driver, factory);
  }

  static put(path: string, contents: FileContents): Promise<string> {
    return Storage.disk().put(path, contents);
  }

  static putFile(directory: string, file: UploadedFile): Promise<string> {
    return Storage.disk().putFile(directory, file);
  }

  static putFileAs(directory: string, file: UploadedFile, name: string): Promise<string> {
    return Storage.disk().putFileAs(directory, file, name);
  }

  static get(path: string): Promise<Buffer> {
    return Storage.disk().get(path);
  }

  static text(path: string): Promise<string> {
    return Storage.disk().text(path);
  }

  static exists(path: string): Promise<boolean> {
    return Storage.disk().exists(path);
  }

  static missing(path: string): Promise<boolean> {
    return Storage.disk().missing(path);
  }

  static delete(...paths: (string | readonly string[])[]): Promise<boolean> {
    return Storage.disk().delete(...paths);
  }

  static copy(from: string, to: string): Promise<void> {
    return Storage.disk().copy(from, to);
  }

  static move(from: string, to: string): Promise<void> {
    return Storage.disk().move(from, to);
  }

  static size(path: string): Promise<number> {
    return Storage.disk().size(path);
  }

  static lastModified(path: string): Promise<Date> {
    return Storage.disk().lastModified(path);
  }

  static files(directory?: string): Promise<string[]> {
    return Storage.disk().files(directory);
  }

  static allFiles(directory?: string): Promise<string[]> {
    return Storage.disk().allFiles(directory);
  }

  static deleteDirectory(directory: string): Promise<void> {
    return Storage.disk().deleteDirectory(directory);
  }

  static download(path: string, name?: string, options?: { type?: string; inline?: boolean }): Promise<Response> {
    return Storage.disk().download(path, name, options);
  }
}

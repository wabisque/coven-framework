import { Config } from "@coven-js/config";
import { ServiceProvider } from "@coven-js/foundation";
import { FILE_DISKS } from "@coven-js/http/internal/http";
import StorageManager from "#storage/StorageManager";
import { setStorageApplication, storageConfigOf } from "#internal/storage";

// An app's files (H67): the StorageManager, made once from `config("filesystems")` (a private `local` disk at `storage/app` unless it says otherwise); the Storage facade pointed at the
// app; and what lets `file.store("avatars")` on an uploaded file keep it on a disk.
export default class StorageServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(StorageManager, () => new StorageManager(app, storageConfigOf(app.make(Config).get("filesystems"))));
    app.singleton(FILE_DISKS, container => (name?: string) => container.make(StorageManager).disk(name));
    setStorageApplication(app);
  }
}

import type { Application } from "@coven-js/foundation";
import type { DiskConfig, DiskDriverFactory, StorageConfig } from "#storage";
import Disk from "#storage/Disk";
import LocalDriver from "#storage/LocalDriver";
import MemoryDriver from "#storage/MemoryDriver";
import S3Driver from "#storage/S3Driver";
import StorageError from "#storage/StorageError";
import { rootIn } from "#internal/storage";

// An app's disks (H67), as Laravel's FilesystemManager: each made when it's first asked for, from its configuration, and kept. `disk()` is the default one. Drivers are "local", "memory"
// and "s3"; `extend()` adds another without the app's code changing where it keeps files.
export default class StorageManager {
  readonly config: StorageConfig;
  private readonly app: Application;
  private readonly disks = new Map<string, Disk>();
  private readonly drivers = new Map<string, DiskDriverFactory>();

  constructor(app: Application, config: StorageConfig) {
    this.app = app;
    this.config = config;
  }

  disk(name: string = this.config.default): Disk {
    const made = this.disks.get(name);

    if(made)
      return made;

    const settings = this.config.disks[name];

    if(!settings)
      throw new StorageError("invalid", `There's no disk named ${name}: the configuration has ${Object.keys(this.config.disks).join(", ")}.`);

    const disk = new Disk(this.driverFor(name, settings));

    this.disks.set(name, disk);

    return disk;
  }

  // Adds a driver a disk's configuration can name.
  extend(driver: string, factory: DiskDriverFactory): void {
    this.drivers.set(driver, factory);
  }

  // Puts a disk of memory in place of the named one (the default), and gives it: for a test, which then looks at what was kept.
  fake(name: string = this.config.default): Disk {
    const disk = new Disk(new MemoryDriver());

    this.disks.set(name, disk);

    return disk;
  }

  private driverFor(name: string, settings: DiskConfig) {
    const custom = this.drivers.get(settings.driver);

    if(custom)
      return custom(settings, name);

    if(settings.driver == "memory")
      return new MemoryDriver();

    if(settings.driver == "s3")
      return new S3Driver(settings, name);

    if(settings.driver != "local")
      throw new StorageError("invalid", `The filesystems configuration's disks.${name}.driver is ${JSON.stringify(settings.driver)}: "local", "memory" or "s3", or one added with Storage.extend().`);

    if(typeof settings.root != "string" || settings.root === "")
      throw new StorageError("invalid", `The filesystems configuration's disks.${name}.root must be the folder the disk's files are kept in (\`storage/app\`).`);

    return new LocalDriver(rootIn(this.app.basePath, settings.root));
  }
}

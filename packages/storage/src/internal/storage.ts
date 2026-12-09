import { isAbsolute, resolve } from "node:path";
import type { Application } from "@coven-js/foundation";
import type { DiskConfig, StorageConfig } from "#storage";
import StorageError from "#storage/StorageError";

let facadeApp: Application | null = null;

// The app the Storage facade uses: the one that last registered StorageServiceProvider.
export function setStorageApplication(app: Application) {
  facadeApp = app;
}

export function storageApplication(): Application {
  if(!facadeApp)
    throw new Error("Storage has no app to keep files for: register StorageServiceProvider with the app first.");

  return facadeApp;
}

// A path on a disk, checked and tidied: relative to the disk's root, `/`-separated, with no `.` or `..` in it, no leading slash, no backslash, no NUL — anything that could name a place
// outside the disk, or means something else to one OS than another, is refused, whatever it was meant to be. "" is the root, where a folder may be. Empty segments (`a//b`, a trailing slash) go.
export function safePath(path: string, what = "path"): string {
  if(typeof path != "string")
    throw new StorageError("unsafe_path", `A ${what} must be a string.`);

  if(path.length > 1024 || /[\u0000-\u001F\u007F\\]/.test(path))
    throw new StorageError("unsafe_path", `That ${what} has characters a storage path can't: no control characters or backslashes, and at most 1024 characters.`);

  if(path.startsWith("/"))
    throw new StorageError("unsafe_path", `A storage ${what} is relative to its disk, so it can't start with a slash: ${JSON.stringify(path)}.`);

  const segments = path.split("/").filter(segment => segment !== "");

  if(segments.some(segment => segment == "." || segment == ".."))
    throw new StorageError("unsafe_path", `A storage ${what} can't have "." or ".." in it: ${JSON.stringify(path)}.`);

  return segments.join("/");
}

// A file's name on its own, as `putFileAs` takes one: a path of a single piece.
export function safeName(name: string): string {
  const safe = safePath(name, "name");

  if(safe == "" || safe.includes("/"))
    throw new StorageError("unsafe_path", `A file's name can't have a folder in it: ${JSON.stringify(name)}.`);

  return safe;
}

export function joinPath(directory: string, name: string): string {
  const folder = safePath(directory, "folder");

  return folder == "" ? name : `${folder}/${name}`;
}

// The filesystems configuration, checked; with none, Laravel's: a private "local" disk at `storage/app`.
export function storageConfigOf(value: unknown): StorageConfig {
  const config = value === undefined || value === null ? {} : value;

  if(typeof config != "object" || Array.isArray(config))
    throw new StorageError("invalid", "The filesystems configuration must be an object: config/filesystems.ts's default export.");

  const { default: name = "local", disks = { local: { driver: "local", root: "storage/app" } } } = config as Record<string, unknown>;

  if(typeof disks != "object" || disks === null || Array.isArray(disks))
    throw new StorageError("invalid", "The filesystems configuration's disks must be an object of each disk's settings.");

  const checked: Record<string, DiskConfig> = {};

  for(const [key, settings] of Object.entries(disks)) {
    if(typeof settings != "object" || settings === null || Array.isArray(settings) || typeof (settings as DiskConfig).driver != "string")
      throw new StorageError("invalid", `The filesystems configuration's disks.${key} must be an object with a driver: { driver: "local", root: "storage/app" }.`);

    checked[key] = settings as DiskConfig;
  }

  if(typeof name != "string" || !(name in checked))
    throw new StorageError("invalid", `The filesystems configuration's default must name one of its disks (${Object.keys(checked).join(", ")}).`);

  return { default: name, disks: checked };
}

// A disk's root: a path from the app's folder unless it's absolute.
export function rootIn(basePath: string, root: string): string {
  return isAbsolute(root) ? root : resolve(basePath, root);
}

import type { Readable } from "node:stream";

export { default as Disk } from "#storage/Disk";
export { default as LocalDriver } from "#storage/LocalDriver";
export { default as MemoryDriver } from "#storage/MemoryDriver";
export { default as S3Driver } from "#storage/S3Driver";
export { default as Storage } from "#storage/Storage";
export { default as StorageError } from "#storage/StorageError";
export { default as StorageManager } from "#storage/StorageManager";
export { default as StorageServiceProvider } from "#storage/StorageServiceProvider";

// What a driver keeps: text, bytes, or a stream (an upload's, copied to the disk as it's read, never held whole).
export type FileContents = string | Uint8Array | Readable;

// A driver: where one disk's files really are (on this machine's disk, in memory, in a bucket). Every path it's given is relative to its root and already checked (no `..`, no leading
// slash), so a driver only keeps and finds. An S3 driver is another of these, added with `Storage.extend("s3", settings => new S3Driver(settings))`.
export interface Filesystem {
  // Keeps the contents at the path, replacing what's there; a file is never seen half written.
  put(path: string, contents: FileContents): Promise<void>;
  // The bytes at the path; a StorageError (`not_found`) if there are none.
  get(path: string): Promise<Buffer>;
  exists(path: string): Promise<boolean>;
  // Removes a file: whether there was one.
  delete(path: string): Promise<boolean>;
  copy(from: string, to: string): Promise<void>;
  move(from: string, to: string): Promise<void>;
  size(path: string): Promise<number>;
  lastModified(path: string): Promise<Date>;
  // The files in a folder ("" for the root), or in it and the folders in it, by path, sorted.
  files(directory: string, recursive: boolean): Promise<string[]>;
  // Removes a folder and what's in it.
  deleteDirectory(directory: string): Promise<void>;
}

// One disk, as `config/filesystems.ts` names it: its `driver` and that driver's settings — "local" (a `root` folder on this machine, relative to the app), "s3" (a bucket: `S3Settings`) or "memory" (for tests).
export interface DiskConfig {
  driver: string;
  [setting: string]: unknown;
}

// An "s3" disk's settings (H74), `config/filesystems.ts`: AWS S3, or anything that speaks it (MinIO, Cloudflare R2, DigitalOcean Spaces, Backblaze B2) with an `endpoint`.
export interface S3Settings extends DiskConfig {
  driver: "s3";
  bucket: string;
  // "us-east-1"; "auto" for Cloudflare R2.
  region: string;
  // The access key id and its secret: from the environment, never in the file.
  key: string;
  secret: string;
  // A temporary credential's session token.
  token?: string;
  // The service's address, if it isn't AWS's (`https://minio.example.com`); the bucket is then in the path.
  endpoint?: string;
  // The bucket in the path (`/bucket/key`) and not in the host name (`bucket.s3.…`): so with an `endpoint` or a bucket named with dots, unless said.
  usePathStyleEndpoint?: boolean;
  // A folder in the bucket this disk's files are kept under.
  root?: string;
  // The size of the parts a large file is sent in: 8 MiB, and no less than 5 MiB (S3's own least).
  partSize?: number;
  // Milliseconds a request may take (60000); how many times one that failed on the network or with a 5xx is tried again (2), and the milliseconds before the first (200), doubling.
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

// The filesystems configuration, Laravel's config/filesystems.php's: the disk used unless another is named, and each disk.
export interface StorageConfig {
  default: string;
  disks: Readonly<Record<string, DiskConfig>>;
}

// Makes a driver from a disk's settings, for `Storage.extend()`.
export type DiskDriverFactory = (settings: DiskConfig, name: string) => Filesystem;

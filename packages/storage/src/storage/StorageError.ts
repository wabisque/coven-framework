// A failure of the storage package (H67): a file that isn't there (`not_found`), a path that would leave the disk's folder or isn't a path at all (`unsafe_path`), or a setting that
// can't be used (`invalid`).
export default class StorageError extends Error {
  readonly code: "not_found" | "unsafe_path" | "invalid";

  constructor(code: StorageError["code"], message: string) {
    super(message);
    this.name = "StorageError";
    this.code = code;
  }
}

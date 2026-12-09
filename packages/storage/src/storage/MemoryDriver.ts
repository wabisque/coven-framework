import type { FileContents, Filesystem } from "#storage";
import StorageError from "#storage/StorageError";

// A disk in memory (H67): for tests (`Storage.fake()`), and for what needn't outlive the process.
export default class MemoryDriver implements Filesystem {
  private readonly entries = new Map<string, { data: Buffer; modified: Date }>();

  async put(path: string, contents: FileContents): Promise<void> {
    let data: Buffer;

    if(typeof contents == "string") {
      data = Buffer.from(contents, "utf8");
    } else if(contents instanceof Uint8Array) {
      data = Buffer.from(contents);
    } else {
      const chunks: Buffer[] = [];

      for await (const chunk of contents)
        chunks.push(Buffer.from(chunk as Uint8Array | string));

      data = Buffer.concat(chunks);
    }

    this.entries.set(path, { data, modified: new Date() });
  }

  async get(path: string): Promise<Buffer> {
    return Buffer.from(this.find(path).data);
  }

  async exists(path: string): Promise<boolean> {
    return this.entries.has(path);
  }

  async delete(path: string): Promise<boolean> {
    return this.entries.delete(path);
  }

  async copy(from: string, to: string): Promise<void> {
    this.entries.set(to, { data: Buffer.from(this.find(from).data), modified: new Date() });
  }

  async move(from: string, to: string): Promise<void> {
    await this.copy(from, to);

    if(from != to)
      this.entries.delete(from);
  }

  async size(path: string): Promise<number> {
    return this.find(path).data.length;
  }

  async lastModified(path: string): Promise<Date> {
    return this.find(path).modified;
  }

  async files(directory: string, recursive: boolean): Promise<string[]> {
    const prefix = directory == "" ? "" : `${directory}/`;

    return [...this.entries.keys()].filter(path => path.startsWith(prefix) && (recursive || !path.slice(prefix.length).includes("/"))).sort();
  }

  async deleteDirectory(directory: string): Promise<void> {
    const prefix = `${directory}/`;

    for(const path of this.entries.keys())
      if(path.startsWith(prefix))
        this.entries.delete(path);
  }

  private find(path: string) {
    const found = this.entries.get(path);

    if(!found)
      throw new StorageError("not_found", `There's no file at ${path}.`);

    return found;
  }
}

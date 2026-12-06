import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import Command from "#console/Command";
import CommandError from "#console/CommandError";

// `key:generate` (H22), as Laravel's: a new app key — `base64:` and 32 random bytes — written to `.env`'s
// APP_KEY, what signed links are signed with. An app with a key keeps it unless --force says otherwise, as a new
// one voids every link signed with the old; --show only shows one.
export default class KeyGenerateCommand extends Command.signature(`key:generate
  {--show : Show a key, without writing it}
  {--force : Replace the key .env has}`) {
  override readonly description = "Set the app's key";

  async handle() {
    const key = `base64:${randomBytes(32).toString("base64")}`;

    if(this.option("show")) {
      this.line(key);

      return 0;
    }

    const path = join(this.app.basePath, ".env");
    const env = await readFile(path, "utf8").catch(() => null);

    if(env === null)
      throw new CommandError("There's no .env to write the key to: copy .env.example to .env first.");

    const current = /^APP_KEY=(.*)$/m.exec(env)?.[1]?.trim() ?? "";

    if(current && !this.option("force"))
      throw new CommandError("The app has a key already. A new one voids every link signed with it: "
        + "add --force to replace it.");

    await writeFile(path, /^APP_KEY=.*$/m.test(env)
      ? env.replace(/^APP_KEY=.*$/m, `APP_KEY=${key}`)
      : `${env}${env.endsWith("\n") || !env ? "" : "\n"}APP_KEY=${key}\n`);
    this.info("Set the app's key in .env.");

    return 0;
  }
}

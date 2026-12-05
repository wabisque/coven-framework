import Command from "#console/Command";
import CommandError from "#console/CommandError";
import { commandStub, generated, writeNewFile } from "#internal/generators";

// `make:command` (H50), as Laravel's: a new console command in `app/Console/Commands/`, which the kernel finds there; --command says what it's run as (`students:import`).
export default class MakeCommandCommand extends Command.signature(`make:command
  {name : The command's class, as ImportStudents}
  {--command= : What it's run as, as students:import (the class's name in kebab case unless said)}`) {
  override readonly description = "Make a new console command";

  async handle() {
    const { relative, className } = generated("command", "app/Console/Commands", this.argument("name"));
    const given = this.option("command");
    const signature = typeof given == "string" && given ? given : className.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

    if(!/^[a-z][a-z0-9:_-]*$/.test(signature))
      throw new CommandError(`A command is run as lower case words, as students:import; "${signature}" isn't one.`);

    await writeNewFile(this.app.basePath, relative, commandStub(className, signature));
    this.info(`Made ${relative}, run as ${signature}.`);

    return 0;
  }
}

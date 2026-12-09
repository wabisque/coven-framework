import Command from "#console/Command";
import { generated, jobStub, writeNewFile } from "#internal/generators";

// `make:job` (H68), as Laravel's: a new queued job in `app/Jobs/`, which a worker finds there.
export default class MakeJobCommand extends Command.signature(`make:job
  {name : The job's class, as SendReminder}`) {
  override readonly description = "Make a new queued job";

  async handle() {
    const { relative, className } = generated("job", "app/Jobs", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, jobStub(className));
    this.info(`Made ${relative}.`);

    return 0;
  }
}

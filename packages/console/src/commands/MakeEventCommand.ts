import Command from "#console/Command";
import { eventStub, generated, writeNewFile } from "#internal/generators";

// `make:event` (H68), as Laravel's: a new event in `app/Events/`, a plain class carrying what happened.
export default class MakeEventCommand extends Command.signature(`make:event
  {name : The event's class, as InvitationAccepted}`) {
  override readonly description = "Make a new event";

  async handle() {
    const { relative, className } = generated("event", "app/Events", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, eventStub(className));
    this.info(`Made ${relative}.`);

    return 0;
  }
}

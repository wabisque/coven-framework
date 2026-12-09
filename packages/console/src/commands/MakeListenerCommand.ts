import Command from "#console/Command";
import CommandError from "#console/CommandError";
import { generated, imported, listenerStub, writeNewFile } from "#internal/generators";

// `make:listener` (H68), as Laravel's: a new listener for an event. A plain one is in `app/Handlers/`; a queued one (`--queued`) is a job, so it is in `app/Listeners/`, a folder of the
// starter's `queue.paths`, where the worker finds it — and a plain class there would be refused, as it isn't a job.
export default class MakeListenerCommand extends Command.signature(`make:listener
  {name : The listener's class, as NotifyInviter}
  {--e|event= : The event it listens for, as InvitationAccepted}
  {--queued : A job, handled by a worker}`) {
  override readonly description = "Make a new event listener";

  async handle() {
    const queued = Boolean(this.option("queued"));
    const given = this.option("event");
    const { relative, className } = generated("listener", queued ? "app/Listeners" : "app/Handlers", this.argument("name"));
    const event = typeof given == "string" && given ? imported("event", "app/Events", given) : null;

    if(given === "")
      throw new CommandError("--event names an event's class, as InvitationAccepted.");

    await writeNewFile(this.app.basePath, relative, listenerStub(className, event, queued));
    this.info(`Made ${relative}.`);
    this.comment(`Name it in the listen() of a provider that extends EventServiceProvider (add that provider to bootstrap/app.ts): [${event?.className ?? "TheEvent"}, [${className}]].`);

    if(queued)
      this.comment("A worker finds it in a folder of queue.paths (config/queue.ts): app/Listeners is in the starter's.");

    return 0;
  }
}

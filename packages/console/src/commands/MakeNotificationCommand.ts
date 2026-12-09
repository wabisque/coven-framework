import Command from "#console/Command";
import { generated, notificationStub, writeNewFile } from "#internal/generators";

// `make:notification` (H68), as Laravel's: a new notification in `app/Notifications/`.
export default class MakeNotificationCommand extends Command.signature(`make:notification
  {name : The notification's class, as InvitationAccepted}`) {
  override readonly description = "Make a new notification";

  async handle() {
    const { relative, className } = generated("notification", "app/Notifications", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, notificationStub(className));
    this.info(`Made ${relative}.`);

    return 0;
  }
}

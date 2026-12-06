import { Config } from "@coven-js/config";
import { registerCommands } from "@coven-js/console";
import { ServiceProvider } from "@coven-js/foundation";
import MakeNotificationsTableCommand from "#commands/MakeNotificationsTableCommand";
import NotificationManager from "#notifications/NotificationManager";
import { notificationsConfigOf, setNotificationsApplication } from "#internal/notifications";

// An app's notifications (H32): the NotificationManager, one for the app, its table from `config("notifications")` (`notifications`
// unless it says); the Notifications facade pointed at the app; and `make:notifications-table`.
export default class NotificationServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(NotificationManager, () => new NotificationManager(app, notificationsConfigOf(app.make(Config).get("notifications"))));
    setNotificationsApplication(app);
    registerCommands(app, [MakeNotificationsTableCommand]);
  }
}

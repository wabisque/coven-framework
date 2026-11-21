import { Config } from "@hex-js/config";
import { ServiceProvider } from "@hex-js/foundation";
import Connection from "#database/Connection";
import DatabaseManager from "#database/DatabaseManager";
import { databaseConfigOf, setDatabaseApplication } from "#internal/database";

// The database for an app (H9): its DatabaseManager, made once from `config("database")` when it's first
// asked for, and its default connection bound to Connection; the DB facade pointed at it; and its connections
// closed when the app stops, so the process can end.
export default class DatabaseServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;
    let made: DatabaseManager | null = null;

    app.singleton(DatabaseManager, () => {
      made = new DatabaseManager(databaseConfigOf(app.make(Config).get("database")));

      return made;
    });
    app.bind(Connection, () => app.make(DatabaseManager).connection());
    app.terminating(async () => {
      await made?.disconnect();
    });
    setDatabaseApplication(app);
  }
}

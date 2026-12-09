import { Config } from "@coven-js/config";
import { registerCommands } from "@coven-js/console";
import { ServiceProvider } from "@coven-js/foundation";
import MakeMigrationCommand from "#commands/MakeMigrationCommand";
import MakeFactoryCommand from "#commands/MakeFactoryCommand";
import MakeModelCommand from "#commands/MakeModelCommand";
import MakeSeederCommand from "#commands/MakeSeederCommand";
import MigrateCommand from "#commands/MigrateCommand";
import MigrateFreshCommand from "#commands/MigrateFreshCommand";
import MigrateRefreshCommand from "#commands/MigrateRefreshCommand";
import MigrateResetCommand from "#commands/MigrateResetCommand";
import MigrateRollbackCommand from "#commands/MigrateRollbackCommand";
import MigrateStatusCommand from "#commands/MigrateStatusCommand";
import SeedCommand from "#commands/SeedCommand";
import TypesCommand from "#commands/TypesCommand";
import Connection from "#database/Connection";
import DatabaseManager from "#database/DatabaseManager";
import { databaseConfigOf, setDatabaseApplication } from "#internal/database";

// The database for an app (H9): its DatabaseManager, made once from `config("database")` when it's first
// asked for, and its default connection bound to Connection; the DB facade pointed at it; and its connections
// closed when the app stops, so the process can end; and the database's commands registered with the console
// (`migrate` and the rest, H12).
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
    registerCommands(app, [
      MigrateCommand,
      MigrateRollbackCommand,
      MigrateResetCommand,
      MigrateRefreshCommand,
      MigrateFreshCommand,
      MigrateStatusCommand,
      MakeMigrationCommand,
      MakeFactoryCommand,
      MakeModelCommand,
      MakeSeederCommand,
      SeedCommand,
      TypesCommand,
    ]);
  }
}

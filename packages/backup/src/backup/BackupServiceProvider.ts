import { registerCommands } from "@coven-js/console";
import { ServiceProvider } from "@coven-js/foundation";
import BackupCleanCommand from "#commands/BackupCleanCommand";
import BackupListCommand from "#commands/BackupListCommand";
import BackupRestoreCommand from "#commands/BackupRestoreCommand";
import BackupRunCommand from "#commands/BackupRunCommand";
import Backups from "#backup/Backups";

// An app's backups (H42): `Backups`, from `config("backup")`, and `backup:run`, `backup:list`, `backup:clean` and `backup:restore`.
export default class BackupServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(Backups, () => new Backups(app));
    registerCommands(app, [BackupRunCommand, BackupListCommand, BackupCleanCommand, BackupRestoreCommand]);
  }
}

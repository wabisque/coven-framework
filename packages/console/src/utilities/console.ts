import type { Application } from "@coven-js/foundation";
import type { CommandClass } from "#console";
import { addRegisteredCommands } from "#internal/console";

// Registers commands with the app's console kernel, as a Laravel provider's $this->commands() does: a
// package's provider calls it in register() (DatabaseServiceProvider, for `migrate` and the rest).
export function registerCommands(app: Application, commands: readonly CommandClass[]) {
  addRegisteredCommands(app, commands);
}

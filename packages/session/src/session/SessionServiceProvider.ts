import { Config } from "@coven-js/config";
import { registerCommands } from "@coven-js/console";
import { DatabaseManager } from "@coven-js/database";
import { ServiceProvider } from "@coven-js/foundation";
import MakeSessionTableCommand from "#commands/MakeSessionTableCommand";
import ArraySessionHandler from "#session/ArraySessionHandler";
import DatabaseSessionHandler from "#session/DatabaseSessionHandler";
import SessionManager from "#session/SessionManager";
import StartSession from "#session/StartSession";
import ValidateCsrfToken from "#session/ValidateCsrfToken";
import { sessionConfigOf } from "#internal/session";

// An app's sessions (H16): the SessionManager, made once from `config("session")` (a database session lasting
// 120 minutes unless it says otherwise), the StartSession and ValidateCsrfToken middleware made with it — an
// app binds its own ValidateCsrfToken to leave paths out — and `make:session-table`.
export default class SessionServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(SessionManager, () => {
      const config = sessionConfigOf(app.make(Config).get("session"));
      const handler = config.driver == "array"
        ? new ArraySessionHandler(config.lifetime)
        : new DatabaseSessionHandler(
          app.make(DatabaseManager).connection(config.connection ?? undefined),
          config.table,
          config.lifetime,
        );

      return new SessionManager(config, handler);
    });
    app.bind(StartSession, (container) => new StartSession(container.make(SessionManager)));
    app.bind(ValidateCsrfToken, (container) => new ValidateCsrfToken(container.make(SessionManager)));
    registerCommands(app, [MakeSessionTableCommand]);
  }
}

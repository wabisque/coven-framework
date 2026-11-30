import { Config } from "@coven-js/config";
import { ServiceProvider } from "@coven-js/foundation";
import LogManager from "#log/LogManager";
import { logConfigOf, setLogApplication } from "#internal/log";

// An app's logging (H27): the LogManager, made once from `config("logging")` (the console unless it says otherwise), its
// lines headed by `config("app.env")`, a file's path from the app's base path; the Log facade pointed at the app.
export default class LogServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(LogManager, () => {
      const config = app.make(Config);
      const environment = config.get("app.env");

      return new LogManager(logConfigOf(config.get("logging")), { environment: typeof environment == "string" && environment ? environment : "production", basePath: app.basePath });
    });
    setLogApplication(app);
  }
}

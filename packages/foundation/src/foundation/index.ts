import type Application from "#foundation/Application";
import type ServiceProvider from "#foundation/ServiceProvider";

export { default as Application } from "#foundation/Application";
export { default as ServiceProvider } from "#foundation/ServiceProvider";

// A service provider's class, as an app lists it: made with the app.
export type ServiceProviderClass<TProvider extends ServiceProvider = ServiceProvider> = new (app: Application) => TProvider;

export interface ApplicationOptions {
  // The app's folder, which its paths are worked out from (`config/`, `.env`); the working directory unless
  // said.
  basePath?: string;
  // The providers the app is made with, registered in order.
  providers?: readonly ServiceProviderClass[];
  // Where its config files are (H6); `config/` in the base path unless said (`build/config` for a built app).
  configPath?: string;
  // Its configuration as it is, instead of loading `.env` and config files at boot: for a test or a script.
  config?: Readonly<Record<string, unknown>>;
}

// What runs when the app stops: closing its database's connections, flushing its logs.
export type Terminator = () => void | Promise<void>;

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
}

// What runs when the app stops: closing its database's connections, flushing its logs.
export type Terminator = () => void | Promise<void>;

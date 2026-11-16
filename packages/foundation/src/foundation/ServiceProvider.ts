import type Application from "#foundation/Application";

// A service provider (H1), as Laravel's: what puts one part of an app into its container. register() binds,
// and only binds, since other providers' bindings may not be there yet; boot() runs once every provider is
// registered, before the app serves, and may wait for something (a connection, a cache warmed). Either can be
// left out.
export default abstract class ServiceProvider {
  protected readonly app: Application;

  constructor(app: Application) {
    this.app = app;
  }

  register(): void {}

  boot(): void | Promise<void> {}
}

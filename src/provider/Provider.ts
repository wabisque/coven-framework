import { type Application } from '#core';

export default abstract class Provider {
  protected readonly app: Application;

  constructor(app: Application) {
    this.app = app;
  }

  abstract boot(): Promise<void>;

  abstract register(): void;
}

import type { Application } from '#core';

let instance: Application;

export function getApp(): Application {
  if (!instance)
    throw new Error('Application has not been initialized.');

  return instance;
}

export function setApp(app: Application): void {
  if (instance)
    throw new Error('Application has already been set. setApp() can only be called once.');

  instance = app;
}

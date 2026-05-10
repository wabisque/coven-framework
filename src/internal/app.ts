import type { Application } from '#core';

let instance: Application;

export function getApp(): Application {
  if (!instance)
    throw new Error('Application not initialized');

  return instance;
}

export function setApp(app: Application) {
  if (instance)
    throw new Error('Application already initialized');

  instance = app;
}

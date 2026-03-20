/**
 * @import { Application } from '#core';
 */

/** @type {Application} */
let instance;

/**
 * @returns {Application}
 */
export function getApp() {
  if (!instance)
    throw new Error('Application has not been initialized.');

  return instance;
}

/**
 * @param {Application} app
 * @returns {void}
 */
export function setApp(app) {
  if (instance)
    throw new Error('Application has already been set. setApp() can only be called once.');

  instance = app;
}

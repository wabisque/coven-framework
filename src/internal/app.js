/**
 * @import Application from '#core/Application.js';
 */

/**
 * @type {Application | undefined}
 */
let instance;

/**
 * @returns {Application}
 */
export function getApp() {
  if (!instance)
    throw new Error('Application not set.');

  return instance;
}

/**
 * @param {Application} app
 * @returns {void}
 */
export function setApp(app) {
  if (instance)
    throw new Error('Application already set.');

  instance = app;
}

export default {
  getApp,
  setApp,
};

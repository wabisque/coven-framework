/**
 * @import { Application } from '#core';
 */

/**
 * @abstract
 */
export default class Provider {
  /**
   * @protected
   * @readonly
   * @type {Application}
   */
  _app;

  /**
   * @param {Application} app
   */
  constructor(app) {
    if (new.target == Provider)
      throw new TypeError('Cannot construct Provider() directly.');

    this._app = app;
  }

  /**
   * @returns {Promise<void>}
   */
  async boot() {
    //
  }

  /**
   * @returns {void}
   */
  register() {
    //
  }
}

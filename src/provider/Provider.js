/**
 * @import Application from '#core/Application.js';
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
    this._app = app;
  }

  /**
   * @returns {Promise<void>}
   */
  async boot() {
    //
  }

  /**
   * @param {number} v
   * @returns {void}
   */
  register(v) {
    //
  }
}

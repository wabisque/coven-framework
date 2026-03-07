/**
 * @import Application from '#core/Application.js';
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
      throw new TypeError('Cannot instantiate Provider directly');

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

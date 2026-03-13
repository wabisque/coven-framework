/**
 * @import { ManaView } from '#mana';
 */

import { getApp } from '#internal/app.js';
import { ManaEngine } from '#mana';

export default class ViewFacade {
  /**
   * @private
   * @readonly
   * @type {ManaEngine}
   */
  static get _engine() {
    return getApp().make(ManaEngine);
  }

  /**
   * @overload
   * @param {string} path
   * @param {Record<string, *>} [data]
   * @returns {Promise<string>}
   *
   * @overload
   * @param {string} template
   * @param {Record<string, *> | undefined} data
   * @param {true} raw
   * @returns {Promise<string>}
   *
   * @param {string} source
   * @param {Record<string, *>|true} [data]
   * @param {boolean} [raw = false]
   * @returns {Promise<string>}
   */
  static async render(source, data = undefined, raw = false) {
    const ambiguous = data === true;

    return await (ambiguous || raw
      ? this._engine.render(source, ambiguous ? undefined : data, true)
      : this._engine.render(source, data));
  }

  /**
   * @overload
   * @param {string} path
   * @param {Record<string, *>} [data]
   * @returns {Promise<ManaView>}
   *
   * @overload
   * @param {string} template
   * @param {Record<string, *> | undefined} data
   * @param {true} raw
   * @returns {Promise<ManaView>}
   *
   * @param {string} source
   * @param {Record<string, *>|true} [data]
   * @param {boolean} [raw = false]
   * @returns {Promise<ManaView>}
   */
  static async view(source, data = undefined, raw = false) {
    const ambiguous = data === true;

    return await (ambiguous || raw
      ? this._engine.view(source, ambiguous ? undefined : data, true)
      : this._engine.view(source, data));
  }
}

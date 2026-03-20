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
  static get _view() {
    return getApp().make(ManaEngine);
  }

  /**
   * @overload
   * @param {string} name
   * @param {Record<string, *>} [data]
   * @returns {ManaView}
   *
   * @overload
   * @param {string} source
   * @param {true} raw
   * @returns {ManaView}
   *
   * @overload
   * @param {string} source
   * @param {Record<string, *> | undefined} data
   * @param {true} raw
   * @returns {ManaView}
   *
   * @param {string} target
   * @param {Record<string, *> | true} [data]
   * @param {boolean} [raw = false]
   * @returns {ManaView}
   */
  static render(target, data = undefined, raw = false) {
    raw = data === true || raw;
    data = data === true ? undefined : data;

    const template = raw ? this._view.template(target, data, raw) : this._view.template(target, data);

    return template.render();
  }
}

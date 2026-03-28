/**
 * @import { ManaTemplateOptions } from '#~';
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
   * @param {string} source
   * @param {ManaTemplateOptions} [options]
   * @returns {ManaView}
   */
  static render(source, options = undefined) {
    return this._view.template(source, options).render();
  }
}

/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 * @import { HttpStatusCode, ManaTemplateOptions, ResponseOptions } from '#~';
 */

import { getApp } from '#internal/app.js';
import { ManaEngine } from '#mana';
import { GenericResponse, JsonResponse, Response, ViewResponse } from '#response';

export default class ResponseFacade {
  /**
   * @private
   * @readonly
   * @type {ManaEngine}
   */
  static get _view() {
    return getApp().make(ManaEngine);
  }

  /**
   * @param {*} data
   * @param {ResponseOptions} [options]
   * @returns {GenericResponse}
   */
  static generic(data, options = undefined) {
    return new GenericResponse(data, options);
  }

  /**
   * @param {*} data
   * @param {ResponseOptions} [options]
   * @returns {JsonResponse}
   */
  static json(data, options = undefined) {
    return new JsonResponse(data, options);
  }

  /**
   * @param {(string | Buffer)?} data
   * @param {ResponseOptions} [options]
   * @returns {Response}
   */
  static raw(data, options = undefined) {
    return new Response(data instanceof Buffer ? data : Buffer.from(data ?? ''), options);
  }

  /**
   * @param {string} source
   * @param {Pick<ManaTemplateOptions & ResponseOptions, 'data' |
   *  'raw' | 'status' | 'headers'>} [options = {}]
   * @returns {ViewResponse}
   */
  static view(source, options = {}) {
    let { data = {}, raw, status, headers } = options;

    return new ViewResponse(
      this._view.template(source, { data, raw }).render(),
      { status, headers },
    );
  }
}

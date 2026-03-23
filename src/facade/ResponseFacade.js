/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 * @import { HttpStatusCode } from '#~';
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
   * @param {HttpStatusCode} [status = 200]
   * @param {OutgoingHttpHeaders} [headers = {}]
   * @returns {GenericResponse}
   */
  static generic(data, status = 200, headers = {}) {
    return new GenericResponse(data, status, headers);
  }

  /**
   * @param {*} data
   * @param {HttpStatusCode} [status = 200]
   * @param {OutgoingHttpHeaders} [headers = {}]
   * @returns {JsonResponse}
   */
  static json(data, status = 200, headers = {}) {
    return new JsonResponse(data, status, headers);
  }

  /**
   * @param {(string | Buffer)?} data
   * @param {HttpStatusCode} [status = 200]
   * @param {OutgoingHttpHeaders} [headers = {}]
   * @returns {Response}
   */
  static raw(data, status = 200, headers = {}) {
    return new Response(data instanceof Buffer ? data : Buffer.from(data ?? ''), status, headers);
  }

  /**
   * @overload
   * @param {string} path
   * @param {Record<string, *>} [data = {}]
   * @param {HttpStatusCode} [status = 200]
   * @param {OutgoingHttpHeaders} [headers = {}]
   * @returns {ViewResponse}
   *
   * @overload
   * @param {string} template
   * @param {true} raw
   * @param {HttpStatusCode} [status = 200]
   * @param {OutgoingHttpHeaders} [headers = {}]
   * @returns {ViewResponse}
   *
   * @overload
   * @param {string} template
   * @param {Record<string, *> | undefined} data
   * @param {true} raw
   * @param {HttpStatusCode} [status = 200]
   * @param {OutgoingHttpHeaders} [headers = {}]
   * @returns {ViewResponse}
   *
   * @param  {*[]} args
   * @returns {ViewResponse}
   */
  static view(...args) {
    const ambiguous = args[1] === true;
    const raw = ambiguous || args[2] === true;
    /** @type {string} */
    const target = args[0];
    /** @type {Record<string, *> | undefined} */
    const data = (ambiguous ? undefined : args[1]) ?? {};
    /** @type {HttpStatusCode} */
    const status = (ambiguous ? args[2] : args[3]) ?? 200;
    /** @type {OutgoingHttpHeaders | undefined} */
    const headers = (ambiguous ? args[3] : args[4]) ?? {};

    const template = raw ? this._view.template(target, data, true) : this._view.template(target, data);

    return new ViewResponse(template.render(), status, headers);
  }
}

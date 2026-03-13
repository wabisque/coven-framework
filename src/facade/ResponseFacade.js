/**
 * @import { OutgoingHttpHeaders } from 'node:http';
 *
 * @import { HttpStatusCode } from '#~';
 */

import { getApp } from "#internal/app.js";
import { ManaEngine } from "#mana";
import {
  GenericResponse,
  JsonResponse,
  Response,
  ViewResponse,
} from "#response";

export default class ResponseFacade {
  /**
   * @private
   * @readonly
   * @type {ManaEngine}
   */
  static get _viewEngine() {
    return getApp().make(ManaEngine);
  }

  /**
   * @param {*} [data]
   * @param {HttpStatusCode} [status]
   * @param {OutgoingHttpHeaders} [headers]
   * @returns {GenericResponse}
   */
  static generic(data = undefined, status = undefined, headers = undefined) {
    return new GenericResponse(data, status, headers);
  }

  /**
   * @param {*} [data]
   * @param {HttpStatusCode} [status]
   * @param {OutgoingHttpHeaders} [headers]
   * @returns {JsonResponse}
   */
  static json(data = undefined, status = undefined, headers = undefined) {
    return new JsonResponse(data, status, headers);
  }

  /**
   * @param {Buffer} [body]
   * @param {HttpStatusCode} [status]
   * @param {OutgoingHttpHeaders} [headers]
   * @returns {Response}
   */
  static raw(body, status = undefined, headers = undefined) {
    return new Response(body, status, headers);
  }

  /**
   * @overload
   * @param {string} path
   * @param {Record<string, *>} [data]
   * @param {HttpStatusCode} [status]
   * @param {OutgoingHttpHeaders} [headers]
   * @returns {Promise<ViewResponse>}
   *
   * @overload
   * @param {string} template
   * @param {true} raw
   * @param {HttpStatusCode} [status]
   * @param {OutgoingHttpHeaders} [headers]
   * @returns {Promise<ViewResponse>}
   *
   * @overload
   * @param {string} template
   * @param {Record<string, *> | undefined} data
   * @param {true} raw
   * @param {HttpStatusCode} [status]
   * @param {OutgoingHttpHeaders} [headers]
   * @returns {Promise<ViewResponse>}
   *
   * @param  {*[]} args
   * @returns {Promise<ViewResponse>}
   */
  static async view(...args) {
    const ambiguous = args[1] === true;
    const raw = ambiguous || args[2] === true;
    const source = args[0];
    const data = ambiguous ? undefined : args[1];
    const status = ambiguous ? args[2] : args[3];
    const headers = ambiguous ? args[3] : args[4];

    const view = await (raw
      ? this._viewEngine.view(source, data, true)
      : this._viewEngine.view(source, data));

    return new ViewResponse(view, status, headers);
  }
}

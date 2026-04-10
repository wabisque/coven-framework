/**
 * @import { ManaTemplateOptions, ResponseOptions } from '#~';
 */

import { GenericResponse, JsonResponse, Response, ViewResponse } from '#response';

export default class ResponseFacade {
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
   * @param {ManaTemplateOptions & ResponseOptions} [options = undefined]
   * @returns {ViewResponse}
   */
  static view(source, options = undefined) {

    return new ViewResponse(source, options);
  }
}

/**
 * @import { ErrorRenderable } from '#~';
 * @import { Application, Request } from '#core';
 */

import { HttpError } from '#error';
import { GenericResponse, JsonResponse, Response } from '#response';
import { config, generateTrace } from '#util';

export default class ErrorHandler {
  /**
   * @private
   * @readonly
   * @type {Application}
   */
  _app;
  /**
   * @private
   * @readonly
   * @type {Map<new (...args: *[]) => Error, ErrorRenderable>}
   */
  _renderables;

  /**
   * @param {Application} app
   */
  constructor(app) {
    this._app = app;

    this._renderables = new Map;
  }

  /**
   * @param {Error} error
   * @returns {JsonResponse}
   */
  static renderAsJson(error) {
    /** @type {Record<string, *>} */
    const data = { message: error.message };

    if (config('app.debug')) {
      data.exception = error.constructor.name;

      const trace = generateTrace(error).filter(entry => !entry.file.startsWith('node:'));
      const head = trace.shift();

      if (head) {
        data.file = head.file;
        data.line = head.line;
        data.column = head.column;
      }

      if (trace.length) {
        data.trace = trace.map(entry => ({
          function: entry.function,
          file: entry.file,
          line: entry.line,
          column: entry.column,
        }));
      }
    }

    return new JsonResponse(data, error instanceof HttpError ? error.status : 500);
  }

  /**
   * @param {Request} request
   * @param {*} error
   * @returns {Response}
   */
  handle(request, error) {
    return this._render(request, error);
  }

  /**
   * @private
   * @param {Request} request
   * @param {*} error
   * @returns {Response}
   */
  _render(request, error) {
    if (error instanceof Error) {
      if ('render' in error && typeof error.render == 'function') {
        const response = error.render(request);

        return response instanceof Response ? response : new GenericResponse(response, 500);
      }
    }

    const cast = Error.isError(error) ? error : new Error(String(error), { cause: error });
    const abstract = this._resolve(cast, ...this._renderables.keys());
    const renderable = abstract ? (this._renderables.get(abstract) ?? null) : null;

    if (renderable)
      return renderable(request, cast);

    return ErrorHandler.renderAsJson(cast);
  }

  /**
   * @private
   * @param {Error} error
   * @param {(new (...args: *[]) => Error)[]} abstracts
   * @returns {(new (...args: *[]) => Error)?}
   */
  _resolve(error, ...abstracts) {
    return abstracts.reduce((carry, abstract) => {
      if (!carry)
        return error instanceof abstract ? abstract : null;

      return carry.prototype.isPrototypeof(abstract.prototype) && error instanceof abstract ? abstract : carry;
    }, /** @type {(new (...args: *[]) => Error)?} */(null));
  }
}

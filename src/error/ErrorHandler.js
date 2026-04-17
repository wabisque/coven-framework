/**
 * @import { ErrorRenderable } from '#~';
 * @import { Application } from '#core';
 * @import { Request } from '#request';
 */

import { HttpError } from '#error';
import { GenericResponse, JsonResponse, Response, ViewResponse } from '#response';
import { config, generateTrace, toLines } from '#util';
import { readFileSync } from 'node:fs';
import { STATUS_CODES } from 'node:http';

export default class ErrorHandler {
  /**
   * @private
   * @readonly
   * @type {Application}
   */
  // @ts-ignore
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
   * @returns {ViewResponse}
   */
  static renderAsHtml(error) {
    const status = error instanceof HttpError ? error.status : 500;

    if (config('app.debug')) {
      const trace = generateTrace(error)
        .filter(entry => !entry.file.startsWith('node:'))
        .map(entry => {
          const start = Math.max(entry.line - 7, 1);
          const lines = toLines(readFileSync(new URL(entry.file), { encoding: 'utf8' }))
            .slice(start - 1, entry.line + 7);

          return { ...entry, content: { start, lines } };
        });

      return new ViewResponse('errors.debug', {
        data: { error, trace },
        status,
      });
    }

    const label = STATUS_CODES[status] ?? 'Error';

    return new ViewResponse('errors.general', {
      data: { error, status, label },
      status,
    });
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

    return new JsonResponse(data, { status: error instanceof HttpError ? error.status : 500 });
  }

  /**
   * @param {*} error
   * @param {Request} request
   * @returns {Response}
   */
  handle(error, request) {
    return this._render(error, request);
  }

  /**
   * @template {new (...args: *[]) => Error} [TAbstract=*]
   * @template {InstanceType<TAbstract>} [TError=InstanceType<TAbstract>]
   * 
   * @param {TAbstract} abstract 
   * @param {ErrorRenderable<TError>} renderable 
   */
  renderable(abstract, renderable) {
    this._renderables.set(abstract, renderable);
  }

  /**
   * @private
   * @param {*} error
   * @param {Request} request
   * @returns {Response}
   */
  _render(error, request) {
    const cast = Error.isError(error) ? error : new Error(String(error), { cause: error });

    if ('render' in cast && typeof cast.render == 'function') {
      const response = cast.render(request);

      return response instanceof Response
        ? response
        : new GenericResponse(response, { status: cast instanceof HttpError ? cast.status : 500 });
    }

    const abstract = this._resolve(cast, ...this._renderables.keys());
    const renderable = abstract ? (this._renderables.get(abstract) ?? null) : null;
    const ctor = /** @type {typeof ErrorHandler} */ (this.constructor);

    if (renderable) {
      const response = renderable(cast, request);

      if (response)
        return response;
    }

    return request.isAjax ? ctor.renderAsJson(cast) : ctor.renderAsHtml(error);
  }

  /**
   * @private
   * @param {Error} error
   * @param {(new (...args: *[]) => Error)[]} abstracts
   * @returns {(new (...args: *[]) => Error)?}
   */
  _resolve(error, ...abstracts) {
    let result = /** @type {(new (...args: *[]) => Error)?} */(null);

    for (const abstract of abstracts) {
      if ((!result || result.prototype.isPrototypeOf(abstract.prototype)) && error instanceof abstract)
        result = abstract;
    }

    return result;
  }
}

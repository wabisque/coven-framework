/**
 * @import { IncomingHttpHeaders } from 'node:http';
 *
 * @import { HttpMethod, ServerMessage } from '#~';
 * @import { Application } from '#core';
 * @import { RouteMatch } from '#routing';
 */

import { DataBag } from '#util';

export default class Request {
  /**
   * @readonly
   * @type {Application}
   */
  app;
  /**
   * @readonly
   * @type {Readonly<Buffer>}
   */
  body;
  /**
   * @readonly
   * @type {DataBag}
   */
  cache;
  /**
   * @readonly
   * @type {Readonly<IncomingHttpHeaders>}
   */
  headers;
  /**
   * @readonly
   * @type {DataBag}
   */
  input;
  /**
   * @readonly
   * @type {HttpMethod}
   */
  method;
  /**
   * @readonly
   * @type {DataBag}
   */
  params;
  /**
   * @readonly
   * @type {string}
   */
  path;
  /**
   * @readonly
   * @type {DataBag}
   */
  query;
  /**
   * @readonly
   * @type {RouteMatch | null}
   */
  route;
  /**
   * @readonly
   * @type {string}
   */
  search;
  /**
   * @readonly
   * @type {string}
   */
  url;

  /**
   * @private
   * @type {boolean | undefined}
   */
  _isApi;

  /**
   * @readonly
   * @type {string}
   */
  get content() {
    return this.body.toString(this.encoding).trim();
  }

  /**
   * @readonly
   * @type {BufferEncoding}
   */
  get encoding() {
    return (
      /** @type {BufferEncoding} */ (this.headers['content-encoding']) ||
      'utf-8'
    );
  }

  /**
   * @readonly
   * @type {boolean}
   */
  get isAjax() {
    return this.headers['x-requested-with']?.includes('XMLHttpRequest') ?? false;
  }

  /**
   * @type {boolean}
   */
  get isApi() {
    return this._isApi ?? false;
  }

  /**
   * @type {boolean}
   */
  set isApi(value) {
    this._isApi ??= value;
  }

  /**
   * @readonly
   * @type {boolean}
   */
  get isJson() {
    return this.headers['accept']?.includes('application/json') ?? false;
  }

  /**
   *
   * @param {Application} app
   * @param {ServerMessage} message
   * @param {RouteMatch?} [route = null]
   */
  constructor(app, message, route = null) {
    this.app = app;
    this.method = message.method;
    this.headers = message.headers;
    this.body = message.body;
    this.route = route;

    const url = new URL(message.url, 'file://');

    this.path = url.pathname;
    this.search = url.search;
    this.url = this.path + this.search;

    this.params = new DataBag(this.route?.params);
    this.cache = new DataBag();
    this.input = new DataBag();
    this.query = new DataBag();
  }

  /**
   * @readonly
   * @returns {Record<string, *>}
   */
  all() {
    return {
      ...this.params.all(),
      ...this.query.all(),
      ...this.input.all(),
    };
  }

  /**
   * @param  {[key: string, ...others: string[]]} keys
   * @returns {Record<string, *>}
   */
  except(...keys) {
    return {
      ...this.params.except(...keys),
      ...this.query.except(...keys),
      ...this.input.except(...keys),
    };
  }

  /**
   * @param {string} key
   * @param {*} fallback
   * @returns {*}
   */
  get(key, fallback = null) {
    return this.input.get(
      key,
      this.query.get(key, this.params.get(key, fallback)),
    );
  }

  /**
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    return this.input.has(key) || this.query.has(key) || this.params.has(key);
  }

  /**
   * @param  {[key: string, ...others: string[]]} keys
   * @returns {Record<string, *>}
   */
  only(...keys) {
    return {
      ...this.params.only(...keys),
      ...this.query.only(...keys),
      ...this.input.only(...keys),
    };
  }
}

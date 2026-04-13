/**
 * @import { IncomingHttpHeaders } from 'node:http';
 * @import { HttpMethod, ServerMessage } from '#~';
 * @import { Application } from '#core';
 * @import { RouteMatch } from '#routing';
 */

import { DataBag, sanitizeHttpPath } from '#util';

export default class Request {
  /**
   * @readonly
   * @type {Application}
   */
  app;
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
   * @type {RouteMatch}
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
   * @readonly
   * @type {Buffer}
   */
  _body;

  /**
   * @readonly
   * @type {boolean}
   */
  get acceptsJson() {
    return this.headers['accept']?.includes('application/json') ?? false;
  }

  /**
   * @readonly
   * @type {Record<string, *>}
   */
  get all() {
    return {
      ...this.params.all,
      ...this.query.all,
      ...this.input.all,
    };
  }

  /**
   * @readonly
   * @type {Buffer}
   */
  get body() {
    return Buffer.from(this._body);
  }

  /**
   * @readonly
   * @type {string}
   */
  get content() {
    return this._body.toString(this.encoding).trim();
  }

  /**
   * @readonly
   * @type {BufferEncoding}
   */
  get encoding() {
    return /** @type {BufferEncoding} */ (this.headers['content-encoding']) || 'utf8';
  }

  /**
   * @readonly
   * @type {boolean}
   */
  get isAjax() {
    return this.headers['x-requested-with']?.includes('XMLHttpRequest') ?? false;
  }

  /**
   * @readonly
   * @type {boolean}
   */
  get isJson() {
    return this.headers['content-type']?.includes('application/json') ?? false;
  }

  /**
   *
   * @param {Application} app
   * @param {ServerMessage} message
   * @param {RouteMatch} route
   */
  constructor(app, message, route) {
    this.app = app;
    this.method = message.method;
    this.headers = message.headers;
    this._body = message.body;
    this.route = route;

    const url = new URL(message.url, 'file://');

    this.path = sanitizeHttpPath(url.pathname, { decode: true, absolute: true });
    this.search = url.search;
    this.url = this.path + this.search;

    this.params = new DataBag(this.route?.params);
    this.cache = new DataBag;
    this.input = new DataBag;
    this.query = new DataBag;
  }

  /**
   * @param {string[]} keys
   * @returns {Record<string, *>}
   */
  except(...keys) {
    if (!keys.length)
      throw new TypeError('except() requires at least one key.');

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
    return this.input.get(key, this.query.get(key, this.params.get(key, fallback)));
  }

  /**
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    return this.input.has(key) || this.query.has(key) || this.params.has(key);
  }

  /**
   * @param  {string[]} keys
   * @returns {Record<string, *>}
   */
  only(...keys) {
    if (!keys.length)
      throw new TypeError('only() requires at least one key.');

    return {
      ...this.params.only(...keys),
      ...this.query.only(...keys),
      ...this.input.only(...keys),
    };
  }
}

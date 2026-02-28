/**
 * @import { IncomingHttpHeaders } from 'node:http';
 * 
 * @import { HttpMethod, ServerMessage } from '#~/index.js';
 * @import Application from '#core/Application.js';
 * @import RouteMatch from '#routing/RouteMatch.js';
 */

import DataBag from '#util/DataBag.js';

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
   * @type {IncomingHttpHeaders}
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
   * @readonly
   * @type {Buffer}
   */
  _body;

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
    return this._body.toString(/** @type {BufferEncoding} */(this.headers['content-encoding'] || 'utf-8')).trim();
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
    this._body = message.body;
    this.route = route;

    const parsedUrl = new URL(message.url, 'file://');

    this.path = parsedUrl.pathname;
    this.search = parsedUrl.search;
    this.url = this.path + this.search;

    this.params = new DataBag(this.route?.params);
    this.cache = new DataBag;
    this.input = new DataBag;
    this.query = new DataBag;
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

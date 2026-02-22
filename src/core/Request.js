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
   * @type {Buffer}
   */
  body;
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

    const parsedUrl = new URL(message.url, 'file:///');

    this.path = parsedUrl.pathname;
    this.search = parsedUrl.search;
    this.url = this.path + this.search;

    this.params = new DataBag(this.route?.params);
    this.cache = new DataBag;
    this.input = new DataBag;
    this.query = new DataBag;
  }
}

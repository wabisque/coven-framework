/**
 * @import { IncomingHttpHeaders, Server } from 'node:http';
 * 
 * @import { HttpMethod } from '#~';
 * @import { Application } from '#core';
 */

import { createServer } from 'node:http';

import { runInContext } from '#internal/context.js'
import Request from '#core/Request.js';
import Router from '#routing/Router.js';

export default class HttpServer {
  /**
   * @private
   * @readonly
   * @type {Application}
   */
  _app;
  /**
   * @private
   * @readonly
   * @type {Server}
   */
  _server;

  /**
   * @param {Application} app
   */
  constructor(app) {
    this._app = app;
    this._server = createServer(async (req, res) => {
      const chunks = [];

      for await (const chunk of req)
        chunks.push(chunk);

      const message = {
        url: req.url ?? '',
        method: /** @type {HttpMethod} */ (req.method) ?? 'HEAD',
        headers: /** @type {Readonly<IncomingHttpHeaders>} */ (req.headers),
        body: Buffer.concat(chunks),
      };
      const route = app.make(Router).match(message.method, message.url);
      const request = new Request(this._app, message, route);
      const response = await runInContext(request, () => app.run(request));

      res.writeHead(response.status, response.headers);
      res.end(response.body);
    });
  }

  /**
   * @param {number} port
   * @param {() => void} [callback]
   * @returns {void}
   */
  listen(port, callback) {
    this._server.listen(port, callback);
  }
}

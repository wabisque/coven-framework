/**
 * @import { Server } from 'node:http';
 * @import { HttpMethod, ServerMessage } from '#~';
 * @import { Application } from '#core';
 */

import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { runInContext } from '#internal/context.js';
import { Request } from '#request';
import { Router } from '#routing';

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
    this._server = createServer(async (incoming, transport) => {
      const chunks = [];

      for await (const chunk of incoming)
        chunks.push(chunk);

      let ended = false;
      const onend = () => {
        ended = true;
        transport.off('end', onend);
      };

      transport.on('end', onend);

      /** @type {ServerMessage} */
      const message = {
        url: incoming.url ?? '',
        method: /** @type {HttpMethod} */ (incoming.method) ?? 'HEAD',
        headers: incoming.headers,
        body: Buffer.concat(chunks),
      };
      const route = app.make(Router).match(message.method, message.url);
      const request = new Request(this._app, message, route);
      const context = { request, transport, state: { dumped: false } };
      const response = await runInContext(context, () => app.run(request));

      if (!ended) {
        if (!context.state.dumped)
          transport.writeHead(response.status, response.headers);

        if (response.body instanceof Readable)
          response.body.pipe(transport);
        else
          transport.end(response.body);
      }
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

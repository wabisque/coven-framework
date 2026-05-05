import { createServer, type Server } from 'node:http';
import { Readable } from 'node:stream';
import type { HttpMethod, ServerMessage } from '#~';
import { Application } from '#core';
import { runInContext } from '#internal/context.js';
import { Request } from '#request';
import { Router } from '#routing';

export default class HttpServer {
  private readonly app: Application;
  private readonly server: Server;

  constructor(app: Application) {
    this.app = app;
    this.server = createServer(async (incoming, transport) => {
      const chunks = [];

      for await (const chunk of incoming)
        chunks.push(chunk);

      let ended = false;
      const onend = () => {
        ended = true;
        transport.off('end', onend);
      };

      transport.on('end', onend);

      const message = {
        url: incoming.url ?? '',
        method: (incoming.method as HttpMethod) ?? 'HEAD',
        headers: incoming.headers,
        body: Buffer.concat(chunks),
      } as ServerMessage;
      const route = app.make(Router).match(message.method, message.url);
      const request = new Request(this.app, message, route);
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

  listen(port: number, callback?: () => void): void {
    this.server.listen(port, callback);
  }
}

import { createReadStream, existsSync, lstatSync } from 'node:fs';
import { extname, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { type PipelineAdvance } from '@ighx/util';
import { getConfig } from '#internal/config.js';
import { Middleware } from '#!/middleware/index.js';
import { type Request } from '#request';
import { Response } from '#response';

export default class HandlesStaticFilesMiddleware extends Middleware {
  private static readonly MIMES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
    '.pdf': 'application/pdf',
    '.txt': 'text/plain; charset=utf-8',
  } as const;

  /**
   * @param {Request} request
   * @param {PipelineAdvance<Response>} next
   * @returns {Promise<Response>}
   */
  override async handle(request: Request, next: PipelineAdvance<Response>): Promise<Response> {
    const url = new URL('.' + request.path, request.app.publicPath);
    const path = url.href;

    if (path.startsWith(request.app.publicPath) && existsSync(url)) {
      const stats = lstatSync(url);

      if (stats.isFile()) {
        const ctor = this.constructor as typeof HandlesStaticFilesMiddleware;
        const name = relative(request.app.publicPath, path);
        const file = name + request.search;
        const etag = createHash('sha256').update(file + stats.mtime.getTime().toString(16) + stats.size.toString(16)).digest('base64url');

        if (request.headers['if-none-match'] == etag)
          return new Response({ status: 304 });

        const extension = extname(path);
        const type = Object.hasOwn(ctor.MIMES, extension)
          ? ctor.MIMES[extension as keyof typeof ctor.MIMES]
          : 'application/octet-stream';
        const cache = getConfig().get('env') == 'production'
          ? 'public, max-age=31536000, immutable'
          : 'no-cache';

        return new Response(createReadStream(url), {
          headers: {
            'content-type': type,
            'cache-control': cache,
            etag,
          },
        });
      }
    }

    return await next();
  }
}

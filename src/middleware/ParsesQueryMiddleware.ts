/**
 * @
 * @
 * @
 */
import type { PipelineAdvance } from '#!';
import { Middleware } from '#middleware';
import { QiwiParser } from '#!/qiwi/index.js';
import { type Request } from '#request';
import { type Response } from '#response';

export default class ParsesQueryMiddleware extends Middleware {
  override async handle(request: Request, next: PipelineAdvance<Response>): Promise<Response> {
    request.query.merge(new QiwiParser(request.search).parse());

    return await next();
  }
}

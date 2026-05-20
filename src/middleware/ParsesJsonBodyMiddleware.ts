import { type PipelineAdvance } from '@ighx/util';
import { Middleware } from '#middleware';
import { type Request } from '#request';
import { type Response } from '#response';

export default class ParsesJsonBodyMiddleware extends Middleware {
  override async handle(request: Request, next: PipelineAdvance<Response>): Promise<Response> {
    if (request.isJson && request.content.length) {
      const value = JSON.parse(request.content);

      request.input.merge(
        Object.prototype.isPrototypeOf(value) && value.constructor == Object || Object.getPrototypeOf(value) == null
          ? value
          : { value }
      );
    }

    return await next();
  }
}

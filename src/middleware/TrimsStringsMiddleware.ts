import { type PipelineAdvance } from '@ighx/util';
import { Middleware } from '#middleware';
import { type Request } from '#request';
import { type Response } from '#response';

export default class TrimsStringsMiddleware extends Middleware {
  override async handle(request: Request, next: PipelineAdvance<Response>): Promise<Response> {
    request.input.merge(this.trim(request.input.all));
    request.query.merge(this.trim(request.query.all));
    request.params.merge(this.trim(request.params.all));

    return await next();
  }

  private trim(value: any): any {
    if (typeof value == 'string')
      return value.trim();

    if (Array.isArray(value) || Object.prototype.isPrototypeOf(value) && value.constructor == Object || Object.getPrototypeOf(value) == null) {
      for (const key in value)
        value[key] = this.trim(value[key]);
    }

    return value;
  }
}

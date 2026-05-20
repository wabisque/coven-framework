import { type PipelineAdvance } from '@ighx/util';
import { Middleware } from '#!/middleware/index.js';
import { type Request } from '#request';
import { type Response } from '#response';

export default class ConvertsEmptyStringsToNullMiddleware extends Middleware {
  override async handle(request: Request, next: PipelineAdvance<Response>): Promise<Response> {
    request.input.merge(this.convert(request.input.all));
    request.query.merge(this.convert(request.query.all));
    request.params.merge(this.convert(request.params.all));

    return await next();
  }

  private convert(value: any): any {
    if (value == '')
      return null;

    if (Array.isArray(value) || Object.prototype.isPrototypeOf(value) && value.constructor == Object || Object.getPrototypeOf(value) == null) {
      for (const key in value)
        value[key] = this.convert(value[key]);
    }

    return value;
  }
}

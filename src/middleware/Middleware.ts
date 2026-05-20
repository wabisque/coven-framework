import { type PipelineAdvance } from '@ighx/util';
import { type Request } from '#request';
import { type Response } from '#response';

export default abstract class Middleware {
  abstract handle(request: Request, next: PipelineAdvance<Response>): Promise<Response>;
}

import { Readable } from 'node:stream';
import type { ManaTemplateOptions, ResponseOptions } from '#~';
import { GenericResponse, JsonResponse, Response, ViewResponse } from '#response';

export default abstract class ResponseFacade {
  static generic(body: any, options?: ResponseOptions): GenericResponse {
    return new GenericResponse(body, options);
  }

  static json(data: any, options?: ResponseOptions): JsonResponse {
    return new JsonResponse(data, options);
  }

  static raw(options?: ResponseOptions): Response;
  static raw(body: string | Buffer | Readable | null, options?: ResponseOptions): Response;
  static raw(optionsOrBody?: ResponseOptions | string | Buffer | Readable | null, options?: ResponseOptions): Response {
    if (typeof optionsOrBody == 'string')
      return new Response(Buffer.from(optionsOrBody), options);

    if (Buffer.isBuffer(optionsOrBody) || optionsOrBody instanceof Readable || optionsOrBody === null)
      return new Response(optionsOrBody, options);

    return new Response(optionsOrBody);
  }

  static view(source: string, options?: ManaTemplateOptions & ResponseOptions): ViewResponse {
    return new ViewResponse(source, options);
  }
}

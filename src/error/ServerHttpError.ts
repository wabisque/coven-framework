import { HttpError } from '#error';

export default class ServerHttpError extends HttpError {
  constructor(message: string = 'Internal server error.', options?: ErrorOptions) {
    super(500, message, options);
  }
}

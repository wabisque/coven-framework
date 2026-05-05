import { HttpError } from '#error';

export default class NotFoundHttpError extends HttpError {
  constructor(message: string = 'Not found.', options?: ErrorOptions) {
    super(404, message, options);
  }
}

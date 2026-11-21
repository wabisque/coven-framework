// What sole() throws when its query finds no row (H9), as Laravel's RecordsNotFoundException: answered with a
// 404 (its `httpStatus`, which the error handler reads) and not reported.
export default class RecordsNotFoundError extends Error {
  override name = "RecordsNotFoundError";
  readonly httpStatus = 404;

  constructor(message = "No record was found.") {
    super(message);
  }
}

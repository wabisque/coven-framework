// What sole() throws when its query finds no row (H9), as Laravel's RecordsNotFoundException.
export default class RecordsNotFoundError extends Error {
  override name = "RecordsNotFoundError";

  constructor(message = "No record was found.") {
    super(message);
  }
}

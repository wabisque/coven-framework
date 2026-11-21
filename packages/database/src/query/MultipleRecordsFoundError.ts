// What sole() throws when its query finds more than one row (H9), as Laravel's
// MultipleRecordsFoundException: how many it found.
export default class MultipleRecordsFoundError extends Error {
  override name = "MultipleRecordsFoundError";
  readonly count: number;

  constructor(count: number) {
    super(`${count} records were found where one was expected.`);
    this.count = count;
  }
}

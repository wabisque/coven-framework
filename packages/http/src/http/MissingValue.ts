// What a resource's conditional attributes give when the condition fails (H24), as Laravel's MissingValue: a
// key whose value is one is left out of the JSON, as is an item of an array.
export default class MissingValue {
  // So only a MissingValue is one: an empty class would take any object.
  readonly missing = true;
}

import type { Binding } from "#database";

// SQL a query takes as it is (H9), as Laravel's DB::raw(): `DB.raw("now()")` as a value to write or compare
// with, its own `?`s bound to its bindings. What's in it isn't escaped, so it's never made from input.
export default class Expression {
  readonly sql: string;
  readonly bindings: readonly Binding[];

  constructor(sql: string, bindings: readonly Binding[] = []) {
    this.sql = sql;
    this.bindings = bindings;
  }
}

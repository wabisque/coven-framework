// The Gate when CovenAuth names nothing (H71): an app, or a script, that hasn't declared its policies or abilities. Any name, asked with anything: untyped, as H25 left it. Checked by `tsc -p packages/auth/tests/undeclared`, never run.
import { AuthorisationResponse, Gate } from "@coven-js/auth";
import { Model } from "@coven-js/database";

class Seat extends Model.table("seats") {}

export async function undeclared(seat: Seat) {
  Gate.define("view-reports", (user) => Boolean(user));
  Gate.define("close-term", (_user, ...args) => args.length > 0 ? AuthorisationResponse.deny("Closed.") : true);

  await Gate.allows("view-reports");
  await Gate.allows("close-term", seat, "2026");
  await Gate.denies("view-reports");
  await Gate.authorise("anything", seat);
  await Gate.inspect("anything");
  // Still a function, answering yes, no or a response.
  // @ts-expect-error: text isn't an answer.
  Gate.define("view-reports", () => "yes");
}

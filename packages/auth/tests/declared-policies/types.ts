// The Gate when CovenAuth names policies but no `abilities` (H71): a policy's abilities stay checked (a misspelling is an error: a defined name never takes its place), and an ability on no model can't be
// defined or asked by name until CovenAuth's `abilities` names it. Checked by `tsc -p packages/auth/tests/declared-policies`, never run.
import { Gate, Policy } from "@coven-js/auth";
import { Model } from "@coven-js/database";

class Seat extends Model.table("seats") {}
class Member extends Model.table("members") {}

class SeatPolicy extends Policy.for(Seat) {
  update(_user: Member, _seat: Seat) {
    return true;
  }
}

declare module "@coven-js/auth" {
  interface CovenAuth {
    user: Member;
    policies: [SeatPolicy];
  }
}

declare module "@coven-js/database" {
  interface CovenTables {
    members: { id: number; email: string };
    seats: { id: number };
  }
}

export async function policiesOnly(seat: Seat) {
  await Gate.allows("update", seat);
  // @ts-expect-error: a misspelt policy ability isn't taken for an ability on no model.
  await Gate.allows("updat", seat);
  // @ts-expect-error: no `abilities` named: a name on no model is an error to define…
  Gate.define("view-reports", () => true);
  // @ts-expect-error: …and to ask.
  await Gate.allows("view-reports");
}

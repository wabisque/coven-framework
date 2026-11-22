// What TypeScript makes of authentication (H20): request.user() and Auth.user() the model HexAuth names;
// Auth.attempt() taking its columns and a password. Checked by `tsc -p packages/auth/tests`, never run.
import { Auth } from "@hex-js/auth";
import { Model } from "@hex-js/database";
import type { Request } from "@hex-js/http";

class Member extends Model.table("members", { hidden: ["password"] }) {}

declare module "@hex-js/auth" {
  interface HexAuth {
    user: Member;
  }
}

declare module "@hex-js/database" {
  interface HexTables {
    members: { id: number; email: string; password: string; email_verified_at: string | null };
  }
}

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

export async function auth(request: Request) {
  const user = await request.user();
  same<typeof user, Member | null>(true);
  same<Awaited<ReturnType<typeof Auth.user>>, Member | null>(true);
  user?.email.toLowerCase();

  await Auth.attempt({ email: "ama@mensah.test", password: "password" });
  // @ts-expect-error: a column the users' table hasn't.
  await Auth.attempt({ emial: "ama@mensah.test", password: "password" });
  // @ts-expect-error: the password is needed.
  await Auth.attempt({ email: "ama@mensah.test" });

  const member = await Member.findOrFail(1);
  await Auth.login(member);
}

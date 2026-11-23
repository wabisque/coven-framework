// What TypeScript makes of authentication (H20): request.user() and Auth.user() the model HexAuth names;
// Auth.attempt() taking its columns and a password. Checked by `tsc -p packages/auth/tests`, never run.
import { Auth, Password } from "@hex-js/auth";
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

  const status = await Password.sendResetLink({ email: "ama@mensah.test" }, (user, token) => {
    same<typeof user, Member>(true);
    same<typeof token, string>(true);
  });
  same<typeof status, "passwords.sent" | "passwords.throttled" | "passwords.user" | "passwords.token" | "passwords.reset">(true);
  // @ts-expect-error: a reset needs the token.
  await Password.reset({ email: "ama@mensah.test", password: "new" }, () => {});
}

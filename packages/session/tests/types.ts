// What TypeScript makes of sessions (H16): request.session() a Session once @coven-js/session is there; a key
// CovenSession declares read and written as its type, any other as `unknown`. Checked by
// `tsc -p packages/session/tests`, never run.
import type { Request } from "@coven-js/http";
import type { Session } from "@coven-js/session";

declare module "@coven-js/session" {
  interface CovenSession {
    cart: number[];
  }
}

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

export function sessions(request: Request) {
  const session = request.session();
  same<typeof session, Session>(true);

  // A declared key: its type.
  session.put("cart", [1, 2]);
  same<ReturnType<typeof session.get<"cart">>, number[] | undefined>(true);
  const cart = session.get("cart", []);
  same<typeof cart, number[] | never[]>(true);
  // @ts-expect-error: the cart is a list of numbers.
  session.put("cart", "none");
  session.put({ cart: [3], step: 2 });
  // @ts-expect-error: the cart is a list of numbers, put() with an object too.
  session.put({ cart: ["x"] });

  // Any other key: unknown.
  session.put("step", 2);
  same<ReturnType<typeof session.get<"step">>, unknown>(true);
  const pulled = session.pull("cart");
  same<typeof pulled, number[] | undefined>(true);
}

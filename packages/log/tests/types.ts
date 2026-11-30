// What TypeScript makes of logging (H27): a message is text or an error; a level is one of PSR-3's; a channel's config is
// a union by its driver. Checked by `tsc -p packages/log/tests`, never run.
import { Log } from "@coven-js/log";
import type { ChannelConfig } from "@coven-js/log";

export function logging() {
  Log.error("The mail wasn't sent", { user: 7 });
  Log.error(new Error("boom"));
  Log.channel("daily").info("hello");
  Log.log("warning", "careful");
  // @ts-expect-error: a message is text or an error.
  Log.error(42);
  // @ts-expect-error: a level is one of PSR-3's.
  Log.log("loud", "no");

  const fake = Log.fake();
  fake.assertLogged("error", (record) => record.context["user"] === 7);
  // @ts-expect-error: there's no such level.
  fake.assertLogged("loud");

  const daily: ChannelConfig = { driver: "daily", path: "storage/logs/coven.log", days: 14, level: "debug" };
  // @ts-expect-error: a stack names channels, not a path.
  const stack: ChannelConfig = { driver: "stack", path: "x" };

  return [daily, stack];
}

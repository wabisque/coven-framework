// What TypeScript checks of Threads (H45): the input and the answer are what the caller names, the limit a number.
import { ThreadError, Threads } from "@coven-js/support";

export async function threads() {
  const bytes = await Threads.run<{ rows: number }, Uint8Array>(new URL("./tasks/typed.ts", import.meta.url), { rows: 3 }, { timeout: 5000, memory: 512 });
  const length: number = bytes.length;
  const count: number = Threads.limit();

  Threads.limit(2);
  // @ts-expect-error: the input is what Input says.
  await Threads.run<{ rows: number }, string>("/tmp/task.ts", { rows: "three" });
  // @ts-expect-error: the options are timeout and memory.
  await Threads.run("/tmp/task.ts", {}, { time: 5 });

  try {
    await Threads.run("/tmp/task.ts", {});
  } catch(error) {
    if(error instanceof ThreadError) {
      const reason: "timeout" | "memory" | "failed" | "exited" = error.reason;

      return [length, count, reason];
    }
  }

  return [length, count];
}

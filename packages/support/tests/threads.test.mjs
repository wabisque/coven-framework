// Work run on threads (H45): the answer and the input copied across, a task in TypeScript, what a task throws, one that runs too long or
// takes too much memory stopped, the event loop answering meanwhile, and at most `limit()` at once, the rest waiting their turn.
import { availableParallelism } from "node:os";
import { check } from "@coven-js/suite/check";

const { ThreadError, Threads } = await import("@coven-js/support");
const task = name => new URL(`./tasks/${name}`, import.meta.url);
const failure = async run => { try { await run(); return null; } catch(error) { return error; } };

const answer = await Threads.run(task("sum.mjs"), { numbers: [1, 2, 3.5], bytes: new Uint8Array([1, 2, 255]) });
check("the answer comes back, the input having gone over: numbers, bytes, a date", answer.total == 6.5 && [...answer.bytes].join() == "1,2,255" && answer.when instanceof Date && answer.when.getTime() == 0);
check("a task is a path or a file URL too, and may be TypeScript, which Node runs as it is", await Threads.run(task("typed.ts").pathname, { name: "Ama" }) == "Hello, Ama" && await Threads.run(task("typed.ts").href, { name: "Kofi" }) == "Hello, Kofi");

// What a task throws.
const range = await failure(() => Threads.run(task("throws.mjs"), { kind: "range" }));
check("a task that throws: a ThreadError, reason failed, the task's own message and error's name and stack", range instanceof ThreadError && range.reason == "failed" && range.message == "Too far." && range.name == "RangeError" && /throws\.mjs/.test(range.stack), String(range?.stack));
const text = await failure(() => Threads.run(task("throws.mjs"), { kind: "text" }));
check("…what isn't an Error is made into one", text instanceof ThreadError && text.message == "a string, not an Error");
const plain = await failure(() => Threads.run(task("notafunction.mjs"), {}));
check("a module with no function as its default says so", plain instanceof ThreadError && /must export a function/.test(plain.message));
const missing = await failure(() => Threads.run(task("nope.mjs"), {}));
check("a module that isn't there is a failure, not a hang", missing instanceof ThreadError && missing.reason == "failed" && /nope\.mjs/.test(missing.message));

// Stopped.
const started = Date.now();
const slow = await failure(() => Threads.run(task("forever.mjs"), {}, { timeout: 300 }));
check("one that runs past its time is stopped: reason timeout, in about the time it was given", slow instanceof ThreadError && slow.reason == "timeout" && Date.now() - started < 3000, `${slow?.message} ${Date.now() - started} ms`);
const hungry = await failure(() => Threads.run(task("hungry.mjs"), {}, { memory: 48, timeout: 20_000 }));
check("one that takes more memory than it's allowed is stopped: reason memory, and this process is the same as it was", hungry instanceof ThreadError && hungry.reason == "memory" && /48 MB/.test(hungry.message), `${hungry?.reason} ${hungry?.message}`);

// The event loop stays free.
{
  let ticks = 0;
  const timer = setInterval(() => ticks++, 10);
  const run = await Threads.run(task("slow.mjs"), { ms: 600 });

  clearInterval(timer);
  check("meanwhile this thread goes on: its timer ticked through the 600 ms the task was busy", run.ended - run.started >= 600 && ticks >= 30, `${ticks} ticks`);
}

// At most `limit()` at once.
{
  check("the limit is at least one and at most four by default; one that isn't a whole number is refused", Threads.limit() >= 1 && Threads.limit() <= 4 && (() => { try { Threads.limit(0); return false; } catch(error) { return error instanceof RangeError; } })() && (() => { try { Threads.limit(1.5); return false; } catch(error) { return error instanceof RangeError; } })());

  const was = Threads.limit();

  Threads.limit(1);

  const runs = await Promise.all([1, 2, 3].map(() => Threads.run(task("slow.mjs"), { ms: 150 })));
  const ordered = [...runs].sort((a, b) => a.started - b.started);

  check("with a limit of 1, three runs take their turns: each starts when the one before has ended", ordered[1].started >= ordered[0].ended - 5 && ordered[2].started >= ordered[1].ended - 5, JSON.stringify(ordered));

  Threads.limit(3);

  const together = await Promise.all([1, 2, 3].map(() => Threads.run(task("slow.mjs"), { ms: 300 })));
  const first = Math.min(...together.map(each => each.started)), last = Math.max(...together.map(each => each.ended));

  check("with a limit of 3, they overlap (on a machine with the cores for it)", availableParallelism() < 3 || last - first < 700, `${last - first} ms`);

  // The wait for a turn isn't the task's time: a 400 ms task queued behind another of 400 ms still has its 700 ms.
  Threads.limit(1);

  const [one, two] = await Promise.all([Threads.run(task("slow.mjs"), { ms: 400 }, { timeout: 700 }), Threads.run(task("slow.mjs"), { ms: 400 }, { timeout: 700 })]);

  check("…and the wait for a turn doesn't count against a task's timeout", Boolean(one && two));

  // One that failed or was stopped gives its place back.
  Threads.limit(1);
  await failure(() => Threads.run(task("forever.mjs"), {}, { timeout: 200 }));
  await failure(() => Threads.run(task("throws.mjs"), { kind: "range" }));
  check("a run that was stopped, or failed, gives its place to the next", (await Threads.run(task("typed.ts"), { name: "Esi" })) == "Hello, Esi");

  Threads.limit(was);
}

export { default as Schedule } from "#schedule/Schedule";
export { default as ScheduledTask } from "#schedule/ScheduledTask";
export { default as ScheduleRunner } from "#schedule/ScheduleRunner";
export { default as ScheduleServiceProvider } from "#schedule/ScheduleServiceProvider";

// What a scheduled task does (H30): runs a console command, pushes a job to the queue, or calls a function.
export type TaskAction =
  | { kind: "command"; name: string; args: readonly string[] }
  | { kind: "job"; job: import("@coven-js/queue").Job }
  | { kind: "call"; callback: () => unknown };

// A day of the week, as a number (0 Sunday) or by name.
export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6 | "sunday" | "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday";

// What a task's conditions are told of when they're checked: the moment, the app's environment and the schedule's time zone.
export interface DueContext {
  readonly date: Date;
  readonly environment: string;
  readonly timeZone: string;
}

// How a task fared in a run of the schedule: `done`, `failed` (with its error), or `skipped` (still running from before).
export interface TaskResult {
  readonly task: import("#schedule/ScheduledTask").default;
  readonly status: "done" | "failed" | "skipped";
  readonly milliseconds: number;
  readonly error?: unknown;
  // Why a task was skipped: a run of it was still going (`withoutOverlapping()`), or another server had taken the minute (`onOneServer()`).
  readonly reason?: "still-running" | "another-server";
}

export interface ScheduleRunOptions {
  // The moment to run for, to the minute; now unless said.
  date?: Date;
  // Runs a console command by name, as `coven` would: its exit code. Without it a scheduled command is an error.
  runCommand?: (name: string, args: readonly string[]) => Promise<number>;
  // Told what's happening, line by line.
  output?: (line: string) => void;
}

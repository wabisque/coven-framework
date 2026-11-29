import type { Day, DueContext, TaskAction } from "#schedule";
import { cronMatches, parseCron, partsIn, timeOf } from "#internal/schedule";

const DAY_NUMBERS = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 } as const;

// One task on the schedule (H30), as Laravel's Event: what it does, when it's due — a cron expression, built by `daily()`,
// `everyFiveMinutes()`, `weeklyOn()`, `at("8:00")` and the rest, narrowed by days, times of day, environments and conditions —
// and what's done about overlapping and outcomes.
//
//   schedule.command("invoices:remind").dailyAt("08:00").weekdays().withoutOverlapping();
//   schedule.call(() => tidy()).name("tidy").hourly().between("6:00", "22:00");
export default class ScheduledTask {
  readonly action: TaskAction;
  expression = "* * * * *";
  private label: string | null = null;
  private zone: string | null = null;
  private overlap: number | null = null;
  private single = false;
  private readonly whens: (() => unknown)[] = [];
  private readonly skips: (() => unknown)[] = [];
  private readonly ranges: { from: number; to: number; negate: boolean }[] = [];
  private readonly environmentNames: string[] = [];
  private readonly beforeHooks: (() => unknown)[] = [];
  private readonly afterHooks: (() => unknown)[] = [];
  private readonly successHooks: (() => unknown)[] = [];
  private readonly failureHooks: ((error: unknown) => unknown)[] = [];

  constructor(action: TaskAction) {
    this.action = action;
  }

  // ---------- What it's called ----------

  // Its name, as `schedule:list` and the log show it; a command's is the command, a job's its class, and a closure needs one to
  // be kept from overlapping.
  name(name: string): this {
    this.label = name;

    return this;
  }

  get displayName(): string {
    if(this.label)
      return this.label;

    switch(this.action.kind) {
      case "command":
        return [this.action.name, ...this.action.args].join(" ");
      case "job":
        return this.action.job.constructor.name;
      case "call":
        return "Closure";
    }
  }

  get hasName(): boolean {
    return this.label !== null || this.action.kind != "call";
  }

  // ---------- When ----------

  // A cron expression of its own: minute, hour, day of the month, month, day of the week.
  cron(expression: string): this {
    parseCron(expression);
    this.expression = expression.trim();

    return this;
  }

  everyMinute(): this {
    return this.cron("* * * * *");
  }

  everyTwoMinutes(): this {
    return this.cron("*/2 * * * *");
  }

  everyFiveMinutes(): this {
    return this.cron("*/5 * * * *");
  }

  everyTenMinutes(): this {
    return this.cron("*/10 * * * *");
  }

  everyFifteenMinutes(): this {
    return this.cron("*/15 * * * *");
  }

  everyThirtyMinutes(): this {
    return this.cron("0,30 * * * *");
  }

  hourly(): this {
    return this.cron("0 * * * *");
  }

  // Every hour, at these minutes past it.
  hourlyAt(...minutes: number[]): this {
    return this.cron(`${minutes.join(",")} * * * *`);
  }

  daily(): this {
    return this.cron("0 0 * * *");
  }

  // Every day, at a time (`"13:30"`).
  dailyAt(time: string): this {
    return this.daily().at(time);
  }

  // At these hours of the day, on the hour.
  twiceDaily(first = 1, second = 13): this {
    return this.cron(`0 ${first},${second} * * *`);
  }

  weekly(): this {
    return this.cron("0 0 * * 0");
  }

  weeklyOn(day: Day, time = "0:00"): this {
    return this.cron("0 0 * * 0").days(day).at(time);
  }

  monthly(): this {
    return this.cron("0 0 1 * *");
  }

  monthlyOn(day = 1, time = "0:00"): this {
    return this.cron(`0 0 ${day} * *`).at(time);
  }

  quarterly(): this {
    return this.cron("0 0 1 1-12/3 *");
  }

  yearly(): this {
    return this.cron("0 0 1 1 *");
  }

  // The time of day of an expression, the rest kept: `weekly().at("8:30")`.
  at(time: string): this {
    const { hour, minute } = timeOf(time);
    const [, , day = "*", month = "*", week = "*"] = this.expression.split(" ");

    return this.cron(`${minute} ${hour} ${day} ${month} ${week}`);
  }

  // Only on these days of the week, the rest of the expression kept.
  days(...days: readonly Day[]): this {
    const numbers = days.map((day) => typeof day == "number" ? day : DAY_NUMBERS[day]);
    const [minute = "*", hour = "*", dayOfMonth = "*", month = "*"] = this.expression.split(" ");

    return this.cron(`${minute} ${hour} ${dayOfMonth} ${month} ${numbers.join(",")}`);
  }

  weekdays(): this {
    return this.days(1, 2, 3, 4, 5);
  }

  weekends(): this {
    return this.days(0, 6);
  }

  mondays(): this {
    return this.days(1);
  }

  tuesdays(): this {
    return this.days(2);
  }

  wednesdays(): this {
    return this.days(3);
  }

  thursdays(): this {
    return this.days(4);
  }

  fridays(): this {
    return this.days(5);
  }

  saturdays(): this {
    return this.days(6);
  }

  sundays(): this {
    return this.days(0);
  }

  // Only between two times of the day, the end included: `between("8:00", "17:00")`; one that ends before it starts runs through
  // midnight.
  between(from: string, to: string): this {
    this.ranges.push({ from: minutesOf(from), to: minutesOf(to), negate: false });

    return this;
  }

  // Never between two times of the day.
  unlessBetween(from: string, to: string): this {
    this.ranges.push({ from: minutesOf(from), to: minutesOf(to), negate: true });

    return this;
  }

  // Only when this says so (it may be async), and never when `skip` does.
  when(condition: () => unknown): this {
    this.whens.push(condition);

    return this;
  }

  skip(condition: () => unknown): this {
    this.skips.push(condition);

    return this;
  }

  // Only in these environments (`app.env`).
  environments(...names: string[]): this {
    this.environmentNames.push(...names);

    return this;
  }

  // The time zone its times are in, not the schedule's: `timezone("Africa/Accra")`.
  timezone(timeZone: string): this {
    partsIn(new Date(0), timeZone);
    this.zone = timeZone;

    return this;
  }

  get timeZone(): string | null {
    return this.zone;
  }

  // ---------- Overlapping and outcomes ----------

  // Not started while a run of it from before hasn't ended, through a lock in the cache that lapses after `minutes` (a day) if its
  // run died without freeing it. Needs a cache every process shares: the database store, not `array`.
  withoutOverlapping(minutes = 1440): this {
    if(!this.hasName)
      throw new Error("A scheduled closure needs a name() to be kept from overlapping: call name() first.");

    this.overlap = minutes;

    return this;
  }

  // Done by one server of several that run the schedule (H35), as Laravel's: each minute it's due, whichever server's runner takes its lock in the
  // shared cache first runs it, and the others skip it. Every server runs `schedule:run` (or `schedule:work`) at the same minute, so it needs
  // their clocks to agree to the minute, and a cache they share — the database store; a closure needs a `name()`, as for overlapping.
  onOneServer(): this {
    if(!this.hasName)
      throw new Error("A scheduled closure needs a name() to be done on one server: call name() first.");

    this.single = true;

    return this;
  }

  get runsOnOneServer(): boolean {
    return this.single;
  }

  get overlapMinutes(): number | null {
    return this.overlap;
  }

  before(callback: () => unknown): this {
    this.beforeHooks.push(callback);

    return this;
  }

  after(callback: () => unknown): this {
    this.afterHooks.push(callback);

    return this;
  }

  onSuccess(callback: () => unknown): this {
    this.successHooks.push(callback);

    return this;
  }

  onFailure(callback: (error: unknown) => unknown): this {
    this.failureHooks.push(callback);

    return this;
  }

  get hooks() {
    return { before: this.beforeHooks, after: this.afterHooks, success: this.successHooks, failure: this.failureHooks };
  }

  // ---------- Whether it's due ----------

  // Whether it's due at a moment: its expression matches the minute in its time zone, it's between the times it's confined to, it's in its
  // environment, and its conditions hold.
  async isDue({ date, environment, timeZone }: DueContext): Promise<boolean> {
    const zone = this.zone ?? timeZone;
    const parts = partsIn(date, zone);

    if(!cronMatches(parseCron(this.expression), parts))
      return false;

    if(this.environmentNames.length && !this.environmentNames.includes(environment))
      return false;

    const minutes = parts.hour * 60 + parts.minute;

    for(const { from, to, negate } of this.ranges) {
      const inside = from <= to ? minutes >= from && minutes <= to : minutes >= from || minutes <= to;

      if(inside == negate)
        return false;
    }

    for(const condition of this.whens)
      if(!await condition())
        return false;

    for(const condition of this.skips)
      if(await condition())
        return false;

    return true;
  }
}

function minutesOf(time: string): number {
  const { hour, minute } = timeOf(time);

  return hour * 60 + minute;
}

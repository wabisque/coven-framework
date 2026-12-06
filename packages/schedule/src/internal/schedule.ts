import type { TaskAction } from "#schedule";

// What a schedule is worked out from (H30): cron expressions, the time in a time zone, and the arguments of a command written as text.

export interface Cron {
  readonly minutes: ReadonlySet<number>;
  readonly hours: ReadonlySet<number>;
  readonly daysOfMonth: ReadonlySet<number>;
  readonly months: ReadonlySet<number>;
  readonly daysOfWeek: ReadonlySet<number>;
  // Whether the field was `*` (any), which decides how the day of the month and the day of the week combine.
  readonly anyDayOfMonth: boolean;
  readonly anyDayOfWeek: boolean;
}

// A moment as a clock and a calendar read it in a time zone: `weekday` 0 (Sunday) to 6.
export interface ClockParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly weekday: number;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

// A cron expression's five fields — minute, hour, day of the month, month, day of the week — as sets of the numbers they match.
// Each is a list of `*`, a number, a range `a-b`, each with a step (`*/5`, `1-10/2`); months and days may be named (`jan`,
// `mon`); a day of the week 7 is Sunday. A day of the month and a day of the week both given match either, as cron's do.
export function parseCron(expression: string): Cron {
  const fields = expression.trim().split(/\s+/);

  if(fields.length != 5)
    throw new Error(`"${expression}" isn't a cron expression: it needs five fields (minute hour day-of-month month day-of-week).`);

  const [minute = "", hour = "", dayOfMonth = "", month = "", dayOfWeek = ""] = fields;
  const days = field(dayOfWeek, 0, 7, DAYS, "day of the week", expression);
  const weekdays = new Set([...days].map((day) => day == 7 ? 0 : day));

  return {
    minutes: field(minute, 0, 59, [], "minute", expression),
    hours: field(hour, 0, 23, [], "hour", expression),
    daysOfMonth: field(dayOfMonth, 1, 31, [], "day of the month", expression),
    months: field(month, 1, 12, MONTHS, "month", expression, 1),
    daysOfWeek: weekdays,
    anyDayOfMonth: dayOfMonth.startsWith("*"),
    anyDayOfWeek: dayOfWeek.startsWith("*"),
  };
}

function field(text: string, min: number, max: number, names: readonly string[], label: string, expression: string, nameBase = 0): Set<number> {
  const values = new Set<number>();
  const fail = (part: string): never => {
    throw new Error(`"${part}" isn't valid as the ${label} of the cron expression "${expression}": a number from ${min} to ${max}${names.length ? ", a name" : ""}, a range a-b, or * , each with a step like */5, separated by commas.`);
  };
  const number = (part: string, whole: string): number => {
    const named = names.indexOf(part.toLowerCase());

    if(named >= 0)
      return named + nameBase;

    if(!/^\d+$/.test(part))
      return fail(whole);

    return Number(part);
  };

  for(const piece of text.split(",")) {
    const [range = "", stepText, ...extra] = piece.split("/");

    if(extra.length || range === "")
      fail(piece);

    const step = stepText === undefined ? 1 : Number(stepText);

    if(stepText !== undefined && (!/^\d+$/.test(stepText) || step < 1))
      fail(piece);

    let from: number;
    let to: number;

    if(range == "*") {
      from = min;
      to = max;
    } else if(range.includes("-")) {
      const [start = "", end = "", ...more] = range.split("-");

      if(more.length)
        fail(piece);

      from = number(start, piece);
      to = number(end, piece);
    } else {
      from = number(range, piece);
      to = stepText === undefined ? from : max;
    }

    if(from < min || to > max || from > to)
      fail(piece);

    for(let value = from; value <= to; value += step)
      values.add(value);
  }

  return values;
}

// Whether a cron expression matches a moment, to the minute.
export function cronMatches(cron: Cron, parts: ClockParts): boolean {
  if(!cron.minutes.has(parts.minute) || !cron.hours.has(parts.hour) || !cron.months.has(parts.month))
    return false;

  const dayOfMonth = cron.daysOfMonth.has(parts.day);
  const dayOfWeek = cron.daysOfWeek.has(parts.weekday);

  if(cron.anyDayOfMonth && cron.anyDayOfWeek)
    return true;

  if(cron.anyDayOfMonth)
    return dayOfWeek;

  if(cron.anyDayOfWeek)
    return dayOfMonth;

  return dayOfMonth || dayOfWeek;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

// A moment as the clock and calendar of a time zone read it. An unknown zone is an error naming it.
export function partsIn(date: Date, timeZone: string): ClockParts {
  let formatter = formatters.get(timeZone);

  if(!formatter) {
    try {
      formatter = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", weekday: "short" });
    } catch {
      throw new Error(`"${timeZone}" isn't a time zone: use one like UTC or Africa/Accra.`);
    }

    formatters.set(timeZone, formatter);
  }

  const values: Record<string, string> = {};

  for(const { type, value } of formatter.formatToParts(date))
    values[type] = value;

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    weekday: DAYS.indexOf((values.weekday ?? "").slice(0, 3).toLowerCase()),
  };
}

// A moment cut down to its minute.
export function minuteOf(date: Date): Date {
  return new Date(Math.floor(date.getTime() / 60_000) * 60_000);
}

// A moment as `2026-11-29 08:00` in a time zone.
export function formatIn(date: Date, timeZone: string): string {
  const { year, month, day, hour, minute } = partsIn(date, timeZone);
  const two = (number: number) => String(number).padStart(2, "0");

  return `${year}-${two(month)}-${two(day)} ${two(hour)}:${two(minute)}`;
}

// The first minute after a moment that an expression matches in a time zone, or null within a year and a bit. Jumps a
// day or an hour when it's the day or the hour that doesn't match, so a yearly task costs thousands of steps, not hundreds of thousands.
export function nextMatch(cron: Cron, after: Date, timeZone: string): Date | null {
  let moment = new Date(minuteOf(after).getTime() + 60_000);
  const end = after.getTime() + 400 * 24 * 60 * 60 * 1000;

  while(moment.getTime() <= end) {
    const parts = partsIn(moment, timeZone);

    if(cronMatches(cron, parts))
      return moment;

    const dayMatches = cronMatches({ ...cron, minutes: new Set([parts.minute]), hours: new Set([parts.hour]) }, parts);

    if(!dayMatches)
      moment = new Date(moment.getTime() + (60 - parts.minute) * 60_000);
    else if(!cron.hours.has(parts.hour))
      moment = new Date(moment.getTime() + (60 - parts.minute) * 60_000);
    else
      moment = new Date(moment.getTime() + 60_000);
  }

  return null;
}

// A time of day as written (`8:00`, `13:30`) as its hour and minute.
export function timeOf(text: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  const hour = Number(match?.[1]);
  const minute = Number(match?.[2]);

  if(!match || hour > 23 || minute > 59)
    throw new Error(`"${text}" isn't a time of day: write it as 8:00 or 13:30.`);

  return { hour, minute };
}

// A command written as text into its name and arguments: split at spaces, with "double" and 'single' quotes keeping words whole.
export function splitCommand(text: string): { name: string; args: string[] } {
  const words: string[] = [];
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;

  for(const match of text.matchAll(pattern))
    words.push(match[1] ?? match[2] ?? match[3] ?? "");

  const [name = "", ...args] = words;

  if(!name)
    throw new Error("A scheduled command needs a name.");

  return { name, args };
}

// A command written as text, with more arguments if given, as a task's action.
export function commandAction(command: string, args: readonly string[]): TaskAction {
  const split = splitCommand(command);

  return { kind: "command", name: split.name, args: [...split.args, ...args] };
}

export const DAY_NUMBERS = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 } as const;

export function minutesOf(time: string): number {
  const { hour, minute } = timeOf(time);

  return hour * 60 + minute;
}

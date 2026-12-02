/**
 * **Calendar dates as whole numbers: a day is its count of days from 1970-01-01, a month is `year * 12 + month`
 * (January 0).** Only UTC is ever read, so no time zone and no daylight saving moves a day. The proleptic Gregorian
 * calendar, years 1 to 9999, which is what `YYYY-MM-DD` can write.
 *
 * Not `momentOf` (the date and date-time parser): that one gives an instant, and refuses years before 1000.
 */

const MS = 864e5;
/** 0001-01-01 and 9999-12-31. */
export const FIRST_DAY = -719162;
export const LAST_DAY = 2932896;

/** The day of a year, a month (January 0) and a date. `setUTCFullYear`, since `Date.UTC` reads year 99 as 1999. */
export const dayOf = (year: number, month: number, date: number): number => new Date(0).setUTCFullYear(year, month, date) / MS;

/** `YYYY-MM-DD`. */
export const isoOf = (day: number): string => new Date(day * MS).toISOString().slice(0, 10);

/** The day an ISO date names; `null` for any other value, and for a date that does not exist (it would roll over). */
export const parseDay = (value: unknown): number | null => {
  const found = typeof value === 'string' ? /^(\d{4})-(\d\d)-(\d\d)$/.exec(value) : null;
  if (found === null) return null;
  const day = dayOf(+found[1], +found[2] - 1, +found[3]);
  return day >= FIRST_DAY && isoOf(day) === value ? day : null;
};

/** The month a day is in. */
export const monthOf = (day: number): number => {
  const date = new Date(day * MS);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};

/** The date within its month, 1 to 31. */
export const dateOf = (day: number): number => new Date(day * MS).getUTCDate();

/** A month's first day. */
export const monthStart = (month: number): number => dayOf(Math.floor(month / 12), month % 12, 1);

/** The given date in a month, or the month's last when it is shorter: the 31st in February is the 28th or 29th. */
export const dayIn = (month: number, date: number): number => Math.min(monthStart(month) + date, monthStart(month + 1)) - 1;

/** The day of the week, Sunday 0. */
export const weekdayOf = (day: number): number => (((day + 4) % 7) + 7) % 7;

/** The week's shape in a language: its first day and its weekend, Sunday 0. */
export type Week = { first: number; weekend: readonly number[] };

type WeekInfo = { firstDay: number; weekend: number[] };
type WeekLocale = Intl.Locale & { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo };

/**
 * The regions whose week starts on Sunday and on Saturday, for an engine with no week info in `Intl.Locale` (it became
 * Baseline in July 2026). Every two-letter region Node 26.13 names was asked; what it says of the Maldives (Friday) and of
 * two retired codes is left out.
 */
const SUNDAY = 'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW';
const SATURDAY = 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY';

/** The week in `language`; the reader's own when it is `undefined`. Without week info the weekend is Saturday and Sunday. */
export const weekIn = (language: string | undefined): Week => {
  const locale = new Intl.Locale(language ?? new Intl.DateTimeFormat().resolvedOptions().locale) as WeekLocale;
  const info = locale.getWeekInfo?.() ?? locale.weekInfo;
  if (info) return { first: info.firstDay % 7, weekend: info.weekend.map((day) => day % 7) };
  const region = locale.maximize().region ?? '';
  return { first: region && SUNDAY.includes(region) ? 0 : region && SATURDAY.includes(region) ? 6 : 1, weekend: [6, 0] };
};

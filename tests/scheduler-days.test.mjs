/**
 * **The scheduler's arithmetic, with no DOM**: what each view shows and steps to, and `daysOf`, from an array of events to the days the markup has.
 * The sources are read, so no build decides.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isoOf, parseDay, weekdayOf } from '../packages/components-utils/src/date-math.ts';
import { registerHooks } from 'node:module';

/** The sources name components-utils by its package, whose build this file does not wait for. */
registerHooks({
  resolve: (specifier, context, next) => (specifier === '@verajs/components-utils' ? next(new URL('../packages/components-utils/src/date-math.ts', import.meta.url).href, context) : next(specifier, context)),
});
const { AGENDA, MONTH, weekStart } = await import('../packages/components/scheduler/src/scheduler/views.ts');
const { daysBetween, daysOf } = await import('../packages/components/scheduler/src/scheduler/days-of.ts');

const rules = (first) => ({ first, language: 'en', hours: ['08:00', '18:00'] });
const day = (text) => parseDay(text);
const shown = (view, date, first) => view.range(day(date), rules(first)).map(isoOf);

test('a month is whole weeks: four, five and six of them, by the first day of the week', () => {
  assert.deepEqual(shown(MONTH, '2026-12-03', 0), ['2026-11-29', '2027-01-02']);
  assert.deepEqual(shown(MONTH, '2026-12-03', 1), ['2026-11-30', '2027-01-03']);
  assert.deepEqual(shown(MONTH, '2026-02-10', 0), ['2026-02-01', '2026-02-28'], 'four weeks');
  assert.deepEqual(shown(MONTH, '2026-08-01', 0), ['2026-07-26', '2026-09-05'], 'six weeks');
});

test('every month of forty years, by every first day: it begins with it, is whole weeks, and holds the month', () => {
  let read = 0;
  for (let month = 0; month < 480; month++)
    for (let first = 0; first < 7; first++) {
      const date = `${2000 + Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}-15`;
      const [from, to] = MONTH.range(day(date), rules(first));
      const [begins, ends] = AGENDA.range(day(date), rules(first));
      assert.ok(weekdayOf(from) === first && (to - from + 1) % 7 === 0 && from <= begins && begins - from < 7 && to >= ends && to - ends < 7, `${date} ${first}`);
      read++;
    }
  assert.equal(read, 3360);
});

test('a step is a month, and a date the next one has not is its last', () => {
  assert.deepEqual([1, 2, -11, 12].map((by) => isoOf(MONTH.step(day('2027-01-31'), by, rules(0)))), ['2027-02-28', '2027-03-31', '2026-02-28', '2028-01-31']);
  assert.deepEqual([MONTH, AGENDA].map((view) => view.label(day('2026-12-03'), rules(0))), ['December 2026', 'December 2026']);
  assert.equal(isoOf(weekStart(day('2026-12-03'), rules(1))), '2026-11-30');
});

test('daysOf: the days that hold something, in order, whole days first and then by time', () => {
  const at = (start, end) => ({ start, ...(end === undefined ? {} : { end }) });
  const days = daysOf([at('2026-12-04T10:00'), at('2026-12-03T14:00', '2026-12-03T15:30'), at('2026-12-03T09:00'), at('2026-12-03')], { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(days.map(({ day, events }) => [day, events.map(({ start, end }) => [start, end])]), [['2026-12-03', [[null, null], ['09:00', null], ['14:00', '15:30']]], ['2026-12-04', [['10:00', null]]]]);
});

test('daysOf: an event over several days stands once, in the day it began, also before the range; one outside it is left out', () => {
  const events = [
    { start: '2026-11-29', end: '2026-12-02' },
    { start: '2026-12-31T22:00', end: '2027-01-01T01:00' },
    { start: '2026-11-01', end: '2026-11-30' },
    { start: '2027-01-01' },
  ];
  assert.deepEqual(daysOf(events, { from: '2026-12-01', to: '2026-12-31' }).map(({ day, events: [{ event, start, end }] }) => [day, events.indexOf(event), start, end]), [['2026-11-29', 0, null, '2026-12-02'], ['2026-12-31', 1, '22:00', '2027-01-01T01:00']]);
});

test('daysOf: an instant is read in the zone given, and a wall time in none (CONTROL: the zones differ)', () => {
  const read = (timeZone) => daysOf([{ start: '2026-12-03T23:30:00Z' }, { start: '2026-12-03T23:30' }, { start: '2026-12-03' }], { from: '2026-12-01', to: '2026-12-31', timeZone }).map(({ day, events }) => [day, events.map(({ start }) => start)]);
  assert.deepEqual(read('UTC'), [['2026-12-03', [null, '23:30', '23:30']]]);
  assert.deepEqual(read('Asia/Tokyo'), [['2026-12-03', [null, '23:30']], ['2026-12-04', ['08:30']]]);
  assert.deepEqual(read('America/Los_Angeles'), [['2026-12-03', [null, '15:30', '23:30']]]);
});

test('daysOf: midnight is 00:00, and a text that names no date is told at once', () => {
  assert.equal(daysOf([{ start: '2026-12-03T00:00:00Z' }], { from: '2026-12-01', to: '2026-12-31', timeZone: 'UTC' })[0].events[0].start, '00:00');
  assert.throws(() => daysOf([{ start: '2026-01-01' }, { start: '2026-01-01', end: 'soon' }], { from: '2026-01-01', to: '2026-12-31' }), /event 1 \(from 0\) has "soon"/);
  for (const start of ['', '2026-02-30', '2026-12-03T24:00', '3 December', '2026-13-01T00:00Z']) assert.throws(() => daysOf([{ start }], { from: '2026-01-01', to: '2026-12-31' }), /^RangeError: \[vera\] scheduler/, start);
});

test('daysOf: an end at midnight is 24:00 of the day before, and reaches no later day', () => {
  const read = (start, end, from = '2026-12-01') => daysOf([{ start, end }], { from, to: '2026-12-31' }).flatMap(({ events }) => events.map((each) => each.end));
  assert.deepEqual(read('2026-12-03T22:00', '2026-12-04T00:00'), ['24:00']);
  assert.deepEqual(read('2026-12-03T22:00', '2026-12-06T00:00'), ['2026-12-05T24:00']);
  assert.deepEqual(read('2026-12-03T22:00', '2026-12-04T00:00', '2026-12-04'), [], 'not in a range that begins with the next day');
  assert.deepEqual(read('2026-12-03T22:00', '2026-12-04T00:01', '2026-12-04'), ['2026-12-04T00:01'], 'CONTROL: a minute later it is');
  assert.deepEqual(read('2026-12-03T00:00', '2026-12-03T00:00'), ['00:00'], 'no length at all, as it was given');
});

test('daysOf: 24:00 as an end, which is how the element gives it, comes back the same; as a start it is refused', () => {
  const read = (start, end) => daysOf([{ start, end }], { from: '2026-12-01', to: '2026-12-31' })[0].events[0].end;
  assert.deepEqual([read('2026-12-04T22:00', '2026-12-04T24:00'), read('2026-12-03T22:00', '2026-12-04T24:00')], ['24:00', '2026-12-04T24:00']);
  for (const event of [{ start: '2026-12-04T24:00' }, { start: '2026-12-04T22:00', end: '2026-12-04T24:01' }, { start: '2026-12-04T22:00', end: '2026-12-04T24:00:30' }]) assert.throws(() => daysOf([event], { from: '2026-12-01', to: '2026-12-31' }), RangeError, JSON.stringify(event));
});

test('daysOf: a whole day with a time at its end has none; an end before the start is left for the element to tell', () => {
  const read = (start, end) => daysOf([{ start, end }], { from: '2026-12-01', to: '2026-12-31' }).map(({ day, events: [each] }) => [day, each.start, each.end]);
  assert.deepEqual(read('2026-12-03', '2026-12-03T10:00'), [['2026-12-03', null, null]]);
  assert.deepEqual(read('2026-12-03', '2026-12-05T10:00'), [['2026-12-03', null, '2026-12-05']]);
  assert.deepEqual(read('2026-12-03', '2026-12-04T00:00'), [['2026-12-03', null, null]]);
  assert.deepEqual(read('2026-12-03T10:00', '2026-12-02T09:00'), [['2026-12-03', '10:00', '2026-12-02T09:00']]);
});

test('daysOf: the day the clocks change, and one instant from the far east to the far west', () => {
  const read = (start, timeZone) => daysOf([{ start }], { from: '2026-01-01', to: '2026-12-31', timeZone }).map(({ day, events: [each] }) => `${day} ${each.start}`)[0];
  assert.deepEqual(['2026-03-08T09:30Z', '2026-03-08T10:30Z'].map((at) => read(at, 'America/Los_Angeles')), ['2026-03-08 01:30', '2026-03-08 03:30'], 'an hour later is two on the wall');
  assert.deepEqual(['2026-11-01T08:30Z', '2026-11-01T09:30Z'].map((at) => read(at, 'America/Los_Angeles')), ['2026-11-01 01:30', '2026-11-01 01:30'], 'and here none');
  assert.deepEqual(['Pacific/Kiritimati', 'UTC', 'Pacific/Pago_Pago'].map((zone) => read('2026-06-15T10:30:00+00:00', zone)), ['2026-06-16 00:30', '2026-06-15 10:30', '2026-06-14 23:30']);
});

test('a span: whole days have none; no end, an end before the start and a short one are half an hour; over midnight it is on until 24:00', async () => {
  const { minutesOf, spanOf, timeOf } = await import('../packages/components/scheduler/src/scheduler/hours.ts');
  const spans = [[undefined, '2026-12-05'], ['09:00', '10:30'], ['09:00'], ['09:00', '08:00'], ['09:00', '09:05'], ['22:00', '2026-12-04T01:00'], ['22:00', '24:00'], ['23:50'], ['9:00']];
  assert.deepEqual(spans.map(([start, end]) => spanOf(start, end)), [null, [540, 630], [540, 570], [540, 570], [540, 570], [1320, 1440], [1320, 1440], [1410, 1440], null]);
  assert.deepEqual(['24:00', '24:01', '25:00', '00:00', ''].map(minutesOf), [1440, null, null, 0, null]);
  assert.deepEqual([0, 570, 1440].map(timeOf), ['00:00', '09:30', '24:00']);
});

test('the columns: those that overlap, also by way of another, share the width; one that begins as another ends does not', async () => {
  const { columnsOf } = await import('../packages/components/scheduler/src/scheduler/hours.ts');
  const of = (...spans) => columnsOf(spans).map(({ column, columns }) => `${column}/${columns}`).join(' ');
  assert.equal(of([0, 60], [60, 120]), '0/1 0/1');
  assert.equal(of([0, 60], [30, 90], [60, 120]), '0/2 1/2 0/2');
  assert.equal(of([30, 60], [0, 90], [0, 30]), '1/2 0/2 1/2', 'given in any order, answered in that order');
  assert.equal(of([0, 100], [0, 100], [0, 100], [200, 300]), '0/3 1/3 2/3 0/1');
  assert.equal(of(), '');
});

test('five hundred days of random events: no two in one column of a group overlap, and each has a column there is', async () => {
  const { columnsOf } = await import('../packages/components/scheduler/src/scheduler/hours.ts');
  let seed = 7;
  const random = (top) => (seed = (seed * 48271) % 2147483647) % top;
  let pairs = 0;
  for (let round = 0; round < 500; round++) {
    const spans = Array.from({ length: 2 + random(9) }, () => {
      const from = random(46) * 30;
      return [from, Math.min(1440, from + 30 + random(6) * 30)];
    });
    const placed = columnsOf(spans);
    spans.forEach(([from, to], i) => {
      assert.ok(placed[i].column < placed[i].columns);
      for (let j = 0; j < i; j++)
        if (spans[j][0] < to && from < spans[j][1]) {
          pairs++;
          assert.ok(placed[i].column !== placed[j].column && placed[i].columns === placed[j].columns, JSON.stringify(spans));
        }
    });
  }
  assert.ok(pairs > 1000, `CONTROL: ${pairs} pairs overlapped`);
});

test('daysBetween has both ends', () => {
  assert.deepEqual(daysBetween(day('2026-12-30'), day('2027-01-01')), ['2026-12-30', '2026-12-31', '2027-01-01']);
});

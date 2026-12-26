import { describe, expect, it } from '@jest/globals';

import {
  formatSlot,
  isSlotActive,
  nextSlotBoundary,
  orderForNow,
  toggleDay,
  type LineupSlot,
} from './lineupSlots';

const MON = 1 << 1;
const FRI = 1 << 5;
const SAT = 1 << 6;
const slot = (days: number, startMinute: number, endMinute: number): LineupSlot => ({
  id: 's',
  days,
  startMinute,
  endMinute,
});
// 2026-12-28 is a Monday; months are 0-based
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

describe('Prime Time', () => {
  it('runs from the start minute up to, not including, the end minute', () => {
    const lunch = slot(MON, 11 * 60, 13 * 60);
    expect(isSlotActive(lunch, at(28, 10, 59))).toBe(false);
    expect(isSlotActive(lunch, at(28, 11))).toBe(true);
    expect(isSlotActive(lunch, at(28, 12, 59))).toBe(true);
    expect(isSlotActive(lunch, at(28, 13))).toBe(false);
    expect(isSlotActive(lunch, at(29, 12))).toBe(false);
  });

  it('runs past midnight into the next day only', () => {
    const late = slot(FRI, 22 * 60, 2 * 60);
    expect(isSlotActive(late, at(25, 23))).toBe(true); // Friday night
    expect(isSlotActive(late, at(26, 1, 59))).toBe(true); // early Saturday
    expect(isSlotActive(late, at(26, 2))).toBe(false);
    expect(isSlotActive(late, at(25, 1))).toBe(false); // early Friday
    expect(isSlotActive(late, at(26, 23))).toBe(false); // Saturday night
  });

  it('wraps from Saturday night to Sunday morning', () => {
    expect(isSlotActive(slot(SAT, 23 * 60, 60), at(27, 0, 30))).toBe(true);
  });

  it('ends at midnight, and treats equal times as 24 hours', () => {
    expect(isSlotActive(slot(MON, 20 * 60, 0), at(28, 23, 59))).toBe(true);
    expect(isSlotActive(slot(MON, 20 * 60, 0), at(29, 0))).toBe(false);
    expect(isSlotActive(slot(MON, 0, 0), at(28, 15))).toBe(true);
    expect(isSlotActive(slot(MON, 0, 0), at(29, 0))).toBe(false);
  });

  it('moves active Lineups to the top and keeps the default order otherwise', () => {
    const lunch = [slot(MON, 11 * 60, 13 * 60)];
    const list = [
      { id: 'a', slots: [] },
      { id: 'b', slots: lunch },
      { id: 'c', slots: [] },
      { id: 'd', slots: lunch },
    ];
    const order = (now: Date) => orderForNow(list, now).map((lineup) => lineup.id);
    expect(order(at(28, 12))).toEqual(['b', 'd', 'a', 'c']);
    expect(order(at(28, 14))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('finds the next time the order can change', () => {
    const slots = [slot(MON, 11 * 60, 13 * 60)];
    expect(nextSlotBoundary([], at(28, 9))).toBeNull();
    expect(nextSlotBoundary(slots, at(28, 9))).toEqual(at(28, 11));
    expect(nextSlotBoundary(slots, at(28, 11))).toEqual(at(28, 13));
    expect(nextSlotBoundary(slots, at(28, 13))).toEqual(at(29, 11));
    // Over the end of the year
    expect(nextSlotBoundary(slots, at(31, 20))).toEqual(new Date(2027, 0, 1, 11));
  });

  it('describes a slot', () => {
    expect(formatSlot(slot(MON, 11 * 60, 13 * 60 + 5))).toBe('Mon, 11 AM – 1:05 PM');
    expect(formatSlot(slot(0b0111110, 0, 12 * 60))).toBe('Weekdays, 12 AM – 12 PM');
    expect(formatSlot(slot(toggleDay(MON, 1), 0, 60))).toContain('No days');
  });
});

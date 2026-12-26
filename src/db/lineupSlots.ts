//~ -----------------------------------------------
//~ Prime Time rules (pure, no database).  All times are the device's local time.
//~ -----------------------------------------------
export type LineupSlot = {
  id: string;
  // Bitmask, bit 0 = Sunday ... bit 6 = Saturday
  days: number;
  // Minutes from local midnight.  endMinute is exclusive.
  startMinute: number;
  endMinute: number;
};

export const MINUTES_PER_DAY = 24 * 60;
export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const EVERY_DAY = 0b1111111;
const WEEKDAYS = 0b0111110;
const WEEKEND = 0b1000001;

export const hasDay = (days: number, day: number) => (days & (1 << day)) !== 0;
export const toggleDay = (days: number, day: number) => days ^ (1 << day);

const minuteOfDay = (date: Date) => date.getHours() * 60 + date.getMinutes();

//~ A slot whose end is at or before its start runs past midnight; the hours after
//~ midnight belong to the day it started on.  Equal start and end is a full 24 hours.
export const isSlotActive = (slot: LineupSlot, now: Date): boolean => {
  const minute = minuteOfDay(now);
  const today = now.getDay();
  if (slot.startMinute < slot.endMinute) {
    return hasDay(slot.days, today) && minute >= slot.startMinute && minute < slot.endMinute;
  }
  const yesterday = (today + 6) % 7;
  return (
    (hasDay(slot.days, today) && minute >= slot.startMinute) ||
    (hasDay(slot.days, yesterday) && minute < slot.endMinute)
  );
};

//~ Lineups in Prime Time go first; both groups keep the order they came in.
export const orderForNow = <T extends { slots: LineupSlot[] }>(
  lineups: T[],
  now: Date
): (T & { activeSlot: LineupSlot | null })[] => {
  const withSlot = lineups.map((lineup) => ({
    ...lineup,
    activeSlot: lineup.slots.find((slot) => isSlotActive(slot, now)) ?? null,
  }));
  return [
    ...withSlot.filter((lineup) => lineup.activeSlot),
    ...withSlot.filter((lineup) => !lineup.activeSlot),
  ];
};

//~ The next moment any slot could start or end, whatever its days.  Used to know
//~ when to work the order out again.
export const nextSlotBoundary = (slots: LineupSlot[], now: Date): Date | null => {
  if (slots.length === 0) return null;
  const times = slots
    .flatMap((slot) => [slot.startMinute, slot.endMinute])
    .flatMap((minute) =>
      [0, 1].map((addDays) =>
        // The Date constructor handles month ends and daylight saving changes
        new Date(now.getFullYear(), now.getMonth(), now.getDate() + addDays, 0, minute).getTime()
      )
    )
    .filter((time) => time > now.getTime());
  return new Date(Math.min(...times));
};

//# -------------------------------------------------
//# Labels
//# -------------------------------------------------
//~ 660 -> "11 AM", 675 -> "11:15 AM"
export const formatMinute = (minute: number): string => {
  const inDay = minute % MINUTES_PER_DAY;
  const hour = Math.floor(inDay / 60);
  const minutes = inDay % 60;
  const time = `${hour % 12 || 12}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}`;
  return `${time} ${hour < 12 ? 'AM' : 'PM'}`;
};

export const formatDays = (days: number): string => {
  if (days === EVERY_DAY) return 'Every day';
  if (days === WEEKDAYS) return 'Weekdays';
  if (days === WEEKEND) return 'Weekends';
  return DAY_LABELS.filter((_, day) => hasDay(days, day)).join(', ') || 'No days';
};

export const formatSlot = (slot: LineupSlot): string =>
  slot.startMinute === slot.endMinute
    ? `${formatDays(slot.days)}, 24 hours from ${formatMinute(slot.startMinute)}`
    : `${formatDays(slot.days)}, ${formatMinute(slot.startMinute)} – ${formatMinute(slot.endMinute)}`;

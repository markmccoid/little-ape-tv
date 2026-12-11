import { describe, expect, it } from '@jest/globals';

import {
  isDueForNotifyCheck,
  isFinishedStatus,
  nextCheckOffset,
  notificationFireEpoch,
  planEpisodeNotification,
  seasonEpisodeLabel,
  selectNotifyOffShows,
  selectShowsDueForNotifyCheck,
  selectShowsDueForProviderCheck,
  markProvidersChecked,
  setNotify,
  updateNotifyFields,
  type NotifyCandidate,
} from './notifications';
import { insertShow, selectShow } from './shows';
import { createTestDb } from './testing/createTestDb';

const DAY = 86400;
const NOW = 1_700_000_000;
const show = (overrides: Partial<NotifyCandidate> = {}): NotifyCandidate => ({
  id: '1',
  name: 'Andor',
  showStatus: 'Returning Series',
  trackAndNotify: true,
  nextAirDate: null,
  dateLastNotified: null,
  nextNotifyOffset: null,
  dateLastNotifyChecked: null,
  lastNotifySeasonEpisode: null,
  ...overrides,
});

describe('isDueForNotifyCheck', () => {
  it('skips ended, canceled and unknown-status shows', () => {
    expect(isDueForNotifyCheck(show({ showStatus: 'Ended' }), NOW)).toBe(false);
    expect(isDueForNotifyCheck(show({ showStatus: 'Canceled' }), NOW)).toBe(false);
    expect(isDueForNotifyCheck(show({ showStatus: null }), NOW)).toBe(false);
  });

  it('skips shows with Notify off', () => {
    expect(isDueForNotifyCheck(show({ trackAndNotify: false }), NOW)).toBe(false);
  });

  it('checks never-checked shows straight away', () => {
    expect(isDueForNotifyCheck(show(), NOW)).toBe(true);
  });

  it('waits the offset in days (default 1) after the last check', () => {
    expect(isDueForNotifyCheck(show({ dateLastNotifyChecked: NOW - DAY }), NOW)).toBe(true);
    expect(isDueForNotifyCheck(show({ dateLastNotifyChecked: NOW - DAY + 1 }), NOW)).toBe(false);
    const weekly = { dateLastNotifyChecked: NOW - 6 * DAY, nextNotifyOffset: 7 };
    expect(isDueForNotifyCheck(show(weekly), NOW)).toBe(false);
    expect(
      isDueForNotifyCheck(show({ ...weekly, dateLastNotifyChecked: NOW - 7 * DAY }), NOW)
    ).toBe(true);
  });
});

describe('selectShowsDueForProviderCheck', () => {
  it('returns shows never checked or last checked 10+ days ago', () => {
    const db = createTestDb().db;
    insertShow(db, { id: 'never', name: 'A' });
    insertShow(db, { id: 'old', name: 'B' });
    insertShow(db, { id: 'recent', name: 'C' });
    markProvidersChecked(db, 'old', NOW - 10 * DAY);
    markProvidersChecked(db, 'recent', NOW - 9 * DAY);
    expect(selectShowsDueForProviderCheck(db, NOW).sort()).toEqual(['never', 'old']);
  });
});

// Local midnight, like formatEpoch, so day math matches the app
const midnight = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime() / 1000;
const TODAY = midnight(2026, 10, 23);
const at = (dayEpoch: number, hour: number, minute = 0) => {
  const date = new Date(dayEpoch * 1000);
  date.setHours(hour, minute, 0, 0);
  return date.getTime() / 1000;
};
const FOUR_PM = { hour: 16, minute: 0 };

describe('isFinishedStatus', () => {
  it('is true only for Ended and Canceled', () => {
    expect(isFinishedStatus('Ended')).toBe(true);
    expect(isFinishedStatus('Canceled')).toBe(true);
    expect(isFinishedStatus('Returning Series')).toBe(false);
    expect(isFinishedStatus(undefined)).toBe(false);
  });
});

describe('selectShowsDueForNotifyCheck', () => {
  it('orders known air dates soonest, then never checked, then oldest check, up to the limit', () => {
    const db = createTestDb().db;
    for (const id of ['late', 'soon', 'never', 'old', 'older', 'ended', 'off']) {
      insertShow(db, { id, name: id, showStatus: id === 'ended' ? 'Ended' : 'Returning Series' });
    }
    updateNotifyFields(db, 'late', { nextAirDate: NOW + 20 * DAY });
    updateNotifyFields(db, 'soon', { nextAirDate: NOW + 2 * DAY });
    updateNotifyFields(db, 'old', { dateLastNotifyChecked: NOW - 3 * DAY });
    updateNotifyFields(db, 'older', { dateLastNotifyChecked: NOW - 5 * DAY });
    setNotify(db, 'off', false);

    const ids = (limit: number) => selectShowsDueForNotifyCheck(db, NOW, limit).map((s) => s.id);
    expect(ids(10)).toEqual(['soon', 'late', 'never', 'older', 'old']);
    expect(ids(3)).toEqual(['soon', 'late', 'never']);
  });
});

describe('nextCheckOffset', () => {
  it('waits 3 days with no air date', () => {
    expect(nextCheckOffset(null, TODAY)).toBe(3);
  });

  it('checks daily within 2 days of airing', () => {
    expect(nextCheckOffset(TODAY, TODAY)).toBe(1);
    expect(nextCheckOffset(TODAY + 2 * DAY, TODAY)).toBe(1);
  });

  it('waits until 2 days before airing, at most a week', () => {
    expect(nextCheckOffset(TODAY + 5 * DAY, TODAY)).toBe(3);
    expect(nextCheckOffset(TODAY + 9 * DAY, TODAY)).toBe(7);
    expect(nextCheckOffset(TODAY + 70 * DAY, TODAY)).toBe(7);
  });
});

describe('seasonEpisodeLabel', () => {
  it('labels one episode or a same-day run', () => {
    expect(seasonEpisodeLabel(2, [5])).toBe('S2E5');
    expect(seasonEpisodeLabel(2, [3, 1, 8])).toBe('S2E1-E8');
  });
});

describe('notificationFireEpoch', () => {
  it('fires on the air date at the notification time', () => {
    const air = midnight(2026, 10, 30);
    expect(notificationFireEpoch(air, FOUR_PM, at(TODAY, 10))).toBe(at(air, 16));
  });

  it('fires now (null) when that time has passed', () => {
    expect(notificationFireEpoch(TODAY, FOUR_PM, at(TODAY, 17))).toBeNull();
  });
});

describe('planEpisodeNotification', () => {
  const plan = (
    overrides: Partial<Parameters<typeof planEpisodeNotification>[0]> = {},
    stored: Partial<NotifyCandidate> = {}
  ) =>
    planEpisodeNotification({
      show: { lastNotifySeasonEpisode: null, dateLastNotified: null, ...stored },
      airDateEpoch: TODAY + 7 * DAY,
      label: 'S1E2',
      todayEpoch: TODAY,
      currentEpoch: at(TODAY, 10),
      notifyTime: FOUR_PM,
      ...overrides,
    });

  it('schedules an episode inside the 14-day window', () => {
    expect(plan()).toEqual({
      action: 'schedule',
      label: 'S1E2',
      fireEpoch: at(TODAY + 7 * DAY, 16),
    });
  });

  it('does not schedule past the window, or without a date', () => {
    expect(plan({ airDateEpoch: TODAY + 15 * DAY })).toEqual({ action: 'keep' });
    expect(plan({ airDateEpoch: null })).toEqual({ action: 'keep' });
  });

  it('keeps a pending notification for the same episode and moment', () => {
    const stored = { lastNotifySeasonEpisode: 'S1E2', dateLastNotified: at(TODAY + 7 * DAY, 16) };
    expect(plan({}, stored)).toEqual({ action: 'keep' });
  });

  it('reschedules when the air date moves', () => {
    const stored = { lastNotifySeasonEpisode: 'S1E2', dateLastNotified: at(TODAY + 7 * DAY, 16) };
    expect(plan({ airDateEpoch: TODAY + 3 * DAY }, stored)).toEqual({
      action: 'schedule',
      label: 'S1E2',
      fireEpoch: at(TODAY + 3 * DAY, 16),
    });
  });

  it('cancels a pending notification whose date left the window', () => {
    const stored = { lastNotifySeasonEpisode: 'S1E2', dateLastNotified: at(TODAY + 7 * DAY, 16) };
    expect(plan({ airDateEpoch: TODAY + 30 * DAY }, stored)).toEqual({ action: 'cancel' });
    expect(plan({ airDateEpoch: null, label: undefined }, stored)).toEqual({ action: 'cancel' });
  });

  it('does not resend an episode already notified', () => {
    const stored = { lastNotifySeasonEpisode: 'S1E2', dateLastNotified: at(TODAY, 16) };
    expect(plan({ airDateEpoch: TODAY, currentEpoch: at(TODAY, 18) }, stored)).toEqual({
      action: 'keep',
    });
  });

  it('notifies now when the episode is found after the notification time on air day', () => {
    expect(plan({ airDateEpoch: TODAY, currentEpoch: at(TODAY, 18) })).toEqual({
      action: 'schedule',
      label: 'S1E2',
      fireEpoch: null,
    });
  });
});

describe('setNotify', () => {
  it('turning off forgets the scheduled notification and lists the show', () => {
    const db = createTestDb().db;
    insertShow(db, { id: '1', name: 'Andor' });
    insertShow(db, { id: '2', name: 'Bluey' });
    updateNotifyFields(db, '1', {
      lastNotifySeasonEpisode: 'S1E2',
      dateLastNotified: NOW + DAY,
      dateLastNotifyChecked: NOW,
      nextNotifyOffset: 7,
    });
    setNotify(db, '1', false);
    expect(selectShow(db, '1')).toMatchObject({
      trackAndNotify: false,
      lastNotifySeasonEpisode: null,
      dateLastNotified: null,
      dateLastNotifyChecked: null,
    });
    expect(selectNotifyOffShows(db)).toEqual([{ id: '1', name: 'Andor' }]);

    setNotify(db, '1', true);
    expect(selectNotifyOffShows(db)).toEqual([]);
  });
});

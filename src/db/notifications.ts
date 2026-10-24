import { desc, eq, sql } from 'drizzle-orm';

import { notificationHistory, shows, showWatchProviders } from './schema';
import type { Db } from './types';

//~ -----------------------------------------------
//~ Background notification bookkeeping on Saved Shows, and the notification
//~ history (the LAST notification check/send for each show).
//~ -----------------------------------------------
const DAY_SECONDS = 86400;

//~ Episode Notifications are only scheduled for air dates this many days out
export const SCHEDULE_WINDOW_DAYS = 14;
//~ Inside this many days of the air date a show is checked daily
const CLOSE_TO_AIR_DAYS = 2;
//~ Longest wait between checks for a show with a known air date
const MAX_CHECK_OFFSET_DAYS = 7;
//~ Wait between checks for a show with no air date
const NO_DATE_CHECK_OFFSET_DAYS = 3;

export type NotifyCandidate = Pick<
  typeof shows.$inferSelect,
  | 'id'
  | 'name'
  | 'showStatus'
  | 'trackAndNotify'
  | 'nextAirDate'
  | 'nextNotifyOffset'
  | 'dateLastNotifyChecked'
  | 'dateLastNotified'
  | 'lastNotifySeasonEpisode'
>;

export const selectNotifyCandidates = (db: Db): NotifyCandidate[] =>
  db
    .select({
      id: shows.id,
      name: shows.name,
      showStatus: shows.showStatus,
      trackAndNotify: shows.trackAndNotify,
      nextAirDate: shows.nextAirDate,
      nextNotifyOffset: shows.nextNotifyOffset,
      dateLastNotifyChecked: shows.dateLastNotifyChecked,
      dateLastNotified: shows.dateLastNotified,
      lastNotifySeasonEpisode: shows.lastNotifySeasonEpisode,
    })
    .from(shows)
    .all();

//~ An Ended or Canceled show has no new episodes to notify about
export const isFinishedStatus = (status: string | null | undefined) => {
  const lower = status?.toLowerCase();
  return lower === 'ended' || lower === 'canceled';
};

//~ Ended and Canceled shows, and shows with Notify off, get no Notification Checks
export const isNotifyEligible = (show: Pick<NotifyCandidate, 'showStatus' | 'trackAndNotify'>) =>
  !!show.trackAndNotify && !!show.showStatus && !isFinishedStatus(show.showStatus);

//~ A show is due for a check when it is eligible and its last check plus its
//~ offset (days) has passed.  Never-checked shows are always due.
export const isDueForNotifyCheck = (show: NotifyCandidate, currentEpoch: number) => {
  if (!isNotifyEligible(show)) return false;
  const offsetDays =
    !show.nextNotifyOffset || show.nextNotifyOffset <= 0 ? 1 : show.nextNotifyOffset;
  const nextCheck = !show.dateLastNotifyChecked
    ? currentEpoch - DAY_SECONDS
    : show.dateLastNotifyChecked + offsetDays * DAY_SECONDS;
  return nextCheck <= currentEpoch;
};

//~ Most urgent first: known air date soonest, then never checked, then the
//~ longest since checked.  At most `limit` shows.
export const selectShowsDueForNotifyCheck = (db: Db, currentEpoch: number, limit: number) => {
  const rank = (show: NotifyCandidate) =>
    show.nextAirDate ? 0 : show.dateLastNotifyChecked ? 2 : 1;
  return selectNotifyCandidates(db)
    .filter((show) => isDueForNotifyCheck(show, currentEpoch))
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (a.nextAirDate ?? 0) - (b.nextAirDate ?? 0) ||
        (a.dateLastNotifyChecked ?? 0) - (b.dateLastNotifyChecked ?? 0)
    )
    .slice(0, limit);
};

//~ Whole days from today (midnight) to the air date (midnight)
export const daysUntil = (airDateEpoch: number, todayEpoch: number) =>
  Math.round((airDateEpoch - todayEpoch) / DAY_SECONDS);

//~ Days until a show's next Notification Check:
//~ no air date -> 3, within 2 days of airing -> daily, otherwise up to a week
//~ but never past the start of the daily checks.
export const nextCheckOffset = (airDateEpoch: number | null | undefined, todayEpoch: number) => {
  if (!airDateEpoch) return NO_DATE_CHECK_OFFSET_DAYS;
  const days = daysUntil(airDateEpoch, todayEpoch);
  return Math.min(MAX_CHECK_OFFSET_DAYS, Math.max(1, days - CLOSE_TO_AIR_DAYS));
};

//~ "S2E5", or "S2E1-E8" when several episodes air the same day
export const seasonEpisodeLabel = (season: number, episodes: number[]) => {
  const sorted = [...episodes].sort((a, b) => a - b);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  return first === last ? `S${season}E${first}` : `S${season}E${first}-E${last}`;
};

//~ When an Episode Notification for an air date fires: the air date at the
//~ notification time, or now (null) when that moment has already passed.
export const notificationFireEpoch = (
  airDateEpoch: number,
  notifyTime: { hour: number; minute: number },
  currentEpoch: number
) => {
  const fire = new Date(airDateEpoch * 1000);
  fire.setHours(notifyTime.hour, notifyTime.minute, 0, 0);
  const fireEpoch = Math.floor(fire.getTime() / 1000);
  return fireEpoch > currentEpoch ? fireEpoch : null;
};

//~ What a Notification Check should do with the show's Episode Notification
export type NotificationPlan =
  | { action: 'keep' }
  | { action: 'cancel' }
  | { action: 'schedule'; label: string; fireEpoch: number | null };

export const planEpisodeNotification = ({
  show,
  airDateEpoch,
  label,
  todayEpoch,
  currentEpoch,
  notifyTime,
}: {
  show: Pick<NotifyCandidate, 'lastNotifySeasonEpisode' | 'dateLastNotified'>;
  airDateEpoch: number | null | undefined;
  label: string | undefined;
  todayEpoch: number;
  currentEpoch: number;
  notifyTime: { hour: number; minute: number };
}): NotificationPlan => {
  const hasPending = !!show.dateLastNotified && show.dateLastNotified > currentEpoch;
  const inWindow =
    !!airDateEpoch && !!label && daysUntil(airDateEpoch, todayEpoch) <= SCHEDULE_WINDOW_DAYS;
  if (!inWindow) return hasPending ? { action: 'cancel' } : { action: 'keep' };

  const fireEpoch = notificationFireEpoch(airDateEpoch, notifyTime, currentEpoch);
  if (show.lastNotifySeasonEpisode === label) {
    // Already sent, or pending for the same moment
    if (!hasPending || show.dateLastNotified === fireEpoch) return { action: 'keep' };
  }
  return { action: 'schedule', label, fireEpoch };
};

export type NotifyFields = Partial<
  Pick<
    typeof shows.$inferInsert,
    | 'showStatus'
    | 'nextAirDate'
    | 'nextNotifyOffset'
    | 'dateLastNotifyChecked'
    | 'dateLastNotified'
    | 'lastNotifySeasonEpisode'
    | 'trackAndNotify'
  >
>;
export const updateNotifyFields = (db: Db, showId: string, fields: NotifyFields) => {
  if (Object.keys(fields).length === 0) return;
  db.update(shows).set(fields).where(eq(shows.id, showId)).run();
};

//~ Turn Notify on or off.  Off forgets any scheduled Episode Notification;
//~ on makes the show due for a check straight away.
export const setNotify = (db: Db, showId: string, notify: boolean) => {
  updateNotifyFields(db, showId, {
    trackAndNotify: notify,
    dateLastNotifyChecked: null,
    nextNotifyOffset: null,
    ...(notify ? {} : { dateLastNotified: null, lastNotifySeasonEpisode: null }),
  });
};

//~ Saved Shows with Notify off, by name
export const selectNotifyOffShows = (db: Db) =>
  db
    .select({ id: shows.id, name: shows.name })
    .from(shows)
    .where(eq(shows.trackAndNotify, false))
    .orderBy(sql`${shows.name} COLLATE NOCASE`)
    .all();

//~ Start the notification schedule over for every show
export const resetNotifySchedule = (db: Db) => {
  db.update(shows)
    .set({
      lastNotifySeasonEpisode: null,
      dateLastNotified: null,
      dateLastNotifyChecked: null,
      nextNotifyOffset: null,
    })
    .run();
};

//# ------------------------------------------------------
//# Notification history
//# ------------------------------------------------------
export type NotificationHistoryInput = typeof notificationHistory.$inferInsert;
export type NotificationHistoryItem = typeof notificationHistory.$inferSelect & {
  name: string;
  nextNotifyOffset: number | null;
};

export const upsertNotificationHistory = (db: Db, record: NotificationHistoryInput) => {
  const { showId, ...fields } = record;
  db.insert(notificationHistory)
    .values(record)
    .onConflictDoUpdate({
      target: notificationHistory.showId,
      // A record replaces the previous one completely
      set: {
        season: fields.season,
        episode: fields.episode,
        dateSent: fields.dateSent ?? null,
        dateChecked: fields.dateChecked ?? null,
        dateLastNotify: fields.dateLastNotify ?? null,
        text: fields.text,
        otherInfo: fields.otherInfo ?? null,
      },
    })
    .run();
};

export const selectNotificationHistory = (db: Db): NotificationHistoryItem[] =>
  db
    .select({
      showId: notificationHistory.showId,
      season: notificationHistory.season,
      episode: notificationHistory.episode,
      dateSent: notificationHistory.dateSent,
      dateChecked: notificationHistory.dateChecked,
      dateLastNotify: notificationHistory.dateLastNotify,
      text: notificationHistory.text,
      otherInfo: notificationHistory.otherInfo,
      name: shows.name,
      nextNotifyOffset: shows.nextNotifyOffset,
    })
    .from(notificationHistory)
    .innerJoin(shows, eq(shows.id, notificationHistory.showId))
    .orderBy(desc(notificationHistory.dateChecked))
    .all();

export const clearNotificationHistory = (db: Db) => {
  db.delete(notificationHistory).run();
};

//# ------------------------------------------------------
//# Watch Provider refresh bookkeeping
//# ------------------------------------------------------
const PROVIDER_REFRESH_DAYS = 10;

//~ Shows whose Watch Providers were never fetched or are older than PROVIDER_REFRESH_DAYS
export const selectShowsDueForProviderCheck = (db: Db, currentEpoch: number): string[] =>
  db
    .select({ id: shows.id })
    .from(shows)
    .where(
      sql`${shows.streamingUpdatedAt} IS NULL OR ${shows.streamingUpdatedAt} <= ${
        currentEpoch - PROVIDER_REFRESH_DAYS * DAY_SECONDS
      }`
    )
    .all()
    .map((row) => row.id);

export const markProvidersChecked = (db: Db, showId: string, currentEpoch: number) => {
  db.update(shows).set({ streamingUpdatedAt: currentEpoch }).where(eq(shows.id, showId)).run();
};

//~ Testing aid: forget every show's Watch Providers so the next check refetches them all
export const clearWatchProviders = (db: Db) => {
  db.transaction((tx) => {
    tx.delete(showWatchProviders).run();
    tx.update(shows).set({ streamingUpdatedAt: null }).run();
  });
};

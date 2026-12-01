import { eq } from 'drizzle-orm';

import {
  appMeta,
  episodeStates,
  notificationHistory,
  seasonSummaries,
  showGenres,
  shows,
  showTags,
  showWatchProviders,
  tags,
} from '../schema';
import { airDateToEpoch } from '../dates';
import { insertChunked } from '../insertChunked';
import type { Db } from '../types';

//!! -------------------------------------------------------
//!! ONE-TIME import of the Legend State / MMKV data into SQLite.
//!! Throwaway: delete this folder once it has run on every device.
//!! The legacy types are copied here on purpose so this module does not
//!! depend on the old stores, which are being removed.
//!! -------------------------------------------------------

//~ -----------------------------------------------
//~ Legacy (v1) shapes as persisted by Legend State
//~ -----------------------------------------------
type LegacySavedShow = {
  tmdbId: string;
  imdbId?: string;
  tvdbId?: number;
  name: string;
  posterURL?: string;
  backdropURL?: string;
  showStatus?: string;
  allWatched?: boolean;
  avgEpisodeRunTime?: number;
  firstAirDateEpoch?: number;
  nextAirDateEpoch?: number;
  imdbEpisodesURL?: string;
  genres?: string[];
  userRating?: number;
  favorite?: number;
  userTags?: string[];
  trackAndNotify?: boolean;
  dateAddedEpoch?: number;
  dateLastUpdatedEpoch?: number;
  dateLastNotifiedEpoch?: number;
  dateLastNotifyCheckedEpoch?: number;
  lastNotifySeasonEpisode?: string;
  nextNotifyOffset?: number;
  streaming?: { dateUpdatedEpoch?: number; providers?: number[] };
};
type LegacyEpisode = { w?: boolean; d?: boolean; f?: boolean; dw?: number } | null;
// Legend can persist numeric keys as either objects or (sparse) arrays
type LegacyNumberKeyed<T> = Record<string, T> | T[];
type LegacySeasonSummary = { te?: number; tw?: number; td?: number; tf?: number };
type LegacyShowAttributes = {
  summary?: {
    tec?: number;
    asw?: boolean;
    lws?: number;
    gtw?: number;
    nde?: { season?: number; episode?: number; airDate?: string; status?: 's' | 'a' | 'n' };
  } & Record<string, unknown>;
  seasons?: LegacyNumberKeyed<{ episodes?: LegacyNumberKeyed<LegacyEpisode> } | null>;
};
type LegacyTag = { id: string; name: string; position: number };
type LegacyNotificationRecord = {
  season: number;
  episode: number;
  dateSent?: number;
  dateChecked?: number;
  dateLastNotify?: number;
  text?: string;
  otherInfo?: string;
};

export type LegacyData = {
  savedShows?: {
    shows?: Record<string, LegacySavedShow>;
    showAttributes?: Record<string, LegacyShowAttributes>;
  };
  tags?: { tagList?: LegacyTag[] };
  notificationHistory?: Record<string, LegacyNotificationRecord>;
};

export type LegacyImportCounts = {
  shows: number;
  episodeStates: number;
  seasonSummaries: number;
  tags: number;
  showTags: number;
  showGenres: number;
  showWatchProviders: number;
  notificationHistory: number;
  // Malformed legacy entries left out instead of failing the whole import
  skipped: number;
};

export const LEGACY_IMPORT_META_KEY = 'legacyMMKVImport';
const SUMMARY_KEYS = new Set(['tec', 'asw', 'lws', 'gtw', 'nde']);

//# ------------------------------------------------------
//# importLegacyDataOnce
//# Runs the import only if it has never run on this database.  The marker row is
//# written in the same transaction as the data, so a failed import leaves nothing behind.
//# loadData is only called when an import is needed.
//# ------------------------------------------------------
export const importLegacyDataOnce = (
  db: Db,
  loadData: () => LegacyData
): LegacyImportCounts | undefined => {
  const marker = db.select().from(appMeta).where(eq(appMeta.key, LEGACY_IMPORT_META_KEY)).get();
  if (marker) return undefined;

  const data = loadData();
  return db.transaction((tx) => writeLegacyDataWithMarker(tx as unknown as Db, data));
};

//# ------------------------------------------------------
//# reimportLegacyData - DEV/one-off use
//# Replaces ALL SQLite show data (shows, Episode States, tags, notification history)
//# with a fresh import of the legacy data.  Used after loading a backup into the
//# old store with the v1 import screen.
//# ------------------------------------------------------
export const reimportLegacyData = (db: Db, loadData: () => LegacyData): LegacyImportCounts => {
  const data = loadData();
  return db.transaction((tx) => {
    // Rows that reference shows/tags are removed by ON DELETE CASCADE
    tx.delete(shows).run();
    tx.delete(tags).run();
    tx.delete(appMeta).where(eq(appMeta.key, LEGACY_IMPORT_META_KEY)).run();
    return writeLegacyDataWithMarker(tx as unknown as Db, data);
  });
};

const writeLegacyDataWithMarker = (db: Db, data: LegacyData) => {
  const counts = writeLegacyData(db, data);
  db.insert(appMeta)
    .values({
      key: LEGACY_IMPORT_META_KEY,
      value: JSON.stringify({ importedAt: Math.floor(Date.now() / 1000), counts }),
    })
    .run();
  return counts;
};

//# ------------------------------------------------------
//# Map the legacy shapes to rows and insert them
//# ------------------------------------------------------
const writeLegacyData = (db: Db, data: LegacyData): LegacyImportCounts => {
  const legacyShows = asRecord(data.savedShows?.shows);
  const legacyAttributes = asRecord(data.savedShows?.showAttributes);
  const nowEpoch = Math.floor(Date.now() / 1000);
  let skipped = 0;
  const skip = (what: string, detail?: unknown) => {
    skipped++;
    console.warn(`[db] Legacy import skipped ${what}`, detail ?? '');
  };

  //~ Tags first so show_tags can be checked against them
  const tagRows: (typeof tags.$inferInsert)[] = [];
  const tagIds = new Set<string>();
  const tagList = Array.isArray(data.tags?.tagList) ? data.tags.tagList : [];
  tagList.forEach((tag, index) => {
    const id = text(tag?.id) || null;
    const name = text(tag?.name) || null;
    if (!id || !name || tagIds.has(id)) return skip('tag', tag);
    tagIds.add(id);
    tagRows.push({ id, name, position: int(tag.position) ?? index });
  });

  const showRows: (typeof shows.$inferInsert)[] = [];
  const showTagRows: (typeof showTags.$inferInsert)[] = [];
  const genreRows: (typeof showGenres.$inferInsert)[] = [];
  const providerRows: (typeof showWatchProviders.$inferInsert)[] = [];
  const seasonSummaryRows: (typeof seasonSummaries.$inferInsert)[] = [];
  const episodeRows: (typeof episodeStates.$inferInsert)[] = [];
  const showIds = new Set<string>();

  for (const [key, show] of Object.entries(legacyShows) as [string, LegacySavedShow][]) {
    const showId = text(show?.tmdbId) || text(key) || null;
    const name = text(show?.name) || null;
    if (!show || typeof show !== 'object' || !showId || !name || showIds.has(showId)) {
      skip('show', key);
      continue;
    }
    showIds.add(showId);
    const attributes = asRecord(legacyAttributes[showId]);
    const summary = asRecord(attributes.summary) as NonNullable<LegacyShowAttributes['summary']>;
    const nde = asRecord(summary.nde) as NonNullable<typeof summary.nde>;
    const dateLastUpdated = int(show.dateLastUpdatedEpoch) || nowEpoch;
    const nextDlStatus = ['s', 'a', 'n'].includes(nde.status as string) ? nde.status! : 'n';

    showRows.push({
      id: showId,
      imdbId: text(show.imdbId),
      tvdbId: int(show.tvdbId),
      name,
      posterUrl: text(show.posterURL),
      backdropUrl: text(show.backdropURL),
      showStatus: text(show.showStatus),
      avgEpisodeRunTime: int(show.avgEpisodeRunTime),
      firstAirDate: int(show.firstAirDateEpoch) || null,
      nextAirDate: int(show.nextAirDateEpoch) || null,
      imdbEpisodesUrl: text(show.imdbEpisodesURL),
      userRating: int(show.userRating) ?? 0,
      favoritedAt: int(show.favorite) || null,
      trackAndNotify: bool(show.trackAndNotify) ?? true,
      dateAdded: int(show.dateAddedEpoch) || dateLastUpdated,
      dateLastUpdated,
      dateLastNotified: int(show.dateLastNotifiedEpoch),
      dateLastNotifyChecked: int(show.dateLastNotifyCheckedEpoch),
      lastNotifySeasonEpisode: text(show.lastNotifySeasonEpisode),
      nextNotifyOffset: int(show.nextNotifyOffset),
      streamingUpdatedAt: int(show.streaming?.dateUpdatedEpoch),
      allWatched: bool(summary.asw) ?? bool(show.allWatched) ?? false,
      totalEpisodes: int(summary.tec) ?? 0,
      totalWatched: int(summary.gtw) ?? 0,
      lastWatchedSeason: int(summary.lws) ?? 0,
      nextDlSeason: int(nde.season),
      nextDlEpisode: int(nde.episode),
      nextDlAirDate: typeof nde.airDate === 'string' ? airDateToEpoch(nde.airDate) : null,
      nextDlStatus,
    });

    for (const tagId of new Set(asArray(show.userTags))) {
      if (typeof tagId === 'string' && tagIds.has(tagId)) showTagRows.push({ showId, tagId });
    }
    for (const genre of new Set(asArray(show.genres))) {
      if (typeof genre === 'string' && genre) genreRows.push({ showId, genre });
    }
    for (const providerId of new Set(asArray(show.streaming?.providers))) {
      if (typeof providerId === 'number' && Number.isInteger(providerId))
        providerRows.push({ showId, providerId });
    }

    //~ Season Summary per season
    const summarySeasons = new Set<number>();
    for (const [seasonKey, seasonSummary] of Object.entries(summary)) {
      if (SUMMARY_KEYS.has(seasonKey)) continue;
      const season = seasonNumber(seasonKey);
      if (season === null || !seasonSummary || typeof seasonSummary !== 'object') continue;
      if (summarySeasons.has(season)) {
        skip('season summary', `${showId} ${seasonKey}`);
        continue;
      }
      summarySeasons.add(season);
      const { te, tw, td, tf } = seasonSummary as LegacySeasonSummary;
      seasonSummaryRows.push({
        showId,
        season,
        totalEpisodes: int(te) ?? 0,
        watched: int(tw) ?? 0,
        downloaded: int(td) ?? 0,
        favorited: int(tf) ?? 0,
      });
    }

    //~ Episode States - sparse, only keep episodes with a flag set
    const episodeKeys = new Set<string>();
    for (const [seasonKey, season] of Object.entries(asRecord(attributes.seasons))) {
      const seasonNum = seasonNumber(seasonKey);
      if (seasonNum === null || !season || typeof season !== 'object') continue;
      for (const [episodeKey, episode] of Object.entries(asRecord(season.episodes))) {
        const episodeNum = seasonNumber(episodeKey);
        if (episodeNum === null || !episode || typeof episode !== 'object') continue;
        const watched = !!episode.w;
        const downloaded = !!episode.d;
        const favorited = !!episode.f;
        if (!watched && !downloaded && !favorited) continue;
        const episodeId = `${seasonNum}-${episodeNum}`;
        if (episodeKeys.has(episodeId)) {
          skip('episode', `${showId} S${seasonKey}E${episodeKey}`);
          continue;
        }
        episodeKeys.add(episodeId);
        episodeRows.push({
          showId,
          season: seasonNum,
          episode: episodeNum,
          watched,
          downloaded,
          favorited,
          watchedAt: watched ? int(episode.dw) || null : null,
        });
      }
    }
  }

  //~ Notification history - only for shows that still exist
  const notificationRows: (typeof notificationHistory.$inferInsert)[] = [];
  for (const [showId, record] of Object.entries(asRecord(data.notificationHistory))) {
    if (!showIds.has(showId)) continue;
    const season = int(record?.season);
    const episode = int(record?.episode);
    if (season === null || episode === null) {
      skip('notification record', showId);
      continue;
    }
    notificationRows.push({
      showId,
      season,
      episode,
      dateSent: int(record.dateSent),
      dateChecked: int(record.dateChecked),
      dateLastNotify: int(record.dateLastNotify),
      text: text(record.text) ?? '',
      otherInfo: text(record.otherInfo),
    });
  }

  insertChunked(db, tags, tagRows);
  insertChunked(db, shows, showRows);
  insertChunked(db, showTags, showTagRows);
  insertChunked(db, showGenres, genreRows);
  insertChunked(db, showWatchProviders, providerRows);
  insertChunked(db, seasonSummaries, seasonSummaryRows);
  insertChunked(db, episodeStates, episodeRows);
  insertChunked(db, notificationHistory, notificationRows);

  return {
    shows: showRows.length,
    episodeStates: episodeRows.length,
    seasonSummaries: seasonSummaryRows.length,
    tags: tagRows.length,
    showTags: showTagRows.length,
    showGenres: genreRows.length,
    showWatchProviders: providerRows.length,
    notificationHistory: notificationRows.length,
    skipped,
  };
};

//# -------------------------------------------------
//# Helpers
//# -------------------------------------------------
//~ Legacy values are untyped JSON, so every value is checked before it becomes a column.
//~ A malformed value becomes null/default rather than a constraint error that fails the import.
const int = (value: unknown): number | null => {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? Math.round(number) : null;
};

const text = (value: unknown): string | null => {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
};

const bool = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null);

// Season and episode keys: whole numbers, 0 or more ("1", "01")
const seasonNumber = (key: string): number | null => {
  const number = Number(key);
  return key.trim() !== '' && Number.isInteger(number) && number >= 0 ? number : null;
};

// Legend can persist numeric keys as objects or (sparse) arrays; both work with Object.entries
const asRecord = <T = any>(value: unknown): Record<string, T> =>
  value && typeof value === 'object' ? (value as Record<string, T>) : {};

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

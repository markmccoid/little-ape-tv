import { asc, notInArray, sql } from 'drizzle-orm';

import { insertChunked } from './insertChunked';
import { exportLineups, restoreLineups, type BackupLineup } from './lineups';
import {
  episodeStates,
  lineupShows,
  notificationHistory,
  seasonSummaries,
  showGenres,
  shows,
  showTags,
  showWatchProviders,
  tags,
} from './schema';
import type { Db, SeasonSummaryRow, ShowRow, TagRow } from './types';

//~ -----------------------------------------------
//~ Database part of a backup file, split into Database Sections:
//~  shows    - every Saved Show with its genres, Watch Providers, rating, favorite,
//~             Notify switch and notification history
//~  tags     - the tag list, plus each show's tags when shows are included too
//~  episodes - Episode States and the watched/downloaded/favorited counts of the
//~             Season Summary (needs shows)
//~  lineups  - Lineups with their Prime Time and the ids of their shows, in order
//~ Restoring replaces only the sections it is given, in one transaction.
//~ -----------------------------------------------
export const DATABASE_SECTIONS = ['shows', 'tags', 'episodes', 'lineups'] as const;
export type DatabaseSection = (typeof DATABASE_SECTIONS)[number];

export type BackupEpisodeState = Omit<typeof episodeStates.$inferSelect, 'showId'>;
export type BackupNotification = Omit<typeof notificationHistory.$inferSelect, 'showId'>;

export type BackupShow = ShowRow & {
  // Only present when the tags section is included
  tagIds?: string[];
  genres: string[];
  watchProviderIds: number[];
  seasonSummaries: SeasonSummaryRow[];
  // Only present when the episodes section is included
  episodeStates?: BackupEpisodeState[];
  notification: BackupNotification | null;
};

export type DatabaseBackup = {
  tags?: TagRow[];
  shows?: BackupShow[];
  lineups?: BackupLineup[];
};

export type RestoreCounts = {
  shows: number;
  episodeStates: number;
  tags: number;
  lineups: number;
};

//# ------------------------------------------------------
//# Sections
//# ------------------------------------------------------
//~ Remove everything a show knows about what was watched, downloaded or favorited.
//~ The TMDB episode counts stay so the show does not need a refetch.
const withoutEpisodeProgress = (show: BackupShow): BackupShow => {
  const { episodeStates: _episodes, ...rest } = show;
  return {
    ...rest,
    allWatched: false,
    totalWatched: 0,
    lastWatchedSeason: 0,
    nextDlSeason: null,
    nextDlEpisode: null,
    nextDlAirDate: null,
    nextDlStatus: 'n',
    seasonSummaries: show.seasonSummaries.map((season) => ({
      ...season,
      watched: 0,
      downloaded: 0,
      favorited: 0,
    })),
  };
};

//~ The parts of a backup that belong to the given sections.
//~ episodes without shows has nothing to attach to, so it is dropped.
export const pickDatabaseSections = (
  backup: DatabaseBackup,
  sections: readonly DatabaseSection[]
): DatabaseBackup => {
  const include = new Set(sections);
  const picked: DatabaseBackup = {};
  if (include.has('tags') && backup.tags) picked.tags = backup.tags;
  if (include.has('lineups') && backup.lineups) picked.lineups = backup.lineups;
  if (include.has('shows') && backup.shows) {
    picked.shows = backup.shows.map((show) => {
      let result: BackupShow = show;
      if (!include.has('tags')) {
        const { tagIds: _tagIds, ...rest } = result;
        result = rest;
      }
      if (!include.has('episodes') || !show.episodeStates) result = withoutEpisodeProgress(result);
      return result;
    });
  }
  return picked;
};

//~ Which sections a database backup holds
export const databaseSectionsIn = (backup: DatabaseBackup | undefined): DatabaseSection[] => {
  const found: DatabaseSection[] = [];
  if (Array.isArray(backup?.shows)) found.push('shows');
  if (Array.isArray(backup?.tags)) found.push('tags');
  if (backup?.shows?.some((show) => Array.isArray(show.episodeStates))) found.push('episodes');
  if (Array.isArray(backup?.lineups)) found.push('lineups');
  return found;
};

//# ------------------------------------------------------
//# Export
//# ------------------------------------------------------
export const exportDatabase = (
  db: Db,
  sections: readonly DatabaseSection[] = DATABASE_SECTIONS
): DatabaseBackup => {
  const byShow = <T extends { showId: string }>(rows: T[]) => {
    const grouped = new Map<string, Omit<T, 'showId'>[]>();
    for (const { showId, ...rest } of rows) {
      const list = grouped.get(showId) ?? [];
      list.push(rest);
      grouped.set(showId, list);
    }
    return grouped;
  };

  const tagIds = byShow(db.select().from(showTags).all());
  const genres = byShow(db.select().from(showGenres).all());
  const providers = byShow(db.select().from(showWatchProviders).all());
  const summaries = byShow(db.select().from(seasonSummaries).all());
  const episodes = byShow(db.select().from(episodeStates).all());
  const notifications = byShow(db.select().from(notificationHistory).all());

  const full: DatabaseBackup = {
    tags: db.select().from(tags).orderBy(asc(tags.position)).all(),
    lineups: exportLineups(db),
    shows: db
      .select()
      .from(shows)
      .orderBy(asc(shows.id))
      .all()
      .map((show) => ({
        ...show,
        tagIds: (tagIds.get(show.id) ?? []).map((row) => row.tagId),
        genres: (genres.get(show.id) ?? []).map((row) => row.genre),
        watchProviderIds: (providers.get(show.id) ?? []).map((row) => row.providerId),
        seasonSummaries: summaries.get(show.id) ?? [],
        episodeStates: episodes.get(show.id) ?? [],
        notification: notifications.get(show.id)?.[0] ?? null,
      })),
  };
  return pickDatabaseSections(full, sections);
};

//# ------------------------------------------------------
//# Restore
//#  tags  - the tag list becomes the backup's.  Tags kept by id keep their shows.
//#  shows - ALL Saved Shows are replaced.  A show gets its tags only when the
//#          tags section is restored too, and its Episode States only with episodes.
//#          Without the lineups section, shows that are still saved stay in their Lineups.
//#  lineups - ALL Lineups are replaced.
//# ------------------------------------------------------
export const restoreDatabase = (
  db: Db,
  file: DatabaseBackup,
  sections: readonly DatabaseSection[] = DATABASE_SECTIONS
): RestoreCounts => {
  if (!file || [file.shows, file.tags, file.lineups].every((part) => !Array.isArray(part))) {
    throw new Error('Backup has no shows, tags or lineups.');
  }
  const backup = pickDatabaseSections(file, sections);
  if (!backup.shows && !backup.tags && !backup.lineups)
    throw new Error('Nothing selected to import.');

  return db.transaction((tx) => {
    const t = tx as unknown as Db;
    const counts: RestoreCounts = { shows: 0, episodeStates: 0, tags: 0, lineups: 0 };

    if (backup.tags) {
      const ids = backup.tags.map((tag) => tag.id);
      // show_tags rows of removed tags go with ON DELETE CASCADE
      if (ids.length) t.delete(tags).where(notInArray(tags.id, ids)).run();
      else t.delete(tags).run();
      for (const tag of backup.tags) {
        t.insert(tags)
          .values(tag)
          .onConflictDoUpdate({
            target: tags.id,
            set: { name: sql`excluded.name`, position: sql`excluded.position` },
          })
          .run();
      }
      counts.tags = backup.tags.length;
    }

    if (backup.shows) {
      const memberships = t.select().from(lineupShows).all();
      // Rows that reference shows are removed by ON DELETE CASCADE
      t.delete(shows).run();
      const tagIdSet = new Set(
        t
          .select({ id: tags.id })
          .from(tags)
          .all()
          .map((row) => row.id)
      );
      insertChunked(
        t,
        shows,
        backup.shows.map(
          ({
            tagIds: _tagIds,
            genres: _genres,
            watchProviderIds: _providers,
            seasonSummaries: _summaries,
            episodeStates: _episodes,
            notification: _notification,
            ...show
          }) => show
        )
      );
      insertChunked(
        t,
        showTags,
        backup.shows.flatMap((show) =>
          (show.tagIds ?? [])
            .filter((tagId) => tagIdSet.has(tagId))
            .map((tagId) => ({ showId: show.id, tagId }))
        )
      );
      insertChunked(
        t,
        showGenres,
        backup.shows.flatMap((show) =>
          (show.genres ?? []).map((genre) => ({ showId: show.id, genre }))
        )
      );
      insertChunked(
        t,
        showWatchProviders,
        backup.shows.flatMap((show) =>
          (show.watchProviderIds ?? []).map((providerId) => ({ showId: show.id, providerId }))
        )
      );
      insertChunked(
        t,
        seasonSummaries,
        backup.shows.flatMap((show) =>
          (show.seasonSummaries ?? []).map((season) => ({ ...season, showId: show.id }))
        )
      );
      const episodeRows = backup.shows.flatMap((show) =>
        (show.episodeStates ?? []).map((episode) => ({ ...episode, showId: show.id }))
      );
      insertChunked(t, episodeStates, episodeRows);
      insertChunked(
        t,
        notificationHistory,
        backup.shows.flatMap((show) =>
          show.notification ? [{ ...show.notification, showId: show.id }] : []
        )
      );
      if (!backup.lineups) {
        const showIds = new Set(backup.shows.map((show) => show.id));
        insertChunked(
          t,
          lineupShows,
          memberships.filter((row) => showIds.has(row.showId))
        );
      }
      counts.shows = backup.shows.length;
      counts.episodeStates = episodeRows.length;
    }

    // After the shows, so the Lineups can point at them
    if (backup.lineups) {
      restoreLineups(t, backup.lineups);
      counts.lineups = backup.lineups.length;
    }

    return counts;
  });
};

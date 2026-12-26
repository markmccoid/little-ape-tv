import { and, asc, eq, getTableColumns, notInArray, sql } from 'drizzle-orm';

import type { LineupSlot } from './lineupSlots';
import { lineups, lineupShows, lineupSlots, shows } from './schema';
import type { Db, LineupRow } from './types';

//~ -----------------------------------------------
//~ Lineups: the user's own rows of Saved Shows.
//~ Positions are 1-based.  Removing a show (or deleting it from the library) can leave
//~ gaps in lineup_shows positions; only their order matters.
//~ -----------------------------------------------
export type Lineup = LineupRow & { slots: LineupSlot[]; showCount: number };

// Only what a poster card draws, so Home stays light
export type LineupShow = {
  id: string;
  name: string;
  posterUrl: string | null;
  avgEpisodeRunTime: number | null;
  allWatched: boolean;
  nextDlStatus: 's' | 'a' | 'n';
  nextDlAirDate: number | null;
};

export type HomeLineup = Lineup & { shows: LineupShow[] };

export type LineupInput = {
  id: string;
  name: string;
  showOnHome: boolean;
  slots: LineupSlot[];
};

//# ======================================================
//# READS
//# ======================================================
const selectSlots = (db: Db): Map<string, LineupSlot[]> => {
  const byLineup = new Map<string, LineupSlot[]>();
  const rows = db
    .select()
    .from(lineupSlots)
    .orderBy(asc(lineupSlots.startMinute), asc(lineupSlots.id))
    .all();
  for (const { lineupId, ...slot } of rows) {
    byLineup.set(lineupId, [...(byLineup.get(lineupId) ?? []), slot]);
  }
  return byLineup;
};

//~ Every Lineup in Home order, hidden ones included
export const selectLineups = (db: Db): Lineup[] => {
  const slots = selectSlots(db);
  return db
    .select({
      ...getTableColumns(lineups),
      showCount: sql<number>`(select count(*) from ${lineupShows} where ${lineupShows.lineupId} = ${lineups.id})`,
    })
    .from(lineups)
    .orderBy(asc(lineups.position), asc(lineups.id))
    .all()
    .map((lineup) => ({ ...lineup, slots: slots.get(lineup.id) ?? [] }));
};

export const selectLineupShows = (db: Db, lineupId: string, limit = -1): LineupShow[] =>
  db
    .select({
      id: shows.id,
      name: shows.name,
      posterUrl: shows.posterUrl,
      avgEpisodeRunTime: shows.avgEpisodeRunTime,
      allWatched: shows.allWatched,
      nextDlStatus: shows.nextDlStatus,
      nextDlAirDate: shows.nextDlAirDate,
    })
    .from(lineupShows)
    .innerJoin(shows, eq(shows.id, lineupShows.showId))
    .where(eq(lineupShows.lineupId, lineupId))
    .orderBy(asc(lineupShows.position), asc(shows.id))
    // SQLite reads a negative limit as "no limit"
    .limit(limit)
    .all();

//~ The Lineups shown on Home, each with its first `showLimit` shows
export const selectHomeLineups = (db: Db, showLimit: number): HomeLineup[] =>
  selectLineups(db)
    .filter((lineup) => lineup.showOnHome)
    .map((lineup) => ({ ...lineup, shows: selectLineupShows(db, lineup.id, showLimit) }));

export const selectLineupShowIds = (db: Db, lineupId: string): string[] =>
  db
    .select({ showId: lineupShows.showId })
    .from(lineupShows)
    .where(eq(lineupShows.lineupId, lineupId))
    .all()
    .map((row) => row.showId);

export const selectLineupIdsForShow = (db: Db, showId: string): string[] =>
  db
    .select({ lineupId: lineupShows.lineupId })
    .from(lineupShows)
    .where(eq(lineupShows.showId, showId))
    .all()
    .map((row) => row.lineupId);

//# ======================================================
//# WRITES
//# ======================================================
//~ Create a Lineup (added last on Home) or update its name, visibility and Prime Time
export const saveLineup = (db: Db, input: LineupInput) => {
  const name = input.name.trim();
  if (!name) throw new Error('A Lineup needs a name.');
  db.transaction((tx) => {
    tx.insert(lineups)
      .values({
        id: input.id,
        name,
        showOnHome: input.showOnHome,
        position: sql`(select coalesce(max(${lineups.position}), 0) + 1 from ${lineups})`,
      })
      .onConflictDoUpdate({ target: lineups.id, set: { name, showOnHome: input.showOnHome } })
      .run();
    tx.delete(lineupSlots).where(eq(lineupSlots.lineupId, input.id)).run();
    // A slot with no days can never start
    const slots = input.slots.filter((slot) => slot.days !== 0);
    if (slots.length) {
      tx.insert(lineupSlots)
        .values(slots.map((slot) => ({ ...slot, lineupId: input.id })))
        .run();
    }
  });
};

export const setLineupOnHome = (db: Db, lineupId: string, showOnHome: boolean) => {
  db.update(lineups).set({ showOnHome }).where(eq(lineups.id, lineupId)).run();
};

// lineup_shows and lineup_slots rows are removed by ON DELETE CASCADE.  The shows stay saved.
export const deleteLineup = (db: Db, lineupId: string) => {
  db.delete(lineups).where(eq(lineups.id, lineupId)).run();
};

//~ Reorder to match lineupIdOrder.  Ids not in the list keep their relative order after it.
export const reorderLineups = (db: Db, lineupIdOrder: string[]) => {
  db.transaction((tx) => {
    const existing = tx
      .select({ id: lineups.id })
      .from(lineups)
      .orderBy(asc(lineups.position), asc(lineups.id))
      .all()
      .map((row) => row.id);
    mergeOrder(existing, lineupIdOrder).forEach((id, index) => {
      tx.update(lineups)
        .set({ position: index + 1 })
        .where(eq(lineups.id, id))
        .run();
    });
  });
};

//~ Add shows to the end of a Lineup, in the order given.  Shows already in it stay put.
export const addShowsToLineup = (db: Db, lineupId: string, showIds: string[]) => {
  db.transaction((tx) => {
    for (const showId of showIds) {
      tx.insert(lineupShows)
        .values({
          lineupId,
          showId,
          position: sql`(select coalesce(max(${lineupShows.position}), 0) + 1 from ${lineupShows} where ${lineupShows.lineupId} = ${lineupId})`,
        })
        .onConflictDoNothing()
        .run();
    }
  });
};

export const removeShowFromLineup = (db: Db, lineupId: string, showId: string) => {
  db.delete(lineupShows)
    .where(and(eq(lineupShows.lineupId, lineupId), eq(lineupShows.showId, showId)))
    .run();
};

export const reorderLineupShows = (db: Db, lineupId: string, showIdOrder: string[]) => {
  db.transaction((tx) => {
    const existing = tx
      .select({ id: lineupShows.showId })
      .from(lineupShows)
      .where(eq(lineupShows.lineupId, lineupId))
      .orderBy(asc(lineupShows.position), asc(lineupShows.showId))
      .all()
      .map((row) => row.id);
    mergeOrder(existing, showIdOrder).forEach((showId, index) => {
      tx.update(lineupShows)
        .set({ position: index + 1 })
        .where(and(eq(lineupShows.lineupId, lineupId), eq(lineupShows.showId, showId)))
        .run();
    });
  });
};

//# ======================================================
//# BACKUP
//# ======================================================
export type BackupLineup = LineupRow & { slots: LineupSlot[]; showIds: string[] };

export const exportLineups = (db: Db): BackupLineup[] =>
  selectLineups(db).map(({ showCount: _showCount, ...lineup }) => ({
    ...lineup,
    showIds: selectLineupShows(db, lineup.id).map((show) => show.id),
  }));

//~ Replace every Lineup with the backup's.  Shows that are not saved are left out.
//~ Call inside a transaction, after the shows are in place.
export const restoreLineups = (db: Db, backup: BackupLineup[]) => {
  const ids = backup.map((lineup) => lineup.id);
  if (ids.length) db.delete(lineups).where(notInArray(lineups.id, ids)).run();
  else db.delete(lineups).run();
  const saved = new Set(
    db
      .select({ id: shows.id })
      .from(shows)
      .all()
      .map((row) => row.id)
  );
  for (const { slots, showIds, ...lineup } of backup) {
    db.insert(lineups)
      .values(lineup)
      .onConflictDoUpdate({
        target: lineups.id,
        set: {
          name: lineup.name,
          position: lineup.position,
          showOnHome: lineup.showOnHome,
        },
      })
      .run();
    db.delete(lineupSlots).where(eq(lineupSlots.lineupId, lineup.id)).run();
    if (slots?.length) {
      db.insert(lineupSlots)
        .values(slots.map((slot) => ({ ...slot, lineupId: lineup.id })))
        .run();
    }
    db.delete(lineupShows).where(eq(lineupShows.lineupId, lineup.id)).run();
    addShowsToLineup(
      db,
      lineup.id,
      (showIds ?? []).filter((id) => saved.has(id))
    );
  }
};

//# -------------------------------------------------
//# Helpers
//# -------------------------------------------------
const mergeOrder = (existing: string[], wanted: string[]) => {
  const known = new Set(existing);
  const ordered = wanted.filter((id) => known.has(id));
  const placed = new Set(ordered);
  return [...ordered, ...existing.filter((id) => !placed.has(id))];
};

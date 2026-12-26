import { beforeEach, describe, expect, it } from '@jest/globals';

import { exportDatabase, restoreDatabase } from './backup';
import {
  addShowsToLineup,
  deleteLineup,
  removeShowFromLineup,
  reorderLineups,
  reorderLineupShows,
  saveLineup,
  selectHomeLineups,
  selectLineupIdsForShow,
  selectLineups,
  selectLineupShowIds,
  selectLineupShows,
  setLineupOnHome,
} from './lineups';
import { selectShowList } from './showList';
import { deleteShow, insertShow, selectSavedShowIds } from './shows';
import { createTestDb } from './testing/createTestDb';
import type { Db } from './types';

const lunchSlot = { id: 's1', days: 0b10, startMinute: 660, endMinute: 780 };

let db: Db;
const add = (id: string, name: string, slots = [] as (typeof lunchSlot)[]) =>
  saveLineup(db, { id, name, showOnHome: true, slots });
const showIds = (lineupId: string) => selectLineupShows(db, lineupId).map((show) => show.id);
const lineupIds = () => selectLineups(db).map((lineup) => lineup.id);

beforeEach(() => {
  db = createTestDb().db;
  for (const id of ['1', '2', '3', '4']) insertShow(db, { id, name: `Show ${id}` });
  add('lunch', 'Lunch', [lunchSlot]);
  add('family', 'Family');
});

describe('lineups', () => {
  it('adds new Lineups last and keeps the position when edited', () => {
    add('late', 'Late');
    add('lunch', '  Lunch Break ', []);
    expect(lineupIds()).toEqual(['lunch', 'family', 'late']);
    expect(selectLineups(db)[0]).toMatchObject({ name: 'Lunch Break', slots: [], showCount: 0 });
    expect(() => add('blank', '  ')).toThrow('needs a name');
  });

  it('drops a Prime Time slot that has no days', () => {
    add('late', 'Late', [{ ...lunchSlot, id: 's2', days: 0 }]);
    expect(selectLineups(db).find((lineup) => lineup.id === 'late')?.slots).toEqual([]);
  });

  it('keeps a show in several Lineups, each with its own order', () => {
    addShowsToLineup(db, 'lunch', ['1', '2', '3']);
    addShowsToLineup(db, 'family', ['3', '1']);
    // Adding again leaves the order alone
    addShowsToLineup(db, 'lunch', ['1', '4']);
    expect(showIds('lunch')).toEqual(['1', '2', '3', '4']);

    reorderLineupShows(db, 'lunch', ['4', '2', 'unknown']);
    expect(showIds('lunch')).toEqual(['4', '2', '1', '3']);
    expect(showIds('family')).toEqual(['3', '1']);
    expect(selectLineupIdsForShow(db, '1').sort()).toEqual(['family', 'lunch']);

    removeShowFromLineup(db, 'lunch', '1');
    expect(showIds('lunch')).toEqual(['4', '2', '3']);
    expect(selectLineupIdsForShow(db, '1')).toEqual(['family']);
    expect(selectLineupShowIds(db, 'lunch').sort()).toEqual(['2', '3', '4']);
  });

  it('caps the shows on Home, counts them all, and leaves hidden Lineups out', () => {
    addShowsToLineup(db, 'lunch', ['1', '2', '3']);
    setLineupOnHome(db, 'family', false);
    const home = selectHomeLineups(db, 2);
    expect(home.map((lineup) => lineup.id)).toEqual(['lunch']);
    expect(home[0].shows.map((show) => show.id)).toEqual(['1', '2']);
    expect(home[0].showCount).toBe(3);
    expect(home[0].slots).toEqual([lunchSlot]);
  });

  it('reorders Lineups', () => {
    add('late', 'Late');
    reorderLineups(db, ['late', 'lunch']);
    expect(lineupIds()).toEqual(['late', 'lunch', 'family']);
  });

  it('follows deletes without touching the library', () => {
    addShowsToLineup(db, 'lunch', ['1', '2']);
    deleteShow(db, '1');
    expect(showIds('lunch')).toEqual(['2']);
    deleteLineup(db, 'lunch');
    expect(lineupIds()).toEqual(['family']);
    expect(selectLineupIdsForShow(db, '2')).toEqual([]);
    expect(selectSavedShowIds(db)).toHaveLength(3);
  });

  it('filters the library by being in a Lineup or in none', () => {
    addShowsToLineup(db, 'lunch', ['1', '2']);
    addShowsToLineup(db, 'family', ['2']);
    const ids = (filterIsInLineup: 'include' | 'exclude' | 'off') =>
      selectShowList(db, { filterIsInLineup }).map((show) => show.id);
    expect(ids('include')).toEqual(['1', '2']);
    expect(ids('exclude')).toEqual(['3', '4']);
    expect(ids('off')).toHaveLength(4);
  });
});

describe('lineup backup', () => {
  beforeEach(() => {
    addShowsToLineup(db, 'lunch', ['3', '1']);
    addShowsToLineup(db, 'family', ['2']);
  });
  const backupOf = (...args: Parameters<typeof exportDatabase>) =>
    JSON.parse(JSON.stringify(exportDatabase(...args)));

  it('round-trips Lineups with their order and Prime Time', () => {
    const backup = backupOf(db);
    const target = createTestDb().db;
    saveLineup(target, { id: 'old', name: 'Old', showOnHome: true, slots: [] });
    expect(restoreDatabase(target, backup).lineups).toBe(2);
    expect(exportDatabase(target)).toEqual(backup);
  });

  it('imports Lineups alone, with only the shows that are saved', () => {
    const backup = backupOf(db, ['lineups']);
    expect(backup.shows).toBeUndefined();
    deleteShow(db, '3');
    deleteLineup(db, 'family');
    restoreDatabase(db, backup, ['lineups']);
    expect(lineupIds()).toEqual(['lunch', 'family']);
    expect(showIds('lunch')).toEqual(['1']);
    expect(selectSavedShowIds(db)).toHaveLength(3);
  });

  it('keeps shows in their Lineups when only shows are imported', () => {
    const backup = backupOf(db, ['shows']);
    backup.shows = backup.shows.filter((show: { id: string }) => show.id !== '3');
    restoreDatabase(db, backup, ['shows']);
    expect(showIds('lunch')).toEqual(['1']);
    expect(showIds('family')).toEqual(['2']);
  });
});

import { describe, expect, it } from '@jest/globals';

import {
  backupSummary,
  normalizeSections,
  parseBackupFile,
  sanitizeSavedFilters,
} from './backupFormat';

import { exportDatabase } from '~/db/backup';
import { setEpisodeFlags } from '~/db/episodes';
import { addShowTag, insertShow } from '~/db/shows';
import { insertTag } from '~/db/tags';
import { createTestDb } from '~/db/testing/createTestDb';

const seededData = () => {
  const { db } = createTestDb();
  insertTag(db, 't1', 'Drama Night');
  insertShow(db, { id: '1', name: 'Andor', genres: ['Drama'] });
  addShowTag(db, '1', 't1');
  setEpisodeFlags(db, '1', 1, [1, 2, 3], 'watched', true);
  // The sections that existed when v2 files were written
  return exportDatabase(db, ['shows', 'tags', 'episodes']);
};

const savedFilter = {
  id: 'f1',
  name: 'Mine',
  position: 1,
  filter: { includeTags: ['t1', 'gone'], excludeTags: ['gone'] },
  sort: [],
};

describe('backup file format', () => {
  it('upgrades a v2 file to every section it holds', () => {
    const v2 = {
      app: 'little-ape-tv',
      version: 2,
      exportedAt: '2026-01-01T00:00:00.000Z',
      settings: { defaultTheme: 'dark', backgroundRunLog: [{}], notifyScheduleVersion: 2 },
      savedFilters: [savedFilter],
      data: seededData(),
    };
    const backup = parseBackupFile(JSON.parse(JSON.stringify(v2)));
    expect(backup.version).toBe(3);
    expect(backup.sections).toEqual(['shows', 'tags', 'episodes', 'settings', 'savedFilters']);
    // Device bookkeeping never comes along
    expect(backup.settings).toEqual({ defaultTheme: 'dark' });
    expect(backupSummary(backup)).toEqual({
      shows: '1 show',
      tags: '1 tag',
      episodes: '3 episodes',
      savedFilters: '1 filter',
    });
  });

  it('offers only the sections a v3 file lists and holds', () => {
    const backup = parseBackupFile({
      app: 'little-ape-tv',
      version: 3,
      exportedAt: '',
      sections: ['shows', 'tags', 'settings'],
      data: exportDatabase(createTestDb().db, ['shows', 'tags']),
    });
    // settings were listed but are missing from the file
    expect(backup.sections).toEqual(['shows', 'tags']);
  });

  it('rejects files that are not usable backups', () => {
    expect(() => parseBackupFile({ foo: 1 })).toThrow('not a Little Ape TV backup');
    expect(() => parseBackupFile({ app: 'little-ape-tv', version: 1 })).toThrow(
      'version 1 is not supported'
    );
    expect(() =>
      parseBackupFile({ app: 'little-ape-tv', version: 3, sections: [], data: {} })
    ).toThrow('holds no data');
  });

  it('drops Watched Data without TV Shows', () => {
    expect(normalizeSections(['episodes', 'tags'])).toEqual(['tags']);
    expect(normalizeSections(['settings', 'episodes', 'shows'])).toEqual([
      'shows',
      'episodes',
      'settings',
    ]);
  });

  it('removes tags that no longer exist from Saved Filters', () => {
    expect(sanitizeSavedFilters([savedFilter], ['t1'])[0].filter).toEqual({
      includeTags: ['t1'],
      excludeTags: [],
    });
  });
});

import {
  DATABASE_SECTIONS,
  databaseSectionsIn,
  type DatabaseBackup,
  type DatabaseSection,
} from '~/db/backup';
import type { SavedFilter } from '~/store/store-filterCriteria';
import type { Settings } from '~/store/store-settings';

//~ -----------------------------------------------
//~ Backup file format (pure, no React Native, so Jest can test it).
//~ v3: the user picks Backup Sections; the file lists the ones it holds.
//~ v2: every section, always.  Still accepted on import.
//~ v1 (the old Legend State export) is not accepted.
//~ -----------------------------------------------
export const BACKUP_VERSION = 3;
const SUPPORTED_VERSIONS = [2, 3];

export const BACKUP_SECTIONS = [...DATABASE_SECTIONS, 'settings', 'savedFilters'] as const;
export type BackupSection = (typeof BACKUP_SECTIONS)[number];

export const SECTION_INFO: Record<
  BackupSection,
  { title: string; description: string; requires?: BackupSection }
> = {
  shows: {
    title: 'TV Shows',
    description: 'Saved Shows with genres, streaming providers, ratings, favorites and Notify.',
  },
  tags: { title: 'Tags', description: 'Your tag list, and which shows have each tag.' },
  episodes: {
    title: 'Watched Data',
    description: 'Watched, downloaded and favorited episodes.',
    requires: 'shows',
  },
  lineups: {
    title: 'Lineups',
    description: 'Your Lineups, their Prime Time, and the shows in each one.',
  },
  settings: {
    title: 'Settings',
    description: 'Theme, notification time, streaming providers and other preferences.',
  },
  savedFilters: { title: 'Saved Filters', description: 'Your saved filters and sorts.' },
};

// Diagnostics and bookkeeping that belong to the device, not the user.
// notificationHistory is the pre-SQLite copy still sitting in the persisted settings.
const EXCLUDED_SETTINGS = ['backgroundRunLog', 'notificationHistory', 'notifyScheduleVersion'];
export type BackupSettings = Omit<Settings, 'backgroundRunLog' | 'notifyScheduleVersion'>;

export const pickBackupSettings = (settings: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(settings).filter(([key]) => !EXCLUDED_SETTINGS.includes(key))
  ) as BackupSettings;

export type BackupFile = {
  app: 'little-ape-tv';
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  sections: BackupSection[];
  data: DatabaseBackup;
  settings?: BackupSettings;
  savedFilters?: SavedFilter[];
};

//~ Applies the dependencies between sections (Watched Data needs TV Shows)
//~ and puts them in the standard order.
export const normalizeSections = (sections: Iterable<BackupSection>): BackupSection[] => {
  const set = new Set(sections);
  if (!set.has('shows')) set.delete('episodes');
  return BACKUP_SECTIONS.filter((section) => set.has(section));
};

export const databaseSectionsOf = (sections: readonly BackupSection[]) =>
  sections.filter((section): section is DatabaseSection =>
    (DATABASE_SECTIONS as readonly string[]).includes(section)
  );

//~ Reads a parsed JSON file as a v3 backup, upgrading a v2 file.
export const parseBackupFile = (file: unknown): BackupFile => {
  const raw = file as Partial<BackupFile> & { version?: unknown; app?: unknown };
  if (!raw || typeof raw !== 'object' || raw.app !== 'little-ape-tv') {
    throw new Error('This is not a Little Ape TV backup file.');
  }
  if (!SUPPORTED_VERSIONS.includes(raw.version as number)) {
    throw new Error(
      `Backup version ${String(raw.version)} is not supported (expected ${SUPPORTED_VERSIONS.join(
        ' or '
      )}).`
    );
  }
  const data: DatabaseBackup = raw.data && typeof raw.data === 'object' ? raw.data : {};
  // A section is only offered when the file actually holds its data
  const present = new Set<BackupSection>(databaseSectionsIn(data));
  if (raw.settings && typeof raw.settings === 'object') present.add('settings');
  if (Array.isArray(raw.savedFilters)) present.add('savedFilters');
  const listed =
    (raw.version as number) === 2 ? BACKUP_SECTIONS : (raw.sections ?? BACKUP_SECTIONS);
  const sections = normalizeSections(listed.filter((section) => present.has(section)));
  if (sections.length === 0) throw new Error('The backup file holds no data.');

  return {
    app: 'little-ape-tv',
    version: BACKUP_VERSION,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
    sections,
    data,
    settings: present.has('settings') ? pickBackupSettings(raw.settings as any) : undefined,
    savedFilters: present.has('savedFilters') ? raw.savedFilters : undefined,
  };
};

//~ Counts shown next to each section when choosing what to import
export const backupSummary = (backup: BackupFile): Partial<Record<BackupSection, string>> => {
  const shows = backup.data.shows ?? [];
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
  const summary: Partial<Record<BackupSection, string>> = {};
  for (const section of backup.sections) {
    if (section === 'shows') summary.shows = plural(shows.length, 'show');
    if (section === 'tags') summary.tags = plural(backup.data.tags?.length ?? 0, 'tag');
    if (section === 'episodes') {
      const episodes = shows.reduce((sum, show) => sum + (show.episodeStates?.length ?? 0), 0);
      summary.episodes = plural(episodes, 'episode');
    }
    if (section === 'lineups') {
      summary.lineups = plural(backup.data.lineups?.length ?? 0, 'lineup');
    }
    if (section === 'savedFilters') {
      summary.savedFilters = plural(backup.savedFilters?.length ?? 0, 'filter');
    }
  }
  return summary;
};

//~ Saved Filters keep only tags that exist after the import
export const sanitizeSavedFilters = (
  filters: SavedFilter[],
  tagIds: Iterable<string>
): SavedFilter[] => {
  const known = new Set(tagIds);
  const keep = (ids?: string[]) => ids?.filter((id) => known.has(id));
  return filters.map((saved) => ({
    ...saved,
    filter: {
      ...saved.filter,
      includeTags: keep(saved.filter?.includeTags),
      excludeTags: keep(saved.filter?.excludeTags),
    },
  }));
};

export const backupFileName = (sections: readonly BackupSection[]) => {
  const date = new Date().toISOString().slice(0, 10);
  const partial = sections.length < BACKUP_SECTIONS.length ? '-partial' : '';
  return `little-ape-tv-backup${partial}-${date}.json`;
};

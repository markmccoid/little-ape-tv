import * as Notifications from 'expo-notifications';

import { reTagSearch } from './actions.savedShows';
import {
  BACKUP_VERSION,
  databaseSectionsOf,
  normalizeSections,
  parseBackupFile,
  pickBackupSettings,
  sanitizeSavedFilters,
  type BackupFile,
  type BackupSection,
} from './backupFormat';
import { dbKeys } from './dbKeys';

import { exportDatabase, restoreDatabase } from '~/db/backup';
import { getDb } from '~/db/client';
import { resetNotifySchedule } from '~/db/notifications';
import { selectTags } from '~/db/tags';
import { exportFilterCriteria, importFilterCriteria } from '~/store/store-filterCriteria';
import { settings$ } from '~/store/store-settings';
import { checkForShowUpdatesAndNotify } from '~/utils/backgroundTasks';
import { queryClient } from '~/utils/queryClient';

export {
  BACKUP_SECTIONS,
  SECTION_INFO,
  backupFileName,
  backupSummary,
  normalizeSections,
  parseBackupFile,
  type BackupFile,
  type BackupSection,
} from './backupFormat';

//~ -----------------------------------------------
//~ Backup file with the Backup Sections the user picked (see backupFormat.ts)
//~ -----------------------------------------------
export const createBackup = (chosen: Iterable<BackupSection>): BackupFile => {
  const sections = normalizeSections(chosen);
  if (sections.length === 0) throw new Error('Choose at least one thing to export.');
  return {
    app: 'little-ape-tv',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    sections,
    data: exportDatabase(getDb(), databaseSectionsOf(sections)),
    settings: sections.includes('settings') ? pickBackupSettings(settings$.peek()) : undefined,
    savedFilters: sections.includes('savedFilters')
      ? exportFilterCriteria().savedFilters
      : undefined,
  };
};

export type ImportResult = {
  sections: BackupSection[];
  shows: number;
  episodeStates: number;
  tags: number;
  lineups: number;
};

//~ Replaces the chosen sections with the backup's; everything else is left alone.
//~ The show data is restored first, in one transaction, so a bad file changes nothing.
export const restoreBackup = async (
  file: unknown,
  chosen: Iterable<BackupSection>
): Promise<ImportResult> => {
  const backup = parseBackupFile(file);
  const sections = normalizeSections(chosen).filter((section) => backup.sections.includes(section));
  if (sections.length === 0) throw new Error('Nothing selected to import.');

  const db = getDb();
  const dbSections = databaseSectionsOf(sections);
  const counts = dbSections.length
    ? restoreDatabase(db, backup.data, dbSections)
    : { shows: 0, episodeStates: 0, tags: 0, lineups: 0 };

  if (sections.includes('settings') && backup.settings) {
    settings$.set({ ...settings$.peek(), ...pickBackupSettings(backup.settings) });
  }
  if (sections.includes('savedFilters') && backup.savedFilters) {
    const tagIds = selectTags(db).map((tag) => tag.id);
    importFilterCriteria({ savedFilters: sanitizeSavedFilters(backup.savedFilters, tagIds) });
  }

  queryClient.invalidateQueries({ queryKey: dbKeys.all });
  if (sections.includes('shows')) {
    reTagSearch();
    // The imported notification bookkeeping describes the device that made the backup.
    // Start this device's Episode Notifications over for the new set of shows.
    await Notifications.cancelAllScheduledNotificationsAsync();
    resetNotifySchedule(db);
    checkForShowUpdatesAndNotify().catch((error) =>
      console.error('Notification check after import failed:', error)
    );
  }
  return { sections, ...counts };
};

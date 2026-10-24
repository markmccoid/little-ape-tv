import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import { tvGetShowDetails, tvGetShowSeasonDetails } from '@markmccoid/tmdb_api';
import { formatEpoch, getEpochwithTime } from './utils';
import { BackgroundRunLog, settings$ } from '~/store/store-settings';
import { getWatchProviders } from '~/data/query.shows';
import { Alert } from 'react-native';
import { dbKeys } from '~/data/dbKeys';
import { databaseReady, getDb } from '~/db/client';
import {
  clearWatchProviders,
  daysUntil,
  markProvidersChecked,
  nextCheckOffset,
  planEpisodeNotification,
  resetNotifySchedule,
  SCHEDULE_WINDOW_DAYS,
  seasonEpisodeLabel,
  selectShowsDueForNotifyCheck,
  selectShowsDueForProviderCheck,
  updateNotifyFields,
  upsertNotificationHistory,
  type NotifyCandidate,
  type NotifyFields,
} from '~/db/notifications';
import type { Db } from '~/db/types';
import {
  cancelEpisodeNotification,
  EPISODE_CATEGORY,
  episodeNotificationId,
  registerNotificationCategories,
} from './episodeNotifications';
import { queryClient } from './queryClient';

const CHECK_NEW_EPISODES_TASK = 'check-new-episodes';
const UPDATE_WATCH_PROVIDERS = 'update-watch-providers';

// Define the background tasks
TaskManager.defineTask(CHECK_NEW_EPISODES_TASK, async () => {
  try {
    await checkForShowUpdatesAndNotify(BACKGROUND_CHECK_LIMIT);
    return BackgroundTask.BackgroundTaskResult.Success; // Changed return type
  } catch (error) {
    console.error('Background task failed:', error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});
TaskManager.defineTask(UPDATE_WATCH_PROVIDERS, async () => {
  try {
    await checkForProviderUpdates();
    return BackgroundTask.BackgroundTaskResult.Success; // Changed return type
  } catch (error) {
    console.error('Background task failed:', error);
    logBackgroundRun({ numShows: -1, type: 'notify-ERROR', detail: String(error) });
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

// NOTE: Per expo docs the last minimum interval is used for ALL background tasks
export async function registerBackgroundTask() {
  try {
    // Register both tasks with the same minimum interval (6 hours)
    // This is required by Expo's background task system
    await BackgroundTask.registerTaskAsync(CHECK_NEW_EPISODES_TASK, {
      minimumInterval: 60 * 6, // 6 hours in minutes
    });
    await BackgroundTask.registerTaskAsync(UPDATE_WATCH_PROVIDERS, {
      minimumInterval: 60 * 6, // Must match the first task's interval
    });
  } catch (error) {
    console.error('Failed to register background task:', error);
  }
}
//~ ------------------------------------------
//~ Notification Checks for the Saved Shows that are due (see isDueForNotifyCheck),
//~ most urgent first, at most `limit` of them.  Each check refreshes the show's
//~ status and next air date, then schedules, moves or cancels its Episode
//~ Notification (see planEpisodeNotification).
//~ Runs in the background too: writes SQLite directly; the app refreshes its show
//~ queries when it returns to the foreground.
//~ ------------------------------------------
export const BACKGROUND_CHECK_LIMIT = 40;
export const FOREGROUND_CHECK_LIMIT = 100;
const FOREGROUND_CHECK_HOURS = 4;

let runningCheck: Promise<void> | undefined;
let lastCheckEpoch = 0;

export function checkForShowUpdatesAndNotify(limit = FOREGROUND_CHECK_LIMIT) {
  // A cold start and a foreground return can overlap; share the run
  if (!runningCheck) {
    runningCheck = runNotificationChecks(limit).finally(() => {
      runningCheck = undefined;
    });
  }
  return runningCheck;
}

//~ Called when the app returns to the foreground
export const checkForShowUpdatesIfStale = () => {
  if (getEpochwithTime() - lastCheckEpoch < FOREGROUND_CHECK_HOURS * 3600) return;
  return checkForShowUpdatesAndNotify(FOREGROUND_CHECK_LIMIT);
};

async function runNotificationChecks(limit: number) {
  await databaseReady();
  await registerNotificationCategories();
  lastCheckEpoch = getEpochwithTime();
  const db = getDb();
  // no time information just date (unix seconds)
  const today = formatEpoch(Date.now());

  const dueShows = selectShowsDueForNotifyCheck(db, today, limit);
  logBackgroundRun({ numShows: dueShows.length, type: 'notify' });

  for (const show of dueShows) {
    try {
      await checkShow(db, show, today);
    } catch (error) {
      console.error(`Error checking show ${show.id}:`, error);
      // Try again tomorrow
      updateNotifyFields(db, show.id, { dateLastNotifyChecked: today, nextNotifyOffset: 1 });
    }
  }
  refreshDbQueries();
}

async function checkShow(db: Db, show: NotifyCandidate, today: number) {
  const currentEpoch = getEpochwithTime();
  const { data } = await tvGetShowDetails(parseInt(show.id));
  const { nextAirDate, nextEpisodeToAir } = data;
  const airDateEpoch = nextAirDate?.epoch ?? null;

  const label = nextEpisodeToAir
    ? await airDayLabel(
        show.id,
        nextEpisodeToAir.seasonNumber,
        nextEpisodeToAir.episodeNumber,
        airDateEpoch
      )
    : undefined;
  const plan = planEpisodeNotification({
    show,
    airDateEpoch,
    label,
    todayEpoch: today,
    currentEpoch,
    notifyTime: settings$.notificationTime.peek(),
  });

  const fields: NotifyFields = {
    showStatus: data.status ?? null,
    nextAirDate: airDateEpoch,
    dateLastNotifyChecked: today,
    nextNotifyOffset: nextCheckOffset(airDateEpoch, today),
  };
  let historyText = airDateEpoch ? `Next Air Date-${nextAirDate.formatted}` : 'NO NEXT AIR DATE';

  if (plan.action === 'cancel') {
    await cancelEpisodeNotification(show.id);
    fields.dateLastNotified = null;
    fields.lastNotifySeasonEpisode = null;
    historyText = `CANCELED - ${historyText}`;
  } else if (plan.action === 'schedule') {
    const body = `${nextAirDate.formatted} - ${plan.label}`;
    await Notifications.scheduleNotificationAsync({
      identifier: episodeNotificationId(show.id),
      content: {
        title: `New Episode${plan.label.includes('-') ? 's' : ''}: ${show.name}`,
        body,
        data: { showId: show.id },
        categoryIdentifier: EPISODE_CATEGORY,
      },
      trigger:
        plan.fireEpoch === null
          ? null
          : {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(plan.fireEpoch * 1000),
            },
    });
    const sendEpoch = plan.fireEpoch ?? currentEpoch;
    fields.dateLastNotified = sendEpoch;
    fields.lastNotifySeasonEpisode = plan.label;
    upsertNotificationHistory(db, {
      showId: show.id,
      season: nextEpisodeToAir?.seasonNumber ?? 0,
      episode: nextEpisodeToAir?.episodeNumber ?? 0,
      dateSent: sendEpoch,
      dateChecked: currentEpoch,
      dateLastNotify: today,
      text: body,
      otherInfo: `Status: ${data.status} | Next check in ${fields.nextNotifyOffset} days`,
    });
    updateNotifyFields(db, show.id, fields);
    return;
  }

  updateNotifyFields(db, show.id, fields);
  upsertNotificationHistory(db, {
    showId: show.id,
    season: 0,
    episode: 0,
    dateChecked: currentEpoch,
    text:
      plan.action === 'keep' && show.lastNotifySeasonEpisode
        ? `KEPT ${show.lastNotifySeasonEpisode}`
        : historyText,
    otherInfo: `Status: ${data.status} | Next check in ${fields.nextNotifyOffset} days`,
  });
}

//~ The episode label for the air day: every episode of the season airing that
//~ day, so a season drop is one notification.  Only fetches the season when the
//~ air date is inside the scheduling window.
async function airDayLabel(
  showId: string,
  season: number,
  episode: number,
  airDateEpoch: number | null
) {
  if (!airDateEpoch || daysUntil(airDateEpoch, formatEpoch(Date.now())) > SCHEDULE_WINDOW_DAYS) {
    return seasonEpisodeLabel(season, [episode]);
  }
  try {
    const { data } = await tvGetShowSeasonDetails(parseInt(showId), season);
    const sameDay = data.episodes
      .filter((el) => el?.airDate?.epoch === airDateEpoch)
      .map((el) => el.episodeNumber);
    return seasonEpisodeLabel(season, sameDay.length ? sameDay : [episode]);
  } catch {
    return seasonEpisodeLabel(season, [episode]);
  }
}

//~ ------------------------------------------
//~ One-time switch to scheduled-ahead Episode Notifications: drop every
//~ notification the old checks scheduled and start each show's checks over.
//~ ------------------------------------------
const NOTIFY_SCHEDULE_VERSION = 2;
export const migrateNotifySchedule = async () => {
  if ((settings$.notifyScheduleVersion.peek() ?? 1) >= NOTIFY_SCHEDULE_VERSION) return;
  await databaseReady();
  await Notifications.cancelAllScheduledNotificationsAsync();
  resetNotifySchedule(getDb());
  settings$.notifyScheduleVersion.set(NOTIFY_SCHEDULE_VERSION);
};

//# ------------------------
//# Refresh Watch Providers for shows not checked in the last 10 days
//# ------------------------
export const checkForProviderUpdates = async () => {
  await databaseReady();
  const db = getDb();
  const today = formatEpoch(Date.now());

  const showIds = selectShowsDueForProviderCheck(db, today);
  for (const showId of showIds) {
    markProvidersChecked(db, showId, today);
    await getWatchProviders(showId);
  }
  logBackgroundRun({ numShows: showIds.length, type: 'provider' });
  refreshDbQueries();
};

//# REMOVE AFTER TEST - Clear stream update dates
export const clearStreamUpdatedEpoch = () => {
  clearWatchProviders(getDb());
  refreshDbQueries();
};

//~ Keep the last 25 runs
const logBackgroundRun = (run: Omit<BackgroundRunLog, 'dateTimeEpoch'>) => {
  const existingRuns = settings$.backgroundRunLog.peek() || [];
  settings$.backgroundRunLog.set(
    [...existingRuns, { dateTimeEpoch: getEpochwithTime(), ...run }].slice(-25)
  );
};

const refreshDbQueries = () => queryClient.invalidateQueries({ queryKey: dbKeys.all });

//# REMOVE TASK
export const removeBackgroundTask = async (taskName: string) => {
  try {
    await BackgroundTask.unregisterTaskAsync(taskName);
    Alert.alert(`Removal of Background Task ${taskName} complete`);
  } catch (e) {
    Alert.alert(`Removal of Background Task ${taskName} failed: ${e}`);
  }
};

export const getBGTaskStatus = async () => {
  const status = await BackgroundTask.getStatusAsync();
  // console.log('STT', status);
  Alert.alert(`BG Status is ${status === 1 ? 'Restricted' : 'Available'}`);
};

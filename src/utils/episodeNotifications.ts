import * as Notifications from 'expo-notifications';

//~ -----------------------------------------------
//~ Episode Notification plumbing shared by the Notification Checks, the
//~ Notify toggle and the notification observer.
//~ Each Saved Show has at most one pending Episode Notification, so its
//~ identifier is derived from the show id and rescheduling replaces it.
//~ -----------------------------------------------
export const EPISODE_CATEGORY = 'episode';
export const STOP_NOTIFY_ACTION = 'stop-notify';

export const episodeNotificationId = (showId: string) => `episode-${showId}`;

export const cancelEpisodeNotification = (showId: string) =>
  Notifications.cancelScheduledNotificationAsync(episodeNotificationId(showId));

//~ Long-press actions on an Episode Notification.  The action opens the app
//~ because iOS drops the response for a killed app when it doesn't.
let categoriesRegistered = false;
export const registerNotificationCategories = async () => {
  if (categoriesRegistered) return;
  await Notifications.setNotificationCategoryAsync(EPISODE_CATEGORY, [
    {
      identifier: STOP_NOTIFY_ACTION,
      buttonTitle: 'Stop notifying for this show',
      options: { isDestructive: true, opensAppToForeground: true },
    },
  ]);
  categoriesRegistered = true;
};

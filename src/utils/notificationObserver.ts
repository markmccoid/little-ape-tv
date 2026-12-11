import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';

import { updateShowNotify } from '~/data/actions.savedShows';

import { STOP_NOTIFY_ACTION } from './episodeNotifications';
import { openShowDetail } from './openShowDetail';

//~ Notifications carry { showId }. Ones scheduled before that change only
//~ carry { url } (little-ape-tv:///<showId>), so pull the id from its path.
const getShowId = (notification: Notifications.Notification) => {
  const data = notification?.request?.content?.data;
  if (data?.showId != null) return String(data.showId);
  if (typeof data?.url === 'string') {
    return data.url.split('?')[0].split('/').filter(Boolean).pop();
  }
};

//~ -----------------------------------------------
//~ This is called in the top level _layout.tsx
//~ It will monitor for when a user clicks on a notification
//~ and open that show's TV Detail with Back returning to Home.
//~ The "Stop notifying" action also turns the show's Notify off.
//~ `ready` is false until the router's screens are mounted.
//~ -----------------------------------------------
export default function useNotificationObserver(ready: boolean) {
  // A cold-start tap can be reported by both getLastNotificationResponse
  // and the listener, so only handle each one once
  const handledIds = useRef(new Set<string>());

  useEffect(() => {
    if (!ready) return;

    function redirect(response: Notifications.NotificationResponse) {
      const { notification } = response;
      const key = `${notification.request.identifier}-${notification.date}`;
      if (handledIds.current.has(key)) return;
      handledIds.current.add(key);

      const showId = getShowId(notification);
      if (!showId) return;
      // "Stop notifying for this show": turn Notify off, then show it on TV Detail
      if (response.actionIdentifier === STOP_NOTIFY_ACTION) updateShowNotify(showId, false);
      openShowDetail(showId, 'home');
    }

    // Handle the tap that opened the app from a killed state
    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse) {
      redirect(lastResponse);
      Notifications.clearLastNotificationResponse();
    }

    // Listen for notification taps when app is in foreground/background
    const subscription = Notifications.addNotificationResponseReceivedListener(redirect);

    return () => {
      subscription.remove();
    };
  }, [ready]);
}

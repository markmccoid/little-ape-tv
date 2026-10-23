import { router } from 'expo-router';

const RETURN_TABS = {
  home: '/(authed)/(tabs)/(home)',
  search: '/(authed)/(tabs)/(search)',
} as const;

//~~ ------------------------------------------------------
//~ Open the TV Detail screen from outside the normal app flow
//~ (shared deep links, notification taps). Pops back to the tabs,
//~ selects the tab that Back should return to, then pushes Detail.
//~ Relies on (authed) having '(tabs)' as its initialRouteName so the
//~ tabs exist beneath Detail on a cold start.
//~~ ------------------------------------------------------
export const openShowDetail = (showId: string, returnTo: keyof typeof RETURN_TABS) => {
  // dismissTo pops back to the tabs but leaves the current tab selected
  router.dismissTo(RETURN_TABS[returnTo]);
  router.navigate(RETURN_TABS[returnTo]);
  router.push({ pathname: '/[showid]', params: { showid: showId } });
};

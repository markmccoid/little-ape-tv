import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { search$ } from '~/store/store-search';

//~~ ------------------------------------------------------
//~ Target of the deep link created when sharing a show
//~ (little-ape-tv://share/<showid>?title=<name>).
//~ Builds the stack Search -> TV Detail so the back button
//~ lands on the Search screen with the show's title searched.
//~~ ------------------------------------------------------
const SharedShowRoute = () => {
  const router = useRouter();
  const { showid, title } = useLocalSearchParams<{ showid: string; title?: string }>();

  useEffect(() => {
    search$.assign({ searchVal: title ?? '', searchType: 'title' });
    router.replace('/(authed)/(tabs)/(search)');
    router.push({ pathname: '/[showid]', params: { showid } });
  }, [showid, title]);

  return null;
};

export default SharedShowRoute;

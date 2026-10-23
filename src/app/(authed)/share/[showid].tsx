import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { search$ } from '~/store/store-search';
import { openShowDetail } from '~/utils/openShowDetail';

//~~ ------------------------------------------------------
//~ Target of the deep link created when sharing a show
//~ (little-ape-tv://share/<showid>?title=<name>).
//~ Builds the stack Search -> TV Detail so the back button
//~ lands on the Search screen with the show's title searched.
//~~ ------------------------------------------------------
const SharedShowRoute = () => {
  const { showid, title } = useLocalSearchParams<{ showid: string; title?: string }>();

  useEffect(() => {
    search$.assign({ searchVal: title ?? '', searchType: 'title' });
    openShowDetail(showid, 'search');
  }, [showid, title]);

  return null;
};

export default SharedShowRoute;

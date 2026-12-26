import { router } from 'expo-router';

import { filterCriteria$, type FilterCriteria } from '~/store/store-filterCriteria';

const LIBRARY = '/(authed)/(tabs)/library' as const;

//~~ ------------------------------------------------------
//~ Leave Home for the Library tab with a given filter on.
//~ Replaces whatever filter the Library had; the sort is kept.
//~~ ------------------------------------------------------
export const openLibrary = (filter: FilterCriteria['baseFilters'] = {}) => {
  filterCriteria$.nameFilter.showName.set('');
  filterCriteria$.actionClearAllCriteria();
  filterCriteria$.baseFilters.assign(filter);
  router.navigate(LIBRARY);
};

//~ Saved Filters bring their own sort
export const openLibraryWithSavedFilter = (filterId: string) => {
  filterCriteria$.nameFilter.showName.set('');
  filterCriteria$.applySavedFilter(filterId);
  router.navigate(LIBRARY);
};

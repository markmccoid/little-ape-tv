import { use$ } from '@legendapp/state/react';
import { Stack } from 'expo-router';

import FilterHeaderIcon from '~/components/shows/savedshows/FilterHeaderIcon';
import { filterCriteria$ } from '~/store/store-filterCriteria';
import { useCustomTheme } from '~/utils/customColorTheme';
import { openLibraryWithSavedFilter } from '~/utils/openLibrary';

export default function LibraryLayout() {
  const { colors } = useCustomTheme();
  const pinnedFilters = use$(filterCriteria$.savedFilters).filter((filter) => filter.favorite);
  return (
    <Stack
      screenOptions={{
        // iOS 26 draws screen content under a translucent bar. An opaque header
        // makes the stack inset the screen below the bar.
        headerTransparent: false,
        headerStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen
        name="index"
        options={{ headerShown: true, headerRight: () => <FilterHeaderIcon /> }}>
        <Stack.Toolbar placement="left">
          <Stack.Toolbar.Menu
            icon="bookmark"
            title="Saved Filters"
            accessibilityLabel="Saved Filters"
            tintColor={colors.primary}
            hidden={pinnedFilters.length === 0}>
            {pinnedFilters.map((filter) => (
              <Stack.Toolbar.MenuAction
                key={filter.id}
                onPress={() => openLibraryWithSavedFilter(filter.id)}>
                {filter.name}
              </Stack.Toolbar.MenuAction>
            ))}
          </Stack.Toolbar.Menu>
        </Stack.Toolbar>
      </Stack.Screen>
      <Stack.Screen
        name="filtermodal"
        options={{
          headerShown: true,
          title: 'Filter Shows',
          presentation: 'modal',
        }}
      />
    </Stack>
  );
}

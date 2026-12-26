import { Stack } from 'expo-router';
import type { NativeStackNavigationOptions } from 'expo-router';
import { useCustomTheme } from '~/utils/customColorTheme';

// Keep the tabs beneath screens opened directly by a deep link or
// notification on a cold start, so Back has somewhere to go
export const unstable_settings = {
  initialRouteName: '(tabs)',
};

export default function AuthedLayout() {
  const { colors } = useCustomTheme();

  // TV Detail and Person screens are registered directly in this stack
  // ("[showid]/index", "[showid]/[personid]/index", ...) rather than in nested
  // [showid] / [personid] stacks. expo-router's zoom transition only reaches the
  // route the push lands on; a nested stack would leave the zoom id on its inner
  // index route and no zoom would run. URLs are unchanged.
  const detailScreenOptions: NativeStackNavigationOptions = {
    headerShown: true,
    // iOS 26 draws screen content under a translucent bar. An opaque header
    // makes the stack inset the screen below the bar.
    headerTransparent: false,
    headerStyle: { backgroundColor: colors.background },
    // Chevron only, no "Back" label.
    headerBackButtonDisplayMode: 'minimal',
  };

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="settings"
        options={{ headerShown: false, presentation: 'fullScreenModal' }}
      />
      <Stack.Screen name="[showid]/index" options={detailScreenOptions} />
      <Stack.Screen
        name="[showid]/[personid]/index"
        options={{ ...detailScreenOptions, title: '' }}
      />
      <Stack.Screen
        name="[showid]/detailimagemodal"
        options={{
          ...detailScreenOptions,
          presentation: 'modal',
          title: 'Images',
        }}
      />
      {/* NO LONGER USED - Use the seasonslistmodal at the root so we can access anywhere */}
      <Stack.Screen
        name="[showid]/seasonslist"
        options={{
          presentation: 'modal',
          title: 'Seasons',
          headerShown: false,
        }}
      />
      <Stack.Screen name="share/[showid]" options={{ headerShown: false, animation: 'none' }} />
      <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      <Stack.Screen
        name="seasonslistmodal"
        options={{
          presentation: 'modal',
          title: 'Seasons',
          headerShown: false,
        }}
      />
      {/* Lineup screens live here so Home, TV Detail and Settings can all open them */}
      <Stack.Screen name="lineupeditor" options={{ presentation: 'modal', title: 'Lineup' }} />
      <Stack.Screen
        name="lineupaddshows"
        options={{ presentation: 'modal', title: 'Add Shows', headerTransparent: true }}
      />
      <Stack.Screen
        name="showlineups"
        options={{
          presentation: 'formSheet',
          title: 'Lineups',
          sheetAllowedDetents: [0.5, 1],
          sheetGrabberVisible: true,
        }}
      />
    </Stack>
  );
}

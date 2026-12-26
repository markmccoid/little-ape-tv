import { Stack } from 'expo-router';

import { useCustomTheme } from '~/utils/customColorTheme';

export default function HomeLayout() {
  const { colors } = useCustomTheme();
  return (
    // The content scrolls under the bar, so iOS 26 can draw its glass buttons and edge fade
    <Stack
      screenOptions={{
        headerTransparent: true,
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Lineups',
          headerLargeTitleEnabled: true,
          headerLargeTitleStyle: { color: colors.text },
        }}
      />
      <Stack.Screen name="lineup/[lineupId]" options={{ title: '' }} />
    </Stack>
  );
}

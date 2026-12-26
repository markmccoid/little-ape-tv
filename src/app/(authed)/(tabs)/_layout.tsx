import { NativeTabs } from 'expo-router/native-tabs';

import { useCustomTheme } from '~/utils/customColorTheme';

//~ The system tab bar: Liquid Glass on iOS 26, and it shrinks while scrolling down
export default function TabLayout() {
  const { colors } = useCustomTheme();
  return (
    <NativeTabs tintColor={colors.primary} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'rectangle.stack', selected: 'rectangle.stack.fill' }}
        />
        <NativeTabs.Trigger.Label>Lineups</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="library">
        <NativeTabs.Trigger.Icon sf={{ default: 'tv', selected: 'tv.fill' }} />
        <NativeTabs.Trigger.Label>Library</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* The search role puts this in its own button at the end of the bar */}
      <NativeTabs.Trigger name="(search)" role="search">
        <NativeTabs.Trigger.Icon sf="plus.magnifyingglass" />
        <NativeTabs.Trigger.Label>Add Show</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

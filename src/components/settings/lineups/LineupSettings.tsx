import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { useCallback } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';

import { updateLineupOnHome, updateLineupOrder } from '~/data/actions.lineups';
import { useLineups } from '~/data/query.lineups';
import { formatSlot } from '~/db/lineupSlots';
import type { Lineup } from '~/db/lineups';
import { useCustomTheme } from '~/utils/customColorTheme';

const LineupSettingsItem = ({ lineup }: { lineup: Lineup }) => {
  const { colors } = useCustomTheme();
  return (
    <View
      className="flex-row items-center gap-3 px-3 py-3"
      style={{ backgroundColor: colors.card, borderRadius: 18, borderCurve: 'continuous' }}>
      <Sortable.Handle>
        <View accessible className="p-1" accessibilityLabel={`Reorder ${lineup.name}`}>
          <SymbolView name="line.3.horizontal" size={20} tintColor={`${colors.text}80`} />
        </View>
      </Sortable.Handle>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Edits this Lineup"
        onPress={() => router.push({ pathname: '/lineupeditor', params: { lineupId: lineup.id } })}
        className="flex-1 active:opacity-60">
        <Text numberOfLines={1} className="text-lg font-semibold text-text">
          {lineup.name}
        </Text>
        <Text className="text-sm text-text opacity-70">
          {`${lineup.showCount} ${lineup.showCount === 1 ? 'show' : 'shows'}`}
        </Text>
        {lineup.slots.map((slot) => (
          <View key={slot.id} className="flex-row items-center gap-1">
            <SymbolView name="clock.fill" size={12} tintColor={colors.primary} />
            <Text className="shrink text-sm font-medium text-primary">{formatSlot(slot)}</Text>
          </View>
        ))}
      </Pressable>
      <Switch
        accessibilityLabel={`Show ${lineup.name} on Home`}
        value={lineup.showOnHome}
        // Switch sets its own alignSelf on iOS
        style={{ alignSelf: 'center' }}
        trackColor={{ true: colors.buttonDarker }}
        onValueChange={(showOnHome) => updateLineupOnHome(lineup.id, showOnHome)}
      />
    </View>
  );
};

//~ Every Lineup in its default Home order: drag to reorder, switch to show or hide
const LineupSettings = () => {
  const { colors } = useCustomTheme();
  const scrollableRef = useAnimatedRef<Animated.ScrollView>();
  const lineups = useLineups();
  const renderItem = useCallback<SortableGridRenderItem<Lineup>>(
    ({ item }) => <LineupSettingsItem lineup={item} />,
    []
  );

  return (
    <>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon="plus"
          accessibilityLabel="New Lineup"
          onPress={() => router.push('/lineupeditor')}
        />
      </Stack.Toolbar>
      <Animated.ScrollView
        ref={scrollableRef}
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        <Text className="px-1 pb-3 text-sm text-text opacity-70">
          {lineups.length === 0
            ? 'Tap + to make your first Lineup.'
            : 'Drag to set the order on Home. The switch shows or hides a Lineup there. A Lineup in Prime Time moves to the top.'}
        </Text>
        <Sortable.Grid
          columns={1}
          data={lineups}
          renderItem={renderItem}
          keyExtractor={(lineup) => lineup.id}
          rowGap={10}
          customHandle
          hapticsEnabled
          scrollableRef={scrollableRef}
          onDragEnd={({ indexToKey }) => updateLineupOrder(indexToKey)}
        />
      </Animated.ScrollView>
    </>
  );
};

export default LineupSettings;

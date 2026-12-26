import { router, Stack, useNavigation } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';

import LineupGridItem from './LineupGridItem';

import { updateLineupShowOrder } from '~/data/actions.lineups';
import { useLineup, useLineupShows } from '~/data/query.lineups';
import type { LineupShow } from '~/db/lineups';
import { useCustomTheme } from '~/utils/customColorTheme';

//~ A whole Lineup, two across.  Hold a poster and drag to reorder.
//~ Every card is mounted (react-native-sortables does not virtualize), so cards stay light.
const LineupGrid = ({ lineupId }: { lineupId: string }) => {
  const { colors } = useCustomTheme();
  const scrollableRef = useAnimatedRef<Animated.ScrollView>();
  const lineup = useLineup(lineupId);
  const shows = useLineupShows(lineupId);
  const [isEditing, setIsEditing] = useState(false);
  const navigation = useNavigation();

  // Deleted from the editor, which opens on top of this screen
  const isDeleted = !lineup;
  useEffect(() => {
    if (isDeleted) navigation.goBack();
  }, [isDeleted, navigation]);

  const renderItem = useCallback<SortableGridRenderItem<LineupShow>>(
    ({ item }) => <LineupGridItem show={item} lineupId={lineupId} isEditing={isEditing} />,
    [lineupId, isEditing]
  );
  const addShows = () => router.push({ pathname: '/lineupaddshows', params: { lineupId } });

  return (
    <>
      <Stack.Screen options={{ title: lineup?.name ?? 'Lineup' }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="Add Shows" onPress={addShows} />
        <Stack.Toolbar.Button
          icon={isEditing ? 'checkmark' : 'minus.circle'}
          accessibilityLabel={isEditing ? 'Done' : 'Remove Shows'}
          hidden={shows.length === 0 && !isEditing}
          onPress={() => setIsEditing((editing) => !editing)}
        />
        <Stack.Toolbar.Button
          icon="slider.horizontal.3"
          accessibilityLabel="Edit Lineup"
          onPress={() => router.push({ pathname: '/lineupeditor', params: { lineupId } })}
        />
      </Stack.Toolbar>
      <Animated.ScrollView
        ref={scrollableRef}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 }}>
        {shows.length === 0 ? (
          <View className="items-center gap-3 pt-24">
            <SymbolView name="popcorn" size={54} tintColor={colors.primary} />
            <Text className="text-2xl font-bold text-text">No Shows Yet</Text>
            <Pressable
              onPress={addShows}
              className="rounded-full bg-primary px-6 py-3 active:opacity-70">
              <Text className="text-lg font-semibold text-primarytext">Add Shows</Text>
            </Pressable>
          </View>
        ) : (
          <Sortable.Grid
            columns={2}
            data={shows}
            renderItem={renderItem}
            keyExtractor={(show) => show.id}
            rowGap={18}
            columnGap={14}
            scrollableRef={scrollableRef}
            hapticsEnabled
            onDragEnd={({ indexToKey }) => updateLineupShowOrder(lineupId, indexToKey)}
          />
        )}
      </Animated.ScrollView>
    </>
  );
};

export default LineupGrid;

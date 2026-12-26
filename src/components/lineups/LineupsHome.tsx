import { use$ } from '@legendapp/state/react';
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import LineupRow from './LineupRow';

import { useHomeLineups, useLineups, useUnassignedCount } from '~/data/query.lineups';
import { useTags } from '~/data/query.savedShows';
import { filterCriteria$ } from '~/store/store-filterCriteria';
import { useCustomTheme } from '~/utils/customColorTheme';
import { openLibrary, openLibraryWithSavedFilter } from '~/utils/openLibrary';

const newLineup = () => router.push('/lineupeditor');
const editLineups = () => router.push('/(authed)/settings/lineups', { withAnchor: true });

const LineupsHome = () => {
  const { colors } = useCustomTheme();
  const lineups = useHomeLineups();
  const hasLineups = useLineups().length > 0;
  const unassignedCount = useUnassignedCount();
  const tags = useTags();
  const pinnedFilters = use$(filterCriteria$.savedFilters).filter((filter) => filter.favorite);

  return (
    <>
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button
          icon="gearshape"
          accessibilityLabel="Settings"
          onPress={() => router.push('/settings')}
        />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        {/* The way out of Lineups: each choice opens the Library already filtered */}
        <Stack.Toolbar.Menu
          icon="line.3.horizontal.decrease"
          title="Browse Library"
          accessibilityLabel="Browse Library">
          <Stack.Toolbar.MenuAction icon="square.grid.2x2" onPress={() => openLibrary()}>
            All Shows
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction
            icon="tray"
            onPress={() => openLibrary({ filterIsInLineup: 'exclude' })}>
            Not in a Lineup
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.Menu icon="tag" title="By Tag" hidden={tags.length === 0}>
            {tags.map((tag) => (
              <Stack.Toolbar.MenuAction
                key={tag.id}
                onPress={() => openLibrary({ includeTags: [tag.id] })}>
                {tag.name}
              </Stack.Toolbar.MenuAction>
            ))}
          </Stack.Toolbar.Menu>
          <Stack.Toolbar.Menu inline title="Saved Filters" hidden={pinnedFilters.length === 0}>
            {pinnedFilters.map((filter) => (
              <Stack.Toolbar.MenuAction
                key={filter.id}
                onPress={() => openLibraryWithSavedFilter(filter.id)}>
                {filter.name}
              </Stack.Toolbar.MenuAction>
            ))}
          </Stack.Toolbar.Menu>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="Lineup options">
          <Stack.Toolbar.MenuAction icon="plus" onPress={newLineup}>
            New Lineup
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="list.bullet" onPress={editLineups}>
            Edit Lineups
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 24, gap: 26 }}>
        {lineups.map((lineup, index) => (
          // Rows slide into place when Prime Time starts or ends
          <Animated.View key={lineup.id} layout={LinearTransition.duration(300)}>
            <LineupRow lineup={lineup} isLead={index === 0} />
          </Animated.View>
        ))}
        {lineups.length > 0 && unassignedCount > 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={() => openLibrary({ filterIsInLineup: 'exclude' })}
            className="flex-row items-center justify-between px-4 py-3 active:opacity-60"
            style={{
              marginHorizontal: 16,
              backgroundColor: colors.card,
              borderRadius: 18,
              borderCurve: 'continuous',
            }}>
            <Text className="text-base text-text">
              {unassignedCount === 1
                ? '1 show isn’t in a Lineup'
                : `${unassignedCount} shows aren’t in a Lineup`}
            </Text>
            <SymbolView
              name="chevron.right"
              size={14}
              weight="semibold"
              tintColor={`${colors.text}80`}
            />
          </Pressable>
        )}
        {lineups.length === 0 && (
          <View className="items-center gap-3 px-8 pt-24">
            <SymbolView name="rectangle.stack" size={54} tintColor={colors.primary} />
            <Text className="text-center text-2xl font-bold text-text">
              {hasLineups ? 'Every Lineup Is Hidden' : 'Build Your First Lineup'}
            </Text>
            <Text className="text-center text-base text-text">
              {hasLineups
                ? 'Turn on Show on Home for a Lineup to see it here.'
                : 'A Lineup is a row of shows you choose. Put a show in as many as you like, and give a Lineup a Prime Time to bring it to the top when you want it.'}
            </Text>
            <Pressable
              onPress={hasLineups ? editLineups : newLineup}
              className="mt-2 rounded-full bg-primary px-6 py-3 active:opacity-70">
              <Text className="text-lg font-semibold text-primarytext">
                {hasLineups ? 'Edit Lineups' : 'New Lineup'}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </>
  );
};

export default LineupsHome;

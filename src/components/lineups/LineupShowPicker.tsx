import { LegendList } from '@legendapp/list/react-native';
import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import TagFilterMenu from './TagFilterMenu';

import NoShowsFound from '~/components/search/NoShowsFound';
import { addShowsToLineup, removeShowFromLineup } from '~/data/actions.lineups';
import { useLineup, useLineupShowIds } from '~/data/query.lineups';
import { useTags } from '~/data/query.savedShows';
import { getDb } from '~/db/client';
import { selectShowList, type ShowListItem } from '~/db/showList';
import { useCustomTheme } from '~/utils/customColorTheme';

const missingPosterURI = require('../../../assets/missingPoster.png');

const byName = [{ sortField: 'name', sortDirection: 'asc' as const, active: true, position: 1 }];

//~ Tick shows in and out of one Lineup.  Each tap is saved right away.
const LineupShowPicker = ({ lineupId }: { lineupId: string }) => {
  const { colors } = useCustomTheme();
  const lineup = useLineup(lineupId);
  const showIds = useLineupShowIds(lineupId);
  const memberIds = useMemo(() => new Set(showIds), [showIds]);
  const tags = useTags();
  const [search, setSearch] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const selectedTags = tags.filter((tag) => tagIds.includes(tag.id));
  const isNarrowed = unassignedOnly || selectedTags.length > 0;

  const toggleTag = (tagId: string) =>
    setTagIds((current) =>
      current.includes(tagId) ? current.filter((id) => id !== tagId) : [...current, tagId]
    );

  // Read once per search or filter on purpose, not through React Query: with
  // "Not in a Lineup" a show must stay on screen after it is ticked.
  const shows = useMemo(
    () =>
      selectShowList(getDb(), {
        showName: search,
        // Like the Library's tag filter, a show must have every chosen tag
        includeTags: tagIds,
        filterIsInLineup: unassignedOnly ? 'exclude' : 'off',
        sort: byName,
      }),
    [search, tagIds, unassignedOnly]
  );
  const missing = shows.filter((show) => !memberIds.has(show.id));

  const renderShow = ({ item }: { item: ShowListItem }) => {
    const isMember = memberIds.has(item.id);
    return (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={item.name}
        accessibilityState={{ checked: isMember }}
        onPress={() =>
          isMember ? removeShowFromLineup(lineupId, item.id) : addShowsToLineup(lineupId, [item.id])
        }
        className="flex-row items-center gap-3 px-4 py-1.5 active:opacity-60">
        <Image
          source={item.posterUrl || missingPosterURI}
          contentFit="cover"
          recyclingKey={item.id}
          style={{ width: 44, height: 66, borderRadius: 8 }}
        />
        <Text numberOfLines={2} className="flex-1 text-lg text-text">
          {item.name}
        </Text>
        <SymbolView
          name={isMember ? 'checkmark.circle.fill' : 'circle'}
          size={26}
          tintColor={isMember ? colors.buttonDarker : `${colors.text}60`}
        />
      </Pressable>
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: lineup?.name ?? 'Add Shows' }} />
      <Stack.SearchBar
        placeholder="Search by title"
        // Under the title.  iOS 26 would otherwise float it over the end of the list.
        placement="stacked"
        autoCapitalize="none"
        hideWhenScrolling={false}
        // Keeps the filter buttons in reach while searching
        hideNavigationBar={false}
        onChangeText={(event) => setSearch(event.nativeEvent.text)}
        onCancelButtonPress={() => setSearch('')}
      />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Menu
          icon="line.3.horizontal.decrease"
          title="Show"
          accessibilityLabel="Filter shows">
          <Stack.Toolbar.MenuAction isOn={!unassignedOnly} onPress={() => setUnassignedOnly(false)}>
            All Shows
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction isOn={unassignedOnly} onPress={() => setUnassignedOnly(true)}>
            Not in a Lineup
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.View hidden={tags.length === 0}>
          <TagFilterMenu
            tags={tags}
            selectedIds={selectedTags.map((tag) => tag.id)}
            onToggle={toggleTag}
            onClear={() => setTagIds([])}
          />
        </Stack.Toolbar.View>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon="checkmark"
          variant="prominent"
          tintColor={colors.buttonDarker}
          accessibilityLabel="Done"
          onPress={() => router.back()}
        />
      </Stack.Toolbar>
      <LegendList
        data={shows}
        extraData={memberIds}
        keyExtractor={(show) => show.id}
        renderItem={renderShow}
        estimatedItemSize={78}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListHeaderComponent={
          <View className="flex-row items-center justify-between px-4 pb-2 pt-1">
            <Text className="flex-1 pr-3 text-base text-text">
              {unassignedOnly ? 'Not in a Lineup' : 'All Shows'}
              {selectedTags.length > 0 && `, tagged ${selectedTags.map((t) => t.name).join(' + ')}`}
              {` (${shows.length})`}
            </Text>
            {/* Only for a narrowed list, so one tap can't add the whole library */}
            {isNarrowed && missing.length > 0 && (
              <Pressable
                onPress={() =>
                  addShowsToLineup(
                    lineupId,
                    missing.map((show) => show.id)
                  )
                }
                className="rounded-full bg-primary px-3 py-1.5 active:opacity-70">
                <Text className="font-semibold text-primarytext">{`Add All ${missing.length}`}</Text>
              </Pressable>
            )}
          </View>
        }
        ListEmptyComponent={
          // With only a filter on there is no title to search for
          search.trim() || !isNarrowed ? (
            <View className="items-center pt-10">
              <NoShowsFound searchValue={search.trim()} inModal />
            </View>
          ) : (
            <Text className="px-4 pt-10 text-center text-base text-text">No shows found.</Text>
          )
        }
      />
    </>
  );
};

export default LineupShowPicker;

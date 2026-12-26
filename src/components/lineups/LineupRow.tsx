import { Link, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import LineupPoster from './LineupPoster';

import { formatMinute, type LineupSlot } from '~/db/lineupSlots';
import type { HomeLineup } from '~/db/lineups';
import { useCustomTheme } from '~/utils/customColorTheme';

const POSTER_WIDTH = 116;
const LEAD_POSTER_WIDTH = 150;
const GAP = 12;
const EDGE = 16;

type Props = {
  lineup: HomeLineup & { activeSlot: LineupSlot | null };
  // The first row on Home gets larger posters
  isLead: boolean;
};

const LineupRow = ({ lineup, isLead }: Props) => {
  const { colors } = useCustomTheme();
  const width = isLead ? LEAD_POSTER_WIDTH : POSTER_WIDTH;
  const href = { pathname: '/lineup/[lineupId]', params: { lineupId: lineup.id } } as const;
  const moreCount = lineup.showCount - lineup.shows.length;

  return (
    <View className="gap-2">
      <Link href={href} asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${lineup.name}, ${lineup.showCount} shows`}
          accessibilityHint="Opens the whole Lineup"
          className="self-start active:opacity-60"
          style={{ paddingHorizontal: EDGE }}>
          <View className="flex-row items-center gap-1.5">
            <Text numberOfLines={1} className="shrink text-2xl font-bold text-text">
              {lineup.name}
            </Text>
            <SymbolView
              name="chevron.right"
              size={16}
              weight="bold"
              tintColor={`${colors.text}80`}
            />
          </View>
          {lineup.activeSlot && (
            <View className="flex-row items-center gap-1">
              <SymbolView name="clock.fill" size={13} tintColor={colors.primary} />
              <Text className="text-sm font-semibold text-primary">
                {`Prime Time until ${formatMinute(lineup.activeSlot.endMinute)}`}
              </Text>
            </View>
          )}
        </Pressable>
      </Link>

      {lineup.shows.length === 0 ? (
        <Pressable
          onPress={() =>
            router.push({ pathname: '/lineupaddshows', params: { lineupId: lineup.id } })
          }
          className="items-center justify-center gap-1 active:opacity-60"
          style={{
            marginLeft: EDGE,
            width,
            height: width * 1.5,
            borderRadius: 14,
            borderCurve: 'continuous',
            backgroundColor: `${colors.primary}1A`,
          }}>
          <SymbolView name="plus" size={26} tintColor={colors.primary} />
          <Text className="font-semibold text-primary">Add Shows</Text>
        </Pressable>
      ) : (
        <FlatList
          horizontal
          data={lineup.shows}
          keyExtractor={(show) => show.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: EDGE, gap: GAP }}
          renderItem={({ item }) => (
            <LineupPoster show={item} lineupId={lineup.id} lineupName={lineup.name} width={width} />
          )}
          ListFooterComponent={
            moreCount > 0 ? (
              <Link href={href} asChild>
                <Pressable
                  className="items-center justify-center active:opacity-60"
                  style={{
                    width,
                    height: width * 1.5,
                    borderRadius: 14,
                    borderCurve: 'continuous',
                    backgroundColor: `${colors.primary}1A`,
                  }}>
                  <Text className="text-2xl font-bold text-primary">{`+${moreCount}`}</Text>
                  <Text className="font-semibold text-primary">See All</Text>
                </Pressable>
              </Link>
            ) : null
          }
        />
      )}
    </View>
  );
};

export default React.memo(LineupRow);

import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Pressable, Text } from 'react-native';

import { useLineups, useShowLineupIds } from '~/data/query.lineups';
import { useCustomTheme } from '~/utils/customColorTheme';

//~ Names the Lineups a Saved Show is in; tap to change them
const ShowLineupsButton = ({ showId }: { showId: string }) => {
  const { colors } = useCustomTheme();
  const lineupIds = useShowLineupIds(showId);
  const names = useLineups()
    .filter((lineup) => lineupIds.includes(lineup.id))
    .map((lineup) => lineup.name);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Changes which Lineups this show is in"
      onPress={() => router.push({ pathname: '/showlineups', params: { showid: showId } })}
      className="mx-2 mt-2 flex-row items-center gap-2 self-start rounded-lg px-3 py-1.5 active:opacity-70"
      style={{ backgroundColor: colors.primary }}>
      <SymbolView name="rectangle.stack" size={22} tintColor={colors.primarytext} />
      <Text
        numberOfLines={1}
        className="shrink text-base font-semibold"
        style={{ color: colors.primarytext }}>
        {names.length ? names.join(', ') : 'Add to a Lineup'}
      </Text>
    </Pressable>
  );
};

export default ShowLineupsButton;

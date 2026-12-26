import dayjs from 'dayjs';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Text, View } from 'react-native';

import type { LineupShow } from '~/db/lineups';
import { useCustomTheme } from '~/utils/customColorTheme';

//~ The Library's download and watched marks, sized for a poster: next download date
//~ (or a seal when everything is downloaded) and an eye when all episodes are watched.
const PosterBadge = ({ show }: { show: LineupShow }) => {
  const { colors } = useCustomTheme();
  const nextDate =
    show.nextDlStatus === 's' && show.nextDlAirDate
      ? dayjs.unix(show.nextDlAirDate).format('MMM D')
      : null;
  const allDownloaded = show.nextDlStatus === 'a';
  if (!nextDate && !allDownloaded && !show.allWatched) return null;

  return (
    <View
      pointerEvents="none"
      className="absolute left-2 top-2 flex-row items-center gap-1 rounded-full px-2 py-1"
      style={{ backgroundColor: `${colors.card}E6`, borderCurve: 'continuous' }}>
      {nextDate && <Text className="text-xs font-semibold text-text">{nextDate}</Text>}
      {allDownloaded && (
        <SymbolView name="checkmark.seal.fill" size={15} tintColor={colors.primary} />
      )}
      {show.allWatched && <SymbolView name="eye.fill" size={15} tintColor={colors.primary} />}
    </View>
  );
};

export default PosterBadge;

import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import PosterBadge from './PosterBadge';
import ShowLinkAccessibility from './ShowLinkAccessibility';

import { removeShowFromLineup } from '~/data/actions.lineups';
import { prefetchShowDetails } from '~/data/query.shows';
import type { LineupShow } from '~/db/lineups';
import { useCustomTheme } from '~/utils/customColorTheme';
import { getBGColor } from '~/utils/utils';

const missingPosterURI = require('../../../assets/missingPoster.png');

type Props = { show: LineupShow; lineupId: string; isEditing: boolean };

//~ A show in a Lineup's grid.  A long press picks it up to reorder, so there is no
//~ context menu here; Edit shows the remove buttons instead.
const LineupGridItem = ({ show, lineupId, isEditing }: Props) => {
  const { colors } = useCustomTheme();
  const runTime = show.avgEpisodeRunTime ?? 0;
  const [runTimeColor, runTimeTextColor] = getBGColor(runTime) || ['', ''];

  return (
    <View className="gap-1.5">
      <ShowLinkAccessibility showId={show.id} label={show.name} disabled={isEditing}>
        <Link href={{ pathname: '/[showid]', params: { showid: show.id } }} asChild>
          <Link.AppleZoom>
            <Pressable
              disabled={isEditing}
              onPressIn={() => prefetchShowDetails(show.id)}
              className="w-full overflow-hidden"
              style={{
                aspectRatio: 2 / 3,
                borderRadius: 16,
                borderCurve: 'continuous',
                backgroundColor: colors.card,
              }}>
              <Image
                source={show.posterUrl || missingPosterURI}
                contentFit="cover"
                style={{ width: '100%', height: '100%', opacity: isEditing ? 0.75 : 1 }}
              />
              <PosterBadge show={show} />
            </Pressable>
          </Link.AppleZoom>
        </Link>
      </ShowLinkAccessibility>
      <View className="flex-row items-center gap-2 px-1">
        <Text numberOfLines={1} className="flex-1 font-semibold text-text">
          {show.name}
        </Text>
        <Pressable
          accessibilityLabel={`${show.name} episodes`}
          hitSlop={10}
          onPress={() =>
            router.push({ pathname: '/seasonslistmodal', params: { showid: show.id } })
          }
          className="rounded-full px-2 py-0.5 active:opacity-60"
          style={{ backgroundColor: runTimeColor }}>
          <Text className="text-xs font-semibold" style={{ color: runTimeTextColor }}>
            {runTime > 0 ? `${runTime} min` : 'Episodes'}
          </Text>
        </Pressable>
      </View>
      {isEditing && (
        <Pressable
          accessibilityLabel={`Remove ${show.name} from this Lineup`}
          hitSlop={12}
          onPress={() => removeShowFromLineup(lineupId, show.id)}
          className="absolute right-2 top-2 active:opacity-60">
          <SymbolView
            name="minus.circle.fill"
            type="palette"
            colors={['white', colors.deleteRed]}
            size={30}
          />
        </Pressable>
      )}
    </View>
  );
};

export default React.memo(LineupGridItem);

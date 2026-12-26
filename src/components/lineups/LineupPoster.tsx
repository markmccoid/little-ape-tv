import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import React from 'react';
import { Pressable } from 'react-native';

import PosterBadge from './PosterBadge';
import ShowLinkAccessibility from './ShowLinkAccessibility';

import { removeShowFromLineup } from '~/data/actions.lineups';
import { prefetchShowDetails } from '~/data/query.shows';
import type { LineupShow } from '~/db/lineups';
import { useCustomTheme } from '~/utils/customColorTheme';

const missingPosterURI = require('../../../assets/missingPoster.png');

type Props = {
  show: LineupShow;
  lineupId: string;
  lineupName: string;
  width: number;
};

//~ A show on Home.  Tap zooms into TV Detail; a long press opens the menu.
const LineupPoster = ({ show, lineupId, lineupName, width }: Props) => {
  const { colors } = useCustomTheme();
  return (
    <ShowLinkAccessibility showId={show.id} label={show.name}>
      <Link href={{ pathname: '/[showid]', params: { showid: show.id } }} asChild>
        <Link.Trigger withAppleZoom>
          <Pressable
            onPressIn={() => prefetchShowDetails(show.id)}
            className="overflow-hidden"
            style={{
              width,
              height: width * 1.5,
              borderRadius: 14,
              borderCurve: 'continuous',
              backgroundColor: colors.card,
            }}>
            <Image
              source={show.posterUrl || missingPosterURI}
              contentFit="cover"
              recyclingKey={show.id}
              style={{ width: '100%', height: '100%' }}
            />
            <PosterBadge show={show} />
          </Pressable>
        </Link.Trigger>
        <Link.Menu title={show.name}>
          <Link.MenuAction
            icon="list.number"
            onPress={() =>
              router.push({ pathname: '/seasonslistmodal', params: { showid: show.id } })
            }>
            Episodes
          </Link.MenuAction>
          <Link.MenuAction
            icon="rectangle.stack"
            onPress={() => router.push({ pathname: '/showlineups', params: { showid: show.id } })}>
            Lineups…
          </Link.MenuAction>
          <Link.MenuAction
            icon="minus.circle"
            destructive
            onPress={() => removeShowFromLineup(lineupId, show.id)}>
            {`Remove from ${lineupName}`}
          </Link.MenuAction>
        </Link.Menu>
      </Link>
    </ShowLinkAccessibility>
  );
};

export default React.memo(LineupPoster);

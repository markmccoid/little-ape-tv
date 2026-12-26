import React, { useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { Link, useRouter } from 'expo-router';
import { use$ } from '@legendapp/state/react';
import type { ShowListItem } from '~/db/showList';
import ShowItemBottom from './ShowItemBottom';
import ShowItemTop from './ShowItemTop';
import { settings$ } from '~/store/store-settings';
import { prefetchShowDetails } from '~/data/query.shows';
import { set } from 'lodash';
const missingPosterURI = require('../../../../assets/missingPoster.png');

type Props = {
  show: ShowListItem;
  showId: string;
  imageWidth: number;
  imageHeight: number;
  index: number;
  scrollX: SharedValue<number>;
};
const ScrollerMain = ({ show, showId, imageWidth, imageHeight, index, scrollX }: Props) => {
  const router = useRouter();
  const posterURL = show.posterUrl;
  const showDownloadInfo = use$(settings$.downloadOptions?.showNextDownloadInfo);
  const [localPoster, setLocalPoster] = React.useState(posterURL);
  // Need to store posterURL in local state to prevent flicker when deleting.
  // That is why we ONLY update if there is a new posterURL.  If it is undefined, then
  // it means the show was deleted, so hold onto the last posterURL until the component unmounts and the delete takes effect.
  useEffect(() => {
    if (posterURL) {
      setLocalPoster(posterURL);
    }
  }, [posterURL]);

  const animStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          scale: interpolate(
            scrollX.value,
            [index - 1, index, index + 1],
            [0.5, 1, 0.7],
            Extrapolation.CLAMP
          ),
        },
      ],
    };
  });

  return (
    <Animated.View style={[animStyle, { height: imageHeight + 26 }]}>
      {/* {showDownloadInfo && ( */}
      <View className="absolute left-[-5] top-[20]">
        <ShowItemTop show={show} />
      </View>
      {/* )} */}
      <View
        style={{ height: imageHeight + 26, flexDirection: 'row', alignItems: 'center' }}

        // className="rounded-lg border-hairline border-primary active:border-hairline"
      >
        {/* The poster is the zoom source: TV Detail grows out of it and shrinks back
            into it on dismiss (iOS only; a plain push elsewhere). */}
        <Link href={{ pathname: '/[showid]', params: { showid: showId } }} asChild>
          <Link.Trigger withAppleZoom>
            <Pressable
              style={{
                width: imageWidth,
                height: imageHeight,
              }}
              className="overflow-hidden rounded-lg border-hairline"
              // Start the TMDB details request on touch-down so it is usually back
              // by the time TV Detail mounts
              onPressIn={() => prefetchShowDetails(showId)}>
              <Image
                source={localPoster || missingPosterURI}
                contentFit="cover"
                style={{ width: imageWidth, height: imageHeight }}
              />
            </Pressable>
          </Link.Trigger>
          <Link.Menu title={show.name}>
            <Link.MenuAction
              icon="list.number"
              onPress={() =>
                router.push({ pathname: '/seasonslistmodal', params: { showid: showId } })
              }>
              Episodes
            </Link.MenuAction>
            <Link.MenuAction
              icon="rectangle.stack"
              onPress={() => router.push({ pathname: '/showlineups', params: { showid: showId } })}>
              Lineups…
            </Link.MenuAction>
          </Link.Menu>
        </Link>
      </View>
      {/* Make pressable to expand to show details? */}
      {/* <View className="absolute bottom-[-15] w-full flex-row justify-between rounded-b-lg border-hairline bg-green-800 p-1">
        {avgEpisodeRunTime && <Text className="text-white">{avgEpisodeRunTime} Mins</Text>}
        {nextDownloadEpisode?.status !== 'a' && (
          <Text className="text-white">{nextDownloadEpisode?.airDate}</Text>
        )}
      </View> */}
      {/* <View className="absolute bottom-[15] left-0 w-full">
        <ShowItemBottom showId={showId} />
      </View> */}
    </Animated.View>
  );
};

export default React.memo(ScrollerMain);

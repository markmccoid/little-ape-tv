import { View, Dimensions, Pressable } from 'react-native';
import React from 'react';
import { TVShowDetails } from '@markmccoid/tmdb_api';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Link } from 'expo-router';
import { toggleFavoriteShow, updateShowNotify } from '~/data/actions.savedShows';
import type { SavedShowOverlay } from '~/data/query.shows';
import { AnimatePresence, MotiView } from 'moti';
import DetailContextMenu from '~/components/zeego/DetailContextMenu';
import ShowImage from '~/components/common/ShowImage';
import { isFinishedStatus } from '~/db/notifications';

const { width, height } = Dimensions.get('window');
type Props = {
  showData: (Partial<SavedShowOverlay> & Partial<TVShowDetails>) | undefined;
  isLoading?: boolean;
};
const DetailHeader = ({ showData, isLoading = false }: Props) => {
  if (!showData) return;

  return (
    <View className="flex-row  rounded-xl border">
      <AnimatePresence>
        {showData.favorite && (
          <Pressable
            className="absolute bottom-[-10] right-[-10] z-10"
            onPress={() => {
              toggleFavoriteShow(showData.tmdbId as string, 'toggle');
            }}>
            <MotiView
              key="a"
              from={{ opacity: 0, scale: 0 }}
              animate={{ opacity: showData.favorite ? 1 : 0, scale: showData.favorite ? 1 : 0 }}
              transition={{ type: 'timing', duration: 300 }}
              exit={{ opacity: 0, scale: 0 }}>
              <SymbolView name="heart.fill" tintColor="red" size={25} />
            </MotiView>
          </Pressable>
        )}
      </AnimatePresence>
      {/* Notify toggle: Episode Notifications for this Saved Show.  Hidden until the
          status is known, and for Ended/Canceled shows, which never notify. */}
      {showData.isStoredLocally && !!showData.status && !isFinishedStatus(showData.status) && (
        <Pressable
          className="absolute left-[-6] top-[-6] z-10 rounded-full border-hairline bg-white p-1"
          accessibilityRole="switch"
          accessibilityLabel="Episode notifications"
          accessibilityState={{ checked: showData.notify !== false }}
          hitSlop={8}
          onPress={() => {
            updateShowNotify(showData.tmdbId as string, showData.notify === false);
          }}>
          <SymbolView
            name={showData.notify === false ? 'bell.slash' : 'bell.fill'}
            tintColor={showData.notify === false ? 'gray' : '#E2A700'}
            size={20}
          />
        </Pressable>
      )}
      <View className="overflow-hidden  rounded-xl">
        {/* Zeego Dropdown Menu Wrapped around Image*/}
        <DetailContextMenu
          existsInSaved={showData.isStoredLocally || false}
          showId={showData.id}
          showName={showData.name}
          shareLink={showData.imdbURL}>
          {/* <Image
            source={showData?.posterURL}
            style={{ width: width / 2.3, height: (width / 2.3) * 1.5 }}
          /> */}
          {/* Landing spot for the zoom from a show card (iOS only; does nothing
              when the screen wasn't opened from a Link.AppleZoom source). */}
          <Link.AppleZoomTarget>
            <View>
              <ShowImage
                posterURL={showData?.posterURL}
                title={showData.name || ''}
                imageWidth={width / 2.3}
                imageHeight={(width / 2.3) * 1.5}
                resizeMode="contain"
                isLoading={isLoading}
              />
            </View>
          </Link.AppleZoomTarget>
        </DetailContextMenu>
      </View>
    </View>
  );
};

export default DetailHeader;

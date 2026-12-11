import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import React from 'react';
import { getPersonDetails_typedef } from '@markmccoid/tmdb_api';
import { Image } from 'expo-image';
import Animated, {
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { getNoImageFound } from '~/utils/utils';
import { useCustomTheme } from '~/utils/customColorTheme';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';

type Props = {
  // Undefined while the person's details load.
  personInfo: getPersonDetails_typedef['data'] | undefined;
  // Photo from the cast card that opened the screen; shown right away so the
  // zoom lands on it, and kept after load so the image doesn't swap.
  personImage?: string;
  scrollY: SharedValue<number>;
  headerHeight: number;
};
const AnimatedImage = Animated.createAnimatedComponent(Image);
const PersonProfile = ({ personInfo, personImage, scrollY, headerHeight }: Props) => {
  const profileURL =
    personImage ?? personInfo?.profileImage ?? (personInfo ? getNoImageFound() : undefined);
  const { colors } = useCustomTheme();

  const animatedProfileStyle = useAnimatedStyle(() => {
    // Simple approach: Scale down immediately if scrolled even 1 pixel
    // const scale = scrollY.value > 0 ? 0.5 : 1;

    // Smoother approach: Interpolate scale between scroll 0 and e.g., 50
    const scale = interpolate(
      scrollY.value,
      [0, 200], // Input range: Scroll Y pixels
      [1, 0.5], // Output range: Scale value
      Extrapolation.CLAMP // Prevent scale going below 0.5 or above 1
    );
    const width = interpolate(scrollY.value, [0, headerHeight + 5], [125, 0], Extrapolation.CLAMP);
    const height = interpolate(
      scrollY.value,
      [0, headerHeight + 5],
      [125 * 1.5, 0],
      Extrapolation.CLAMP
    );
    return {
      // transform: [{ scale: scale }],
      width,
      height,
      // Optional: If you want it to scale towards the top instead of center:
      // transformOrigin: 'top', // Note: transformOrigin might need specific setup or may behave differently across platforms
    };
  });
  return (
    <View className="flex-row px-1 pt-[8]">
      <Pressable
        onPress={() => {
          if (!personInfo?.imdbId) return;
          Linking.openURL(`https://www.imdb.com/name/${personInfo.imdbId}/`);
        }}>
        <Animated.View
          style={[
            animatedProfileStyle,
            {
              borderRadius: 10,
              borderWidth: StyleSheet.hairlineWidth,
              overflow: 'hidden',
            },
          ]}>
          {/* Landing spot for the zoom from a cast card (iOS only; does nothing
              when the screen wasn't opened from a Link.AppleZoom source). */}
          <Link.AppleZoomTarget>
            <AnimatedImage
              source={profileURL}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
            />
          </Link.AppleZoomTarget>
        </Animated.View>
      </Pressable>
      <ScrollView className="" contentContainerClassName="pb-5">
        <Text className="flex-1 px-1">{personInfo?.biography}</Text>
      </ScrollView>
    </View>
  );
};

export default PersonProfile;

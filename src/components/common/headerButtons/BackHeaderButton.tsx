import { Pressable } from 'react-native';
import React from 'react';

import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCustomTheme } from '~/utils/customColorTheme';

const BackHeaderButton = () => {
  const router = useRouter();
  const { colors } = useCustomTheme();
  return (
    // Fixed square so the chevron sits centered in the iOS header's glass button.
    <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel="Back"
      className="h-[36] w-[36] items-center justify-center">
      <SymbolView name="chevron.left" size={22} tintColor={colors.primary} weight="medium" />
    </Pressable>
  );
};

export default BackHeaderButton;

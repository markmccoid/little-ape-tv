import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { search$ } from '~/store/store-search';
import { useCustomTheme } from '~/utils/customColorTheme';

type Props = {
  // Title to carry over to the search page
  searchValue: string;
  // Set when shown in a modal: the modal closes to reveal the search page
  inModal?: boolean;
};

//~ Empty state for a list of saved shows, offering to search for the show instead
const NoShowsFound = ({ searchValue, inModal = false }: Props) => {
  const router = useRouter();
  const { colors } = useCustomTheme();

  const openSearch = () => {
    if (inModal) {
      router.dismissTo('/(authed)/(tabs)/(search)');
    } else {
      router.push('/(authed)/(tabs)/(search)');
    }
    search$.searchVal.set(searchValue);
  };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={openSearch}
      className="items-center justify-center">
      <Text className="mb-2 text-xl font-semibold text-text">No Shows Found</Text>
      <View className="flex-row items-center rounded-lg border border-border bg-card px-2 py-1">
        <View className="flex-row items-center p-2">
          <SymbolView name="popcorn" size={50} tintColor={colors.primary} />
          <Text className="ml-3 text-xl font-semibold">Search?</Text>
        </View>
      </View>
    </Pressable>
  );
};

export default NoShowsFound;

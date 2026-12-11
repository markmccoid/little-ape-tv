import { View, Text, Pressable } from 'react-native';
import React from 'react';
import { SymbolView } from 'expo-symbols';
import { useNotifyOffShows } from '~/data/query.savedShows';
import { updateShowNotify } from '~/data/actions.savedShows';

//~ Saved Shows with Notify off, each with a button to turn it back on
const NotifyOffList = () => {
  const shows = useNotifyOffShows() ?? [];

  return (
    <View className="mt-2 border-hairline bg-white p-2">
      <Text className="mb-1 font-semibold">Notifications Off</Text>
      {shows.length === 0 && (
        <Text className="text-gray-500">Every Saved Show sends Episode Notifications.</Text>
      )}
      {shows.map((show) => (
        <View key={show.id} className="flex-row items-center justify-between py-1">
          <Text className="flex-1 text-base" numberOfLines={1}>
            {show.name}
          </Text>
          <Pressable
            onPress={() => updateShowNotify(show.id, true)}
            accessibilityLabel={`Turn notifications on for ${show.name}`}
            className="flex-row items-center gap-1 rounded-lg border-hairline px-2 py-1">
            <SymbolView name="bell.fill" tintColor="#E2A700" size={16} />
            <Text>Turn On</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
};

export default NotifyOffList;

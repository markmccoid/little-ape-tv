import { View } from 'react-native';
import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import ShowDetailContainer from '~/components/shows/details/ShowDetailContainer';

//~ Renders the detail container on the first frame: that is what starts the details
//~ query (when a press-in prefetch hasn't already) and puts the poster's zoom target
//~ on screen for the transition.  The container sets the header title and defers its
//~ own heavier sections.
const ShowIdHome = () => {
  const { showid } = useLocalSearchParams();

  return (
    <View className="flex-1">
      <ShowDetailContainer key={showid as string} showId={showid as string} />
    </View>
  );
};

export default ShowIdHome;

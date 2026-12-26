import { View } from 'react-native';
import ShowsContainer from '~/components/shows/savedshows/ShowsContainer';

export default function Library() {
  return (
    <View className="flex-1">
      <ShowsContainer />
    </View>
  );
}

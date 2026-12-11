import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import PersonContainer from '~/components/shows/details/personDetails/PersonContainer';

const PersonIdRoute = () => {
  const { personid, showid, personName, personImage } = useLocalSearchParams<{
    personid: string;
    showid: string;
    personName?: string;
    personImage?: string;
  }>();

  return (
    <View className="flex-1">
      <PersonContainer
        personId={personid}
        currentShowId={showid}
        personName={personName}
        personImage={personImage}
      />
    </View>
  );
};

export default PersonIdRoute;

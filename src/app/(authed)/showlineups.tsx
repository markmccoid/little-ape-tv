import { useLocalSearchParams } from 'expo-router';

import ShowLineupsSheet from '~/components/lineups/ShowLineupsSheet';

export default function ShowLineupsRoute() {
  const { showid } = useLocalSearchParams<{ showid: string }>();
  return <ShowLineupsSheet showId={showid} />;
}

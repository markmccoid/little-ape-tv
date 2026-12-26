import { useLocalSearchParams } from 'expo-router';

import LineupShowPicker from '~/components/lineups/LineupShowPicker';

export default function LineupAddShowsRoute() {
  const { lineupId } = useLocalSearchParams<{ lineupId: string }>();
  return <LineupShowPicker lineupId={lineupId} />;
}

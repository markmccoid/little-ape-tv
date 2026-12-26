import { useLocalSearchParams } from 'expo-router';

import LineupGrid from '~/components/lineups/LineupGrid';

export default function LineupRoute() {
  const { lineupId } = useLocalSearchParams<{ lineupId: string }>();
  return <LineupGrid lineupId={lineupId} />;
}

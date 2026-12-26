import { useLocalSearchParams } from 'expo-router';

import LineupEditor from '~/components/settings/lineups/LineupEditor';

export default function LineupEditorRoute() {
  const { lineupId, showId } = useLocalSearchParams<{ lineupId?: string; showId?: string }>();
  return <LineupEditor lineupId={lineupId} showId={showId} />;
}

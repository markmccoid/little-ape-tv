import type { ShowListCriteria } from '~/db/showList';

//~ React Query keys for SQLite-backed data.  Writes invalidate dbKeys.all.
export const dbKeys = {
  all: ['db'] as const,
  // Prefix of every showList key, for updating all cached filter results at once
  showLists: () => ['db', 'showList'] as const,
  showList: (criteria: ShowListCriteria) => ['db', 'showList', criteria] as const,
  show: (showId: string) => ['db', 'show', showId] as const,
  seasonSummaries: (showId: string) => ['db', 'seasonSummaries', showId] as const,
  episodeStates: (showId: string) => ['db', 'episodeStates', showId] as const,
  savedShowPosters: () => ['db', 'savedShowPosters'] as const,
  genres: () => ['db', 'genres'] as const,
  tags: () => ['db', 'tags'] as const,
  lineups: () => ['db', 'lineups'] as const,
  unassignedCount: () => ['db', 'unassignedCount'] as const,
  homeLineups: () => ['db', 'homeLineups'] as const,
  lineupShows: (lineupId: string) => ['db', 'lineupShows', lineupId] as const,
  lineupShowIds: (lineupId: string) => ['db', 'lineupShowIds', lineupId] as const,
  showLineups: (showId: string) => ['db', 'showLineups', showId] as const,
  notificationHistory: () => ['db', 'notificationHistory'] as const,
  notifyOffShows: () => ['db', 'notifyOffShows'] as const,
};

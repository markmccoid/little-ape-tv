import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { dbKeys } from './dbKeys';

import { getDb } from '~/db/client';
import { nextSlotBoundary, orderForNow, type LineupSlot } from '~/db/lineupSlots';
import {
  selectHomeLineups,
  selectLineupIdsForShow,
  selectLineups,
  selectLineupShowIds,
  selectLineupShows,
} from '~/db/lineups';
import { selectShowList } from '~/db/showList';

//~ -----------------------------------------------
//~ React Query hooks for Lineups.  Same rules as query.savedShows.ts: synchronous
//~ reads fill initialData, and every write invalidates dbKeys.all.
//~ -----------------------------------------------

// Shows per Lineup on Home; the rest are in the Lineup's grid
export const HOME_LINEUP_LIMIT = 15;

const dbQuery = <T>(queryKey: readonly unknown[], read: () => T) => ({
  queryKey,
  queryFn: read,
  initialData: read,
  staleTime: Infinity,
});

//~ Every Lineup, hidden ones included, in the default order
export const useLineups = () => {
  const { data } = useQuery(dbQuery(dbKeys.lineups(), () => selectLineups(getDb())));
  return data;
};

export const useLineup = (lineupId: string | undefined) =>
  useLineups().find((lineup) => lineup.id === lineupId);

export const useLineupShows = (lineupId: string) => {
  const { data } = useQuery(
    dbQuery(dbKeys.lineupShows(lineupId), () => selectLineupShows(getDb(), lineupId))
  );
  return data;
};

//~ Just the ids, so ticking a show in or out can be shown before it is saved
export const useLineupShowIds = (lineupId: string) => {
  const { data } = useQuery(
    dbQuery(dbKeys.lineupShowIds(lineupId), () => selectLineupShowIds(getDb(), lineupId))
  );
  return data;
};

export const useShowLineupIds = (showId: string) => {
  const { data } = useQuery(
    dbQuery(dbKeys.showLineups(showId), () => selectLineupIdsForShow(getDb(), showId))
  );
  return data;
};

//~ How many Saved Shows are in no Lineup at all
export const useUnassignedCount = () => {
  const { data } = useQuery(
    dbQuery(
      dbKeys.unassignedCount(),
      () => selectShowList(getDb(), { filterIsInLineup: 'exclude' }).length
    )
  );
  return data;
};

//# ------------------------------------------------------
//# useHomeLineups - the Lineups on Home, those in Prime Time first
//# ------------------------------------------------------
export const useHomeLineups = () => {
  const { data } = useQuery(
    dbQuery(dbKeys.homeLineups(), () => selectHomeLineups(getDb(), HOME_LINEUP_LIMIT))
  );
  const slots = useMemo(() => data.flatMap((lineup) => lineup.slots), [data]);
  const now = usePrimeTimeClock(slots);
  return useMemo(() => orderForNow(data, now), [data, now]);
};

//~ The current time, refreshed only when the order could change: at the next slot start
//~ or end, on returning to the app, and on returning to the screen.
const usePrimeTimeClock = (slots: LineupSlot[]) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const boundary = nextSlotBoundary(slots, now);
    if (!boundary) return;
    const timer = setTimeout(() => setNow(new Date()), boundary.getTime() - Date.now());
    return () => clearTimeout(timer);
  }, [slots, now]);

  // Timers do not run while the app is suspended
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') setNow(new Date());
    });
    return () => subscription.remove();
  }, []);

  useFocusEffect(useCallback(() => setNow(new Date()), []));

  return now;
};

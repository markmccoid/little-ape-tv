import type { Query } from '@tanstack/react-query';
import uuid from 'react-native-uuid';

import { dbKeys } from './dbKeys';

import { getDb } from '~/db/client';
import {
  addShowsToLineup as insertLineupShows,
  deleteLineup,
  removeShowFromLineup as deleteLineupShow,
  reorderLineups,
  reorderLineupShows,
  saveLineup as writeLineup,
  setLineupOnHome,
  type LineupInput,
  type LineupShow,
} from '~/db/lineups';
import type { ShowListCriteria } from '~/db/showList';
import { queryClient } from '~/utils/queryClient';

//~ -----------------------------------------------
//~ Writes to Lineups.  Like actions.savedShows: write, then invalidate every dbKeys query.
//~ Putting shows in and out of a Lineup is optimistic instead, see changeMembership.
//~ -----------------------------------------------
const refreshQueries = () => queryClient.invalidateQueries({ queryKey: dbKeys.all });

//# ------------------------------------------------------
//# Membership: which shows are in which Lineup
//# ------------------------------------------------------
type MembershipWrite = () => void;
let pendingWrites: MembershipWrite[] = [];

const MEMBERSHIP_QUERIES = [
  dbKeys.lineups()[1],
  dbKeys.homeLineups()[1],
  dbKeys.unassignedCount()[1],
  dbKeys.lineupShows('')[1],
  dbKeys.lineupShowIds('')[1],
  dbKeys.showLineups('')[1],
] as string[];

// Leaves out the library list unless it is filtered by Lineup: re-reading it on
// every tick would hold up the next one.
const dependsOnMembership = ({ queryKey }: Query) => {
  const [root, name, criteria] = queryKey as [string, string, ShowListCriteria?];
  if (root !== dbKeys.all[0]) return false;
  if (name === dbKeys.showLists()[1]) return (criteria?.filterIsInLineup ?? 'off') !== 'off';
  return MEMBERSHIP_QUERIES.includes(name);
};

const flushMembership = () => {
  if (!pendingWrites.length) return;
  const writes = pendingWrites;
  pendingWrites = [];
  for (const write of writes) {
    try {
      write();
    } catch (error) {
      // The refresh below puts the screens back to what is saved
      console.error('Could not change a Lineup', error);
    }
  }
  queryClient.invalidateQueries({ predicate: dependsOnMembership });
};

//~ Show the change now and save it right after the screen has updated.  Several quick
//~ taps are saved together, so a refresh never shows one of them undone.
const changeMembership = (
  lineupId: string,
  showIds: string[],
  isMember: boolean,
  write: MembershipWrite
) => {
  const apply = (ids: string[] | undefined, changed: string[]) => {
    const others = ids?.filter((id) => !changed.includes(id));
    return others && isMember ? [...others, ...changed] : others;
  };
  queryClient.setQueryData<string[]>(dbKeys.lineupShowIds(lineupId), (ids) => apply(ids, showIds));
  for (const showId of showIds) {
    queryClient.setQueryData<string[]>(dbKeys.showLineups(showId), (ids) => apply(ids, [lineupId]));
  }
  if (!isMember) {
    queryClient.setQueryData<LineupShow[]>(dbKeys.lineupShows(lineupId), (shows) =>
      shows?.filter((show) => !showIds.includes(show.id))
    );
  }
  if (!pendingWrites.length) setTimeout(flushMembership, 0);
  pendingWrites.push(write);
};

export const addShowsToLineup = (lineupId: string, showIds: string[]) =>
  changeMembership(lineupId, showIds, true, () => insertLineupShows(getDb(), lineupId, showIds));

export const removeShowFromLineup = (lineupId: string, showId: string) =>
  changeMembership(lineupId, [showId], false, () => deleteLineupShow(getDb(), lineupId, showId));

//# ------------------------------------------------------
//# Everything else.  Membership still waiting to be saved goes first, to keep the order.
//# ------------------------------------------------------
const write = <A extends unknown[]>(fn: (...args: A) => void) => {
  return (...args: A) => {
    flushMembership();
    fn(...args);
    refreshQueries();
  };
};

export const newId = () => uuid.v4() as string;

export const saveLineup = write((lineup: LineupInput) => writeLineup(getDb(), lineup));

export const removeLineup = write((lineupId: string) => deleteLineup(getDb(), lineupId));

export const updateLineupOrder = write((lineupIds: string[]) => reorderLineups(getDb(), lineupIds));

export const updateLineupOnHome = write((lineupId: string, showOnHome: boolean) =>
  setLineupOnHome(getDb(), lineupId, showOnHome)
);

export const updateLineupShowOrder = write((lineupId: string, showIds: string[]) =>
  reorderLineupShows(getDb(), lineupId, showIds)
);

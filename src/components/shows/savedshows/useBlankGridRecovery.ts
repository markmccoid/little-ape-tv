import type { LegendListRef } from '@legendapp/list/react-native';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SharedValue } from 'react-native-reanimated';

// A healthy grid is ready within a few frames of its data changing.
const BLANK_CHECK_DELAY = 1000;

type Props = {
  showCount: number;
  filterKey: string;
  scrollY: SharedValue<number>;
  rowHeight: number;
};

//~ ------------------------------------------------------
//~ Remounts the library grid when it has shows but is still hiding them, and logs why:
//~  - list-not-ready: Legend List keeps its content at opacity 0 until it calls onReady
//~  - cards-faded: scrollY is past the list's real position, so the cards on screen are faded out
//~ ------------------------------------------------------
export const useBlankGridRecovery = ({ showCount, filterKey, scrollY, rowHeight }: Props) => {
  const [gridKey, setGridKey] = useState(0);
  const listRef = useRef<LegendListRef>(null);
  const isReady = useRef(false);
  // One remount per blank grid, so a grid that can't recover doesn't remount forever
  const hasRemounted = useRef(false);

  const onReady = useCallback(() => {
    isReady.current = true;
    hasRemounted.current = false;
  }, []);

  // Legend List hides itself again when shows arrive in an empty list, then calls onReady
  useLayoutEffect(() => {
    if (showCount === 0) isReady.current = false;
  }, [showCount]);

  useEffect(() => {
    if (showCount === 0) return;

    const timer = setTimeout(() => {
      const list = listRef.current?.getState();
      const fadeY = scrollY.value;
      const listY = list?.scroll ?? 0;
      const reason = !isReady.current
        ? 'list-not-ready'
        : fadeY - listY > rowHeight
          ? 'cards-faded'
          : undefined;
      if (!reason) return;

      const willRemount = !hasRemounted.current;
      // console.error, not warn: iOS keeps errors in the device log but drops warnings
      console.error(`[library] Blank grid: ${reason}`, {
        willRemount,
        showCount,
        fadeY,
        listY,
        listHeight: list?.scrollLength,
        contentHeight: list?.contentLength,
        filterKey,
      });
      if (!willRemount) return;

      hasRemounted.current = true;
      isReady.current = false;
      scrollY.value = 0;
      setGridKey((key) => key + 1);
    }, BLANK_CHECK_DELAY);

    return () => clearTimeout(timer);
  }, [showCount, filterKey, gridKey]);

  return { gridKey, listRef, onReady };
};

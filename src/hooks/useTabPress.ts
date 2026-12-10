import { useEffect, useRef, useCallback } from 'react';
import { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import type { FlashListRef } from '@shopify/flash-list';
import { tabEvents } from '../utils/tabEvents';

/**
 * Hook for tab bar scroll-to-top and refresh behavior.
 * - First tap on active tab: scrolls FlashList to top
 * - Second tap (already at top): calls refetch to refresh data
 */
export function useTabPress(
  tabName: string,
  flatListRef: React.RefObject<FlashListRef<any> | null>,
  refetch: () => void,
) {
  const scrollOffset = useRef(0);

  useEffect(() => {
    return tabEvents.on(tabName, () => {
      if (scrollOffset.current <= 10) {
        // Already at top — refresh
        refetch();
      } else {
        // Scroll to top
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
      }
    });
  }, [tabName, flatListRef, refetch]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffset.current = e.nativeEvent.contentOffset.y;
    },
    [],
  );

  return { onScroll };
}

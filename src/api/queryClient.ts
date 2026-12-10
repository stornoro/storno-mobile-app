import { QueryClient, focusManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 2,
      // Don't refetch on tab/screen focus — every tab switch re-mounts the
      // screen and the focus event would flash spinners on cached data.
      // Background refetch on AppState change (below) still covers staleness.
      refetchOnWindowFocus: false,
    },
  },
});

// Auto-refetch stale queries when app returns to foreground
focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener('change', (state) => {
    if (Platform.OS !== 'web') {
      handleFocus(state === 'active');
    }
  });
  return () => subscription.remove();
});

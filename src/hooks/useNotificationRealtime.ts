import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../stores/authStore';
import { useCentrifugo } from './useCentrifugo';

/**
 * Subscribes to the user's notification Centrifugo channel.
 * When a notification arrives via WebSocket, invalidates the
 * React Query notifications cache so the list auto-refreshes.
 */
export function useNotificationRealtime() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const { subscribe } = useCentrifugo();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!user?.id) return;

    const channel = `notifications:user_${user.id}`;

    const off = subscribe(channel, () => {
      // Debounce: invalidate once after 300ms of quiet
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
      }, 300);
    });

    return () => {
      off();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [user?.id]);
}

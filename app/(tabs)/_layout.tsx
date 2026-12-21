import React, { useEffect } from 'react';
import { AppState, View, Text, StyleSheet, Platform, Pressable } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Tabs, useSegments } from 'expo-router';
import { Icon } from '../../src/components/ui/Icon';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/hooks/useTheme';
import { borderRadius, shadows, spacing, typography } from '../../src/theme';
import { notificationApi } from '../../src/api/notifications';
import { useAuthStore } from '../../src/stores/authStore';
import { usePermissions } from '../../src/hooks/usePermissions';
import { useModules, MODULE_KEYS } from '../../src/hooks/useModules';
import { useCompanyStore } from '../../src/stores/companyStore';
import { P } from '../../src/utils/permissions';
import { useInvoiceRealtime } from '../../src/hooks/useInvoiceRealtime';
import { useNotificationRealtime } from '../../src/hooks/useNotificationRealtime';
import { useCompanyRealtime } from '../../src/hooks/useCompanyRealtime';
import { tabEvents } from '../../src/utils/tabEvents';
import { setBadgeCount as setAppIconBadge } from 'storno-snapshot-bridge';
import * as Notifications from 'expo-notifications';

/** Floating bar geometry: 16 from the sides, 64 high, fully rounded. */
const BAR_HEIGHT = 64;
const BAR_SIDE = spacing.md;

/**
 * Tabs that are not in the bar but belong to one of its entries: the screens opened from
 * the Menu keep Meniu lit, the notification list (opened from the home bell) keeps Acasa lit.
 */
const HIGHLIGHT_AS: Record<string, string> = {
  receipts: 'menu',
  'proforma-invoices': 'menu',
  'delivery-notes': 'menu',
  spv: 'menu',
  dosare: 'menu',
  notifications: 'index',
};

function FloatingTabBar({ state, descriptors, navigation, menuBadge }: BottomTabBarProps & { menuBadge: number }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const focusedName = state.routes[state.index]?.name;
  const activeName = (focusedName && HIGHLIGHT_AS[focusedName]) || focusedName;
  // The bar sits in the layout flow on a strip of the screen background, so no screen
  // ever scrolls underneath it and none needs to reserve extra space.
  const bottom = insets.bottom > 0 ? Math.max(insets.bottom - 10, 8) : spacing.md;

  return (
    <View
      style={[
        styles.strip,
        { backgroundColor: colors.groupedBackground, paddingBottom: bottom, paddingHorizontal: BAR_SIDE },
      ]}
      pointerEvents="box-none"
    >
      <View
        accessibilityRole="tablist"
        style={[
          styles.bar,
          shadows.overlay,
          {
            // No blur library is installed: a near-opaque surface reads the same in both themes.
            backgroundColor: isDark ? 'rgba(30,41,59,0.94)' : 'rgba(255,255,255,0.94)',
            borderColor: colors.separator,
          },
        ]}
      >
        {state.routes.map((route) => {
          const { options } = descriptors[route.key];
          const hidden = StyleSheet.flatten(options.tabBarItemStyle)?.display === 'none';
          if (hidden) return null;
          const focused = route.name === activeName;
          const color = focused ? colors.primary : colors.onGroupedSecondary;
          const label = typeof options.title === 'string' ? options.title : route.name;
          const badge = route.name === 'menu' ? menuBadge : 0;

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!(state.routes[state.index]?.key === route.key) && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };
          const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [styles.tab, pressed && { opacity: 0.6 }]}
            >
              <View>
                {options.tabBarIcon?.({ focused, color, size: 24 })}
                {badge > 0 && (
                  <View style={[styles.badge, { backgroundColor: colors.error }]}>
                    <Text style={[styles.badgeText, { color: colors.onError }]}>{badge > 9 ? '9+' : badge}</Text>
                  </View>
                )}
              </View>
              <Text style={[typography.tabLabel, { color }]} numberOfLines={1} allowFontScaling={false}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { paddingTop: spacing.sm },
  bar: {
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: spacing.sm,
  },
  tab: { minWidth: 56, minHeight: 44, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    borderRadius: borderRadius.sm + 2,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { ...typography.tabLabel, fontWeight: '700', fontVariant: ['tabular-nums'] },
});

/**
 * Handle tab press:
 *  - Deep in the tab's nested Stack → let the BottomTabNavigator's default
 *    behavior pop the Stack to its root. Previously we overrode this with
 *    router.replace / router.dismissAll, but both either no-op'd (when the
 *    target resolved to the active tab group) or dispatched POP_TO_TOP at
 *    the Tab navigator which doesn't handle that action.
 *  - Already at the tab's root → emit the scroll-to-top / refresh event.
 */
function useTabListeners(tabName: string, _rootPath: string) {
  const segments = useSegments() as string[];
  return {
    tabPress: () => {
      const inTab = segments[1] === tabName;
      const isDeep = segments.length > 2;
      if (inTab && !isDeep) {
        tabEvents.emit(tabName);
      }
    },
  };
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { can } = usePermissions();
  const { isModuleEnabled } = useModules();
  const isIndividual = useCompanyStore((s) => !!s.currentCompany()?.isIndividual);
  useInvoiceRealtime();
  useNotificationRealtime();
  useCompanyRealtime();

  const queryClient = useQueryClient();
  const { data: unreadData, dataUpdatedAt: unreadUpdatedAt } = useQuery({
    queryKey: ['unreadCount'],
    queryFn: () => notificationApi.unreadCount().then((r) => r.data),
    enabled: isAuthenticated,
    refetchInterval: 30_000,
  });
  const unreadCount = unreadData?.count ?? 0;

  // Re-applied after every fetch (not only when the count changes) so a stale badge from a
  // late push is corrected. Skipped until the first response so a launch never clears it.
  useEffect(() => {
    if (!isAuthenticated || !unreadData) return;
    if (Platform.OS === 'ios') {
      setAppIconBadge(unreadCount);
    } else if (Platform.OS === 'android') {
      // Android launcher badges are driven by undismissed tray notifications,
      // not just a count — clear the tray once nothing is unread, otherwise
      // notifications the user already read in-app stay stuck in the count.
      Notifications.setBadgeCountAsync(unreadCount).catch(() => {});
      if (unreadCount === 0) {
        Notifications.dismissAllNotificationsAsync().catch(() => {});
      }
    }
  }, [unreadCount, unreadUpdatedAt, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
      // Modules and permissions can change on the web while the app is in the
      // background; reload companies so the tab bar follows them.
      useCompanyStore.getState().fetchCompanies().catch(() => {});
    });
    return () => sub.remove();
  }, [isAuthenticated, queryClient]);

  // Without realtime (plans that do not include it) an open app would only notice a module
  // change on the next foreground or Menu visit; poll the company list every two minutes.
  useEffect(() => {
    if (!isAuthenticated) return;
    const id = setInterval(() => {
      useCompanyStore.getState().refreshCompanies(60_000).catch(() => {});
    }, 120_000);
    return () => clearInterval(id);
  }, [isAuthenticated]);

  const invoiceListeners = useTabListeners('invoices', '/(tabs)/invoices');
  const efacturaListeners = useTabListeners('efactura', '/(tabs)/efactura');
  const menuListeners = useTabListeners('menu', '/(tabs)/menu');
  const posListeners = useTabListeners('pos', '/(tabs)/pos');

  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <FloatingTabBar {...props} menuBadge={unreadCount} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.groupedBackground },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.dashboard'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? 'home' : 'home-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="invoices"
        options={{
          title: t('nav.invoices'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? 'document-text' : 'document-text-outline'} size={24} color={color} />
          ),
        }}
        listeners={invoiceListeners}
      />
      <Tabs.Screen
        name="pos"
        options={{
          title: t('nav.pos'),
          // The POS tab is off until the company turns on the opt-in pos module. A sale is a
          // receipt, so it also needs the receipts module.
          href:
            can(P.INVOICE_CREATE) && isModuleEnabled(MODULE_KEYS.POS) && isModuleEnabled(MODULE_KEYS.RECEIPTS) && !isIndividual
              ? undefined
              : null,
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? 'cart' : 'cart-outline'} size={24} color={color} />
          ),
        }}
        listeners={posListeners}
      />
      <Tabs.Screen
        name="efactura"
        options={{
          title: t('nav.efactura'),
          href:
            can(P.EFACTURA_VIEW) && isModuleEnabled(MODULE_KEYS.EFACTURA)
              ? undefined
              : null,
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? 'sync' : 'sync-outline'} size={24} color={color} />
          ),
        }}
        listeners={efacturaListeners}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: t('nav.notificationsTab'),
          tabBarAccessibilityLabel: t('nav.notifications'),
          // Reached from the home bell and a Menu row, not from the bar.
          href: null,
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          title: t('nav.menu'),
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? 'menu' : 'menu-outline'} size={24} color={color} />
          ),
        }}
        listeners={menuListeners}
      />
      <Tabs.Screen
        name="proforma-invoices"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="spv"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="dosare"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="delivery-notes"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="receipts"
        options={{ href: null }}
      />
    </Tabs>
  );
}

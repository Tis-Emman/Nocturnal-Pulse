import { router, usePathname } from 'expo-router';
import { BarChart3, ScrollText, TrendingUp, Wallet } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';

const TABS = [
  { id: 'pulse',  label: 'Pulse',  Icon: TrendingUp, href: '/pulse' },
  { id: 'ledger', label: 'Ledger', Icon: ScrollText,  href: '/' },
  { id: 'charts', label: 'Charts', Icon: BarChart3,   href: '/charts' },
  { id: 'vault',  label: 'Vault',  Icon: Wallet,      href: '/vault' },
] as const;

type TabId = typeof TABS[number]['id'];

function getActiveTab(pathname: string): TabId {
  if (pathname === '/') return 'ledger';
  if (pathname.startsWith('/pulse')) return 'pulse';
  if (pathname.startsWith('/charts')) return 'charts';
  if (pathname.startsWith('/vault')) return 'vault';
  return 'ledger';
}

export function BottomNav() {
  const insets    = useSafeAreaInsets();
  const pathname  = usePathname();
  const C         = useTheme();
  const activeTab = getActiveTab(pathname);

  const s = StyleSheet.create({
    navBar: {
      flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
      paddingTop: 10, paddingHorizontal: 8,
      paddingBottom: Math.max(insets.bottom, 12),
      backgroundColor: C.isDark ? C.surfaceLowest : 'rgba(255,255,255,0.97)',
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      shadowColor: C.onSurface, shadowOpacity: 0.08, shadowRadius: 16,
      shadowOffset: { width: 0, height: -6 }, elevation: 12,
      borderTopWidth: C.isDark ? 1 : 0, borderTopColor: C.surfaceHigh,
    },
    navItem: {
      flex: 1, alignItems: 'center', justifyContent: 'center',
      paddingVertical: 6, paddingHorizontal: 8, borderRadius: 16, gap: 4,
    },
    navItemActive: { backgroundColor: C.primaryContainerAlpha },
    navLabel:       { fontSize: 10, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase', color: C.onSurfaceVariant },
    navLabelActive: { color: C.primary },
  });

  return (
    <View style={s.navBar}>
      {TABS.map(({ id, label, Icon, href }) => {
        const active = activeTab === id;
        return (
          <Pressable
            key={id}
            style={[s.navItem, active && s.navItemActive]}
            onPress={() => router.replace(href as any)}
            hitSlop={6}
          >
            <Icon size={22} color={active ? C.primary : C.onSurfaceVariant} />
            <Text style={[s.navLabel, active && s.navLabelActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

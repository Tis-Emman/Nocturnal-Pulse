import React, { useEffect, useRef, useState } from 'react';
import {
  Alert, Animated, Image, Modal, Pressable, Share,
  StyleSheet, Text, TouchableWithoutFeedback, View,
} from 'react-native';
import {
  SlidersHorizontal, Download, Trash2, ChevronRight,
  TrendingUp, BarChart2, Archive, LayoutList,
} from 'lucide-react-native';
import { BudgetSetupSheet } from '@/components/budget-setup-sheet';
import { getTransactions, clearAllData, type Transaction } from '@/services/db';

const C = {
  primary: '#006a33',
  primaryContainer: '#3fff8b',
  primaryContainerAlpha: '#3fff8b28',
  surface: '#f5f6f7',
  surfaceLowest: '#ffffff',
  surfaceLow: '#eff1f2',
  surfaceHigh: '#e0e3e4',
  onSurface: '#2c2f30',
  onSurfaceVariant: '#595c5d',
  outline: '#abadae',
  danger: '#b31b25',
  dangerBg: '#fce4ec',
};

function buildCSV(txs: Transaction[]): string {
  const header = 'Date,Type,Category,Description,Payment Method,Amount,Recurring';
  const lines = txs.map(t =>
    [t.date, t.type, t.category,
     `"${t.description.replace(/"/g, '""')}"`,
     `"${t.payment_method.replace(/"/g, '""')}"`,
     t.amount.toFixed(2),
     t.is_recurring ? 'Yes' : 'No',
    ].join(',')
  );
  return [header, ...lines].join('\n');
}

interface MenuItem {
  icon: React.ComponentType<{ size: number; color: string }>;
  label: string;
  sub: string;
  onPress: () => void;
  danger?: boolean;
}

function MenuRow({ icon: Icon, label, sub, onPress, danger }: MenuItem) {
  return (
    <Pressable
      style={({ pressed }) => [s.menuItem, pressed && { backgroundColor: danger ? C.dangerBg : C.surfaceLow }]}
      onPress={onPress}
    >
      <View style={[s.menuIconWrap, danger && s.menuIconWrapDanger]}>
        <Icon size={16} color={danger ? C.danger : C.primary} />
      </View>
      <View style={s.menuText}>
        <Text style={[s.menuLabel, danger && { color: C.danger }]}>{label}</Text>
        <Text style={s.menuSub}>{sub}</Text>
      </View>
      <ChevronRight size={14} color={C.outline} />
    </Pressable>
  );
}

interface DrawerMenuProps {
  visible: boolean;
  onClose: () => void;
  onDataCleared?: () => void;
}

export function DrawerMenu({ visible, onClose, onDataCleared }: DrawerMenuProps) {
  const slideAnim = useRef(new Animated.Value(-320)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const [budgetOpen, setBudgetOpen] = useState(false);

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 20 }),
        Animated.timing(fadeAnim,  { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: -320, duration: 220, useNativeDriver: true }),
        Animated.timing(fadeAnim,  { toValue: 0,    duration: 180, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  function handleExport() {
    const txs = getTransactions();
    if (txs.length === 0) {
      Alert.alert('No Data', 'There are no transactions to export yet.');
      return;
    }
    Share.share({ message: buildCSV(txs), title: 'Transactions Export' });
    onClose();
  }

  function handleClearData() {
    Alert.alert(
      'Clear All Data',
      'This will permanently delete all transactions, goals, and budget settings. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Everything',
          style: 'destructive',
          onPress: () => {
            clearAllData();
            onDataCleared?.();
            onClose();
          },
        },
      ]
    );
  }

  const txCount = visible ? getTransactions().length : 0;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={s.root}>
        {/* Backdrop */}
        <Animated.View style={[s.backdrop, { opacity: fadeAnim }]}>
          <TouchableWithoutFeedback onPress={onClose}>
            <View style={{ flex: 1 }} />
          </TouchableWithoutFeedback>
        </Animated.View>

        {/* Drawer panel */}
        <Animated.View style={[s.drawer, { transform: [{ translateX: slideAnim }] }]}>

          {/* Profile header */}
          <View style={s.profile}>
            <View style={s.avatarRing}>
              <Image source={{ uri: 'https://i.pravatar.cc/80?img=47' }} style={s.avatar} />
            </View>
            <View style={s.profileText}>
              <Text style={s.profileName}>My Wallet</Text>
              <Text style={s.profileSub}>NOCTURNAL PULSE</Text>
            </View>
          </View>

          {/* Stats strip */}
          <View style={s.statsStrip}>
            <View style={s.statItem}>
              <LayoutList size={13} color={C.primary} />
              <Text style={s.statNum}>{txCount}</Text>
              <Text style={s.statLabel}>Transactions</Text>
            </View>
            <View style={s.statDivider} />
            <View style={s.statItem}>
              <TrendingUp size={13} color={C.primary} />
              <Text style={s.statNum}>Active</Text>
              <Text style={s.statLabel}>Status</Text>
            </View>
            <View style={s.statDivider} />
            <View style={s.statItem}>
              <BarChart2 size={13} color={C.primary} />
              <Text style={s.statNum}>₱</Text>
              <Text style={s.statLabel}>Currency</Text>
            </View>
          </View>

          <View style={s.divider} />

          {/* Menu items */}
          <Text style={s.sectionLabel}>SETTINGS</Text>
          <MenuRow
            icon={SlidersHorizontal}
            label="Budget Setup"
            sub="Customize monthly limits per category"
            onPress={() => setBudgetOpen(true)}
          />

          <Text style={s.sectionLabel}>DATA</Text>
          <MenuRow
            icon={Download}
            label="Export Transactions"
            sub="Share as CSV file"
            onPress={handleExport}
          />
          <MenuRow
            icon={Archive}
            label="All Transactions"
            sub={`${txCount} record${txCount !== 1 ? 's' : ''} stored locally`}
            onPress={onClose}
          />

          <View style={s.divider} />

          <MenuRow
            icon={Trash2}
            label="Clear All Data"
            sub="Permanently delete all records"
            onPress={handleClearData}
            danger
          />

          {/* Footer */}
          <View style={s.footer}>
            <Text style={s.footerText}>Nocturnal Pulse · v1.0.0</Text>
            <Text style={s.footerSub}>Data stored locally on device</Text>
          </View>

        </Animated.View>
      </View>

      <BudgetSetupSheet visible={budgetOpen} onClose={() => setBudgetOpen(false)} />
    </Modal>
  );
}

const DRAWER_WIDTH = 300;

const s = StyleSheet.create({
  root:    { flex: 1, flexDirection: 'row' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' },

  drawer: {
    width: DRAWER_WIDTH, backgroundColor: C.surfaceLowest,
    paddingBottom: 32,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 8, height: 0 }, elevation: 20,
  },

  profile: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingHorizontal: 20, paddingTop: 56, paddingBottom: 20,
    backgroundColor: C.primary,
  },
  avatarRing: {
    width: 52, height: 52, borderRadius: 26, overflow: 'hidden',
    borderWidth: 2.5, borderColor: C.primaryContainer,
  },
  avatar:      { width: '100%', height: '100%' },
  profileText: { flex: 1 },
  profileName: { fontSize: 17, fontWeight: '800', color: '#ffffff', marginBottom: 2 },
  profileSub:  { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, color: 'rgba(255,255,255,0.65)' },

  statsStrip: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.primaryContainerAlpha,
    paddingVertical: 14, paddingHorizontal: 20,
  },
  statItem:    { flex: 1, alignItems: 'center', gap: 3 },
  statNum:     { fontSize: 13, fontWeight: '900', color: C.onSurface },
  statLabel:   { fontSize: 9, fontWeight: '600', color: C.onSurfaceVariant, letterSpacing: 0.5 },
  statDivider: { width: 1, height: 28, backgroundColor: C.surfaceHigh },

  divider: { height: 1, backgroundColor: C.surfaceHigh, marginVertical: 8 },

  sectionLabel: {
    fontSize: 10, fontWeight: '800', letterSpacing: 1.5,
    color: C.outline, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4,
  },

  menuItem: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingHorizontal: 20, paddingVertical: 13, borderRadius: 0,
  },
  menuIconWrap: {
    width: 36, height: 36, borderRadius: 11,
    backgroundColor: C.primaryContainerAlpha,
    alignItems: 'center', justifyContent: 'center',
  },
  menuIconWrapDanger: { backgroundColor: C.dangerBg },
  menuText:  { flex: 1 },
  menuLabel: { fontSize: 14, fontWeight: '700', color: C.onSurface, marginBottom: 1 },
  menuSub:   { fontSize: 11, fontWeight: '400', color: C.onSurfaceVariant },

  footer: { marginTop: 'auto', paddingHorizontal: 20, paddingTop: 24, alignItems: 'center' },
  footerText: { fontSize: 11, fontWeight: '700', color: C.outline, letterSpacing: 0.5 },
  footerSub:  { fontSize: 10, fontWeight: '400', color: C.outline, marginTop: 2 },
});

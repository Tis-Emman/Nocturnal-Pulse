import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Image, Modal, Pressable, Share,
  StyleSheet, Text, TouchableWithoutFeedback, View,
} from 'react-native';
import {
  SlidersHorizontal, Download, Trash2, ChevronRight,
  TrendingUp, BarChart2, Archive, LayoutList, RefreshCw, AlertCircle,
} from 'lucide-react-native';
import { BudgetSetupSheet } from '@/components/budget-setup-sheet';
import { RecurringManager } from '@/components/recurring-manager';
import { PaymentMethodManager } from '@/components/payment-method-manager';
import { getTransactions, clearAllData, getSetting, type Transaction } from '@/services/db';
import { useTheme } from '@/theme';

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
  const C = useTheme();
  const s = StyleSheet.create({
    item:      { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 13 },
    iconWrap:  { width: 36, height: 36, borderRadius: 11, backgroundColor: danger ? C.dangerBg : C.primaryContainerAlpha, alignItems: 'center', justifyContent: 'center' },
    text:      { flex: 1 },
    label:     { fontSize: 14, fontWeight: '700', color: danger ? C.danger : C.onSurface, marginBottom: 1 },
    sub:       { fontSize: 11, fontWeight: '400', color: C.onSurfaceVariant },
  });
  return (
    <Pressable
      style={({ pressed }) => [s.item, pressed && { backgroundColor: danger ? C.dangerBg : C.surfaceLow }]}
      onPress={onPress}
    >
      <View style={s.iconWrap}>
        <Icon size={16} color={danger ? C.danger : C.primary} />
      </View>
      <View style={s.text}>
        <Text style={s.label}>{label}</Text>
        <Text style={s.sub}>{sub}</Text>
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
  const C         = useTheme();
  const slideAnim = useRef(new Animated.Value(-320)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const [budgetOpen, setBudgetOpen]           = useState(false);
  const [recurringOpen, setRecurringOpen]     = useState(false);
  const [pmOpen, setPmOpen]                   = useState(false);
  const [clearConfirm, setClearConfirm]       = useState(false);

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
    if (txs.length === 0) { onClose(); return; }
    Share.share({ message: buildCSV(txs), title: 'Transactions Export' });
    onClose();
  }

  function handleClearData() {
    clearAllData();
    onDataCleared?.();
    setClearConfirm(false);
    onClose();
  }

  const txCount  = visible ? getTransactions().length : 0;
  const userName = getSetting('user_name') ?? 'My Wallet';

  const s = StyleSheet.create({
    root:    { flex: 1, flexDirection: 'row' },
    backdrop:{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.48)' },
    drawer:  {
      width: 300, backgroundColor: C.surfaceLowest, paddingBottom: 32,
      shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 8, height: 0 }, elevation: 20,
    },
    profile:     { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 56, paddingBottom: 20, backgroundColor: C.primaryCard },
    avatarRing:  { width: 52, height: 52, borderRadius: 26, overflow: 'hidden', borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.4)' },
    avatar:      { width: '100%', height: '100%' },
    profileText: { flex: 1 },
    profileName: { fontSize: 17, fontWeight: '800', color: '#ffffff', marginBottom: 2 },
    profileSub:  { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, color: 'rgba(255,255,255,0.65)' },
    statsStrip:  { flexDirection: 'row', alignItems: 'center', backgroundColor: C.primaryContainerAlpha, paddingVertical: 14, paddingHorizontal: 20 },
    statItem:    { flex: 1, alignItems: 'center', gap: 3 },
    statNum:     { fontSize: 13, fontWeight: '900', color: C.onSurface },
    statLabel:   { fontSize: 9, fontWeight: '600', color: C.onSurfaceVariant, letterSpacing: 0.5 },
    statDivider: { width: 1, height: 28, backgroundColor: C.surfaceHigh },
    divider:     { height: 1, backgroundColor: C.surfaceHigh, marginVertical: 8 },
    sectionLabel:{ fontSize: 10, fontWeight: '800', letterSpacing: 1.5, color: C.outline, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
    footer:      { marginTop: 'auto', paddingHorizontal: 20, paddingTop: 24, alignItems: 'center' },
    footerText:  { fontSize: 11, fontWeight: '700', color: C.outline, letterSpacing: 0.5 },
    footerSub:   { fontSize: 10, fontWeight: '400', color: C.outline, marginTop: 2 },
    // clear confirm
    cfBackdrop:  { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
    cfCenter:    { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
    cfCard:      { width: '100%', backgroundColor: C.surfaceLowest, borderRadius: 24, padding: 24, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20, elevation: 12 },
    cfIconWrap:  { width: 56, height: 56, borderRadius: 28, backgroundColor: C.dangerBg, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
    cfTitle:     { fontSize: 18, fontWeight: '800', color: C.onSurface, marginBottom: 8, textAlign: 'center' },
    cfBody:      { fontSize: 13, color: C.onSurfaceVariant, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
    cfBtnRow:    { flexDirection: 'row', gap: 12, width: '100%' },
    cfCancel:    { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: C.surfaceLow, alignItems: 'center' },
    cfCancelTxt: { fontSize: 14, fontWeight: '700', color: C.onSurfaceVariant },
    cfDelete:    { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: C.danger, alignItems: 'center' },
    cfDeleteTxt: { fontSize: 14, fontWeight: '700', color: '#fff' },
  });

  return (
    <>
      <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
        <View style={s.root}>
          <Animated.View style={[s.backdrop, { opacity: fadeAnim }]}>
            <TouchableWithoutFeedback onPress={onClose}><View style={{ flex: 1 }} /></TouchableWithoutFeedback>
          </Animated.View>

          <Animated.View style={[s.drawer, { transform: [{ translateX: slideAnim }] }]}>
            <View style={s.profile}>
              <View style={s.avatarRing}>
                <Image source={{ uri: 'https://i.pravatar.cc/80?img=47' }} style={s.avatar} />
              </View>
              <View style={s.profileText}>
                <Text style={s.profileName}>{userName}</Text>
                <Text style={s.profileSub}>NOCTURNAL PULSE</Text>
              </View>
            </View>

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

            <Text style={s.sectionLabel}>SETTINGS</Text>
            <MenuRow icon={SlidersHorizontal} label="Budget Setup" sub="Customize monthly limits per category" onPress={() => setBudgetOpen(true)} />
            <MenuRow icon={RefreshCw} label="Recurring Transactions" sub="View and manage auto-recurring entries" onPress={() => setRecurringOpen(true)} />
            <MenuRow icon={Archive} label="Payment Methods" sub="Add, rename, or remove payment methods" onPress={() => setPmOpen(true)} />

            <Text style={s.sectionLabel}>DATA</Text>
            <MenuRow icon={Download} label="Export Transactions" sub="Share as CSV file" onPress={handleExport} />
            <MenuRow icon={Archive} label="All Transactions" sub={`${txCount} record${txCount !== 1 ? 's' : ''} stored locally`} onPress={onClose} />

            <View style={s.divider} />
            <MenuRow icon={Trash2} label="Clear All Data" sub="Permanently delete all records" onPress={() => setClearConfirm(true)} danger />

            <View style={s.footer}>
              <Text style={s.footerText}>Nocturnal Pulse · v1.0.0</Text>
              <Text style={s.footerSub}>Data stored locally on device</Text>
            </View>
          </Animated.View>
        </View>

        {/* Clear data confirmation */}
        {clearConfirm && (
          <Modal transparent animationType="fade" onRequestClose={() => setClearConfirm(false)}>
            <Pressable style={s.cfBackdrop} onPress={() => setClearConfirm(false)} />
            <View style={s.cfCenter}>
              <View style={s.cfCard}>
                <View style={s.cfIconWrap}><AlertCircle size={26} color={C.danger} /></View>
                <Text style={s.cfTitle}>Clear All Data?</Text>
                <Text style={s.cfBody}>
                  This will permanently delete all transactions, goals, and budget settings. This cannot be undone.
                </Text>
                <View style={s.cfBtnRow}>
                  <Pressable style={s.cfCancel} onPress={() => setClearConfirm(false)}>
                    <Text style={s.cfCancelTxt}>Cancel</Text>
                  </Pressable>
                  <Pressable style={s.cfDelete} onPress={handleClearData}>
                    <Text style={s.cfDeleteTxt}>Clear Everything</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>
        )}

        <BudgetSetupSheet visible={budgetOpen} onClose={() => setBudgetOpen(false)} />
        <PaymentMethodManager visible={pmOpen} onClose={() => setPmOpen(false)} />
      </Modal>

      <RecurringManager visible={recurringOpen} onClose={() => setRecurringOpen(false)} onChanged={onDataCleared} />
    </>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, View,
  Animated, TouchableWithoutFeedback,
} from 'react-native';
import {
  RefreshCw, Trash2, UtensilsCrossed, Home, Car, ShoppingBag,
  Dumbbell, Music2, Zap, CreditCard, Briefcase, Landmark, Wallet, X,
} from 'lucide-react-native';
import {
  getRecurringTemplates, stopRecurring, type Transaction,
} from '@/services/db';
import { useTheme } from '@/theme';

const CATEGORY_ICON: Record<string, React.ComponentType<{ size: number; color: string }>> = {
  food: UtensilsCrossed, housing: Home, transport: Car, shopping: ShoppingBag,
  health: Dumbbell, entertainment: Music2, utilities: Zap, salary: CreditCard,
  business: Briefcase, investment: Landmark, other: Wallet,
};
const CATEGORY_LABEL: Record<string, string> = {
  food: 'Food & Dining', housing: 'Housing', transport: 'Transportation',
  shopping: 'Shopping', health: 'Health & Wellness', entertainment: 'Entertainment',
  utilities: 'Utilities', salary: 'Salary', business: 'Business Income',
  investment: 'Investments', other: 'Other',
};

interface Props {
  visible: boolean;
  onClose: () => void;
  onChanged?: () => void;
}

export function RecurringManager({ visible, onClose, onChanged }: Props) {
  const C = useTheme();
  const [templates, setTemplates] = useState<Transaction[]>([]);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const slideAnim = React.useRef(new Animated.Value(600)).current;
  const fadeAnim  = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setTemplates(getRecurringTemplates());
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, bounciness: 3, speed: 18, useNativeDriver: true }),
        Animated.timing(fadeAnim,  { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 600, duration: 220, useNativeDriver: true }),
        Animated.timing(fadeAnim,  { toValue: 0,   duration: 180, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  function handleStop(tx: Transaction) {
    setConfirmId(tx.id);
  }

  function confirmStop() {
    const tx = templates.find(t => t.id === confirmId);
    if (tx) {
      stopRecurring(tx);
      setTemplates(getRecurringTemplates());
      onChanged?.();
    }
    setConfirmId(null);
  }

  const s = StyleSheet.create({
    root:       { flex: 1 },
    backdrop:   { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
    sheet:      { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.surfaceLowest, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '80%', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 20, elevation: 16 },
    handle:     { width: 40, height: 4, borderRadius: 2, backgroundColor: C.surfaceHigh, alignSelf: 'center', marginTop: 12, marginBottom: 4 },
    header:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 },
    title:      { fontSize: 18, fontWeight: '800', color: C.onSurface },
    closeBtn:   { width: 32, height: 32, borderRadius: 16, backgroundColor: C.surfaceLow, alignItems: 'center', justifyContent: 'center' },
    scroll:     { paddingHorizontal: 16, paddingBottom: 32 },
    empty:      { alignItems: 'center', paddingVertical: 48, gap: 12 },
    emptyText:  { fontSize: 15, fontWeight: '700', color: C.onSurfaceVariant },
    emptySub:   { fontSize: 13, color: C.outline, textAlign: 'center', lineHeight: 20 },
    row:        { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surfaceLow, borderRadius: 16, padding: 14, marginBottom: 8 },
    iconWrap:   { width: 42, height: 42, borderRadius: 12, backgroundColor: C.primaryContainerAlpha, alignItems: 'center', justifyContent: 'center' },
    info:       { flex: 1 },
    rowName:    { fontSize: 14, fontWeight: '700', color: C.onSurface, marginBottom: 2 },
    rowSub:     { fontSize: 11, fontWeight: '500', color: C.onSurfaceVariant },
    rowRight:   { alignItems: 'flex-end', gap: 6 },
    amount:     { fontSize: 14, fontWeight: '900', color: C.onSurface },
    amountInc:  { color: C.primary },
    badge:      { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: C.primaryContainerAlpha, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
    badgeText:  { fontSize: 9, fontWeight: '800', color: C.primary, letterSpacing: 0.5 },
    stopBtn:    { width: 32, height: 32, borderRadius: 10, backgroundColor: C.dangerBg, alignItems: 'center', justifyContent: 'center' },
    // confirm modal
    cfBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
    cfCenter:   { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
    cfCard:     { width: '100%', backgroundColor: C.surfaceLowest, borderRadius: 24, padding: 24, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20, elevation: 12 },
    cfTitle:    { fontSize: 17, fontWeight: '800', color: C.onSurface, marginBottom: 8 },
    cfBody:     { fontSize: 13, color: C.onSurfaceVariant, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
    cfBtnRow:   { flexDirection: 'row', gap: 12, width: '100%' },
    cfCancel:   { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: C.surfaceLow, alignItems: 'center' },
    cfCancelTxt:{ fontSize: 14, fontWeight: '700', color: C.onSurfaceVariant },
    cfStop:     { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: C.danger, alignItems: 'center' },
    cfStopTxt:  { fontSize: 14, fontWeight: '700', color: '#fff' },
  });

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={s.root}>
        <Animated.View style={[s.backdrop, { opacity: fadeAnim }]}>
          <TouchableWithoutFeedback onPress={onClose}><View style={{ flex: 1 }} /></TouchableWithoutFeedback>
        </Animated.View>

        <Animated.View style={[s.sheet, { transform: [{ translateY: slideAnim }] }]}>
          <View style={s.handle} />
          <View style={s.header}>
            <Text style={s.title}>Recurring Transactions</Text>
            <Pressable style={s.closeBtn} onPress={onClose}>
              <X size={15} color={C.onSurfaceVariant} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
            {templates.length === 0 ? (
              <View style={s.empty}>
                <RefreshCw size={32} color={C.surfaceHigh} />
                <Text style={s.emptyText}>No recurring transactions</Text>
                <Text style={s.emptySub}>
                  When you add a transaction and mark it as recurring, it will appear here.
                </Text>
              </View>
            ) : templates.map((tx) => {
              const isIncome = tx.type === 'income';
              const Icon = CATEGORY_ICON[tx.category] ?? Wallet;
              const catLabel = CATEGORY_LABEL[tx.category] ?? tx.category;
              const amt = '₱' + tx.amount.toLocaleString('en-PH', { minimumFractionDigits: 2 });
              return (
                <View key={tx.id} style={s.row}>
                  <View style={s.iconWrap}>
                    <Icon size={18} color={C.primary} />
                  </View>
                  <View style={s.info}>
                    <Text style={s.rowName} numberOfLines={1}>{tx.description || catLabel}</Text>
                    <Text style={s.rowSub}>{catLabel} · {tx.payment_method}</Text>
                  </View>
                  <View style={s.rowRight}>
                    <Text style={[s.amount, isIncome && s.amountInc]}>
                      {isIncome ? '+ ' : '- '}{amt}
                    </Text>
                    <View style={s.badge}>
                      <RefreshCw size={8} color={C.primary} />
                      <Text style={s.badgeText}>MONTHLY</Text>
                    </View>
                  </View>
                  <Pressable style={s.stopBtn} onPress={() => handleStop(tx)}>
                    <Trash2 size={14} color={C.danger} />
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        </Animated.View>

        {/* Confirm stop modal */}
        {confirmId !== null && (
          <Modal transparent animationType="fade" onRequestClose={() => setConfirmId(null)}>
            <Pressable style={s.cfBackdrop} onPress={() => setConfirmId(null)} />
            <View style={s.cfCenter}>
              <View style={s.cfCard}>
                <Text style={s.cfTitle}>Stop Recurring?</Text>
                <Text style={s.cfBody}>
                  This transaction will no longer auto-generate each month. Existing entries are kept.
                </Text>
                <View style={s.cfBtnRow}>
                  <Pressable style={s.cfCancel} onPress={() => setConfirmId(null)}>
                    <Text style={s.cfCancelTxt}>Cancel</Text>
                  </Pressable>
                  <Pressable style={s.cfStop} onPress={confirmStop}>
                    <Text style={s.cfStopTxt}>Stop</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>
        )}
      </View>
    </Modal>
  );
}

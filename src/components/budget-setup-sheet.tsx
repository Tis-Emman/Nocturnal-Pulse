import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import {
  Car,
  Check,
  Dumbbell,
  Home,
  Music2,
  ShoppingBag,
  UtensilsCrossed,
  Wallet,
  X,
  Zap,
} from 'lucide-react-native';
import { getBudgets, setBudget } from '@/services/db';

// ─── Tokens ───────────────────────────────────────────────────────────────────
const C = {
  primary: '#006a33',
  primaryContainerAlpha: '#3fff8b28',
  surface: '#f5f6f7',
  surfaceLowest: '#ffffff',
  surfaceLow: '#eff1f2',
  surfaceHigh: '#e0e3e4',
  onSurface: '#2c2f30',
  onSurfaceVariant: '#595c5d',
  outline: '#abadae',
  warning: '#e65100',
};

// ─── Category config ──────────────────────────────────────────────────────────
const BUDGET_CATEGORIES = [
  { id: 'food',          label: 'Food & Dining',   Icon: UtensilsCrossed, color: '#e65100', bg: '#fff3e0', default: 18000 },
  { id: 'housing',       label: 'Housing',         Icon: Home,            color: '#1565c0', bg: '#e3f2fd', default: 30000 },
  { id: 'transport',     label: 'Transportation',  Icon: Car,             color: '#6a1b9a', bg: '#f3e5f5', default: 12000 },
  { id: 'shopping',      label: 'Shopping',        Icon: ShoppingBag,     color: '#ad1457', bg: '#fce4ec', default: 15000 },
  { id: 'health',        label: 'Health',          Icon: Dumbbell,        color: '#2e7d32', bg: '#e8f5e9', default: 8000  },
  { id: 'entertainment', label: 'Entertainment',   Icon: Music2,          color: '#f57f17', bg: '#fffde7', default: 5000  },
  { id: 'utilities',     label: 'Utilities',       Icon: Zap,             color: '#0277bd', bg: '#e1f5fe', default: 6000  },
  { id: 'other',         label: 'Other',           Icon: Wallet,          color: '#37474f', bg: '#eceff1', default: 5000  },
];

// ─── Props ────────────────────────────────────────────────────────────────────
interface BudgetSetupSheetProps {
  visible: boolean;
  onClose: () => void;
  onSave?: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────
export function BudgetSetupSheet({ visible, onClose, onSave }: BudgetSetupSheetProps) {
  const slideAnim = useRef(new Animated.Value(700)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  // amounts keyed by category id
  const [amounts, setAmounts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (visible) {
      const saved = getBudgets();
      const initial: Record<string, string> = {};
      for (const cat of BUDGET_CATEGORIES) {
        const val = saved[cat.id] ?? cat.default;
        initial[cat.id] = val > 0 ? String(val) : '';
      }
      setAmounts(initial);

      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, bounciness: 4 }),
        Animated.timing(fadeAnim,  { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 700, duration: 250, useNativeDriver: true }),
        Animated.timing(fadeAnim,  { toValue: 0,   duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  function handleSave() {
    for (const cat of BUDGET_CATEGORIES) {
      const num = parseFloat((amounts[cat.id] ?? '').replace(/,/g, ''));
      setBudget(cat.id, isNaN(num) || num < 0 ? 0 : num);
    }
    onSave?.();
    onClose();
  }

  function setAmount(id: string, text: string) {
    setAmounts(prev => ({ ...prev, [id]: text.replace(/[^0-9.]/g, '') }));
  }

  const total = BUDGET_CATEGORIES.reduce((sum, cat) => {
    const n = parseFloat((amounts[cat.id] ?? '').replace(/,/g, ''));
    return sum + (isNaN(n) ? 0 : n);
  }, 0);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View style={[s.backdrop, { opacity: fadeAnim }]}>
          <TouchableWithoutFeedback onPress={onClose}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
        </Animated.View>

        <Animated.View style={[s.sheet, { transform: [{ translateY: slideAnim }] }]}>
          <View style={s.handle} />

          <View style={s.header}>
            <View>
              <Text style={s.title}>Monthly Budgets</Text>
              <Text style={s.subtitle}>Set spending limits per category</Text>
            </View>
            <Pressable onPress={onClose} style={s.closeBtn} hitSlop={8}>
              <X size={20} color={C.onSurfaceVariant} />
            </Pressable>
          </View>

          {/* Total budget summary */}
          <View style={s.totalRow}>
            <Text style={s.totalLabel}>TOTAL MONTHLY BUDGET</Text>
            <Text style={s.totalAmount}>
              ₱{total.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </Text>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.scrollContent}
          >
            {BUDGET_CATEGORIES.map((cat) => {
              const Icon = cat.Icon;
              const val  = amounts[cat.id] ?? '';
              return (
                <View key={cat.id} style={s.row}>
                  <View style={[s.iconWrap, { backgroundColor: cat.bg }]}>
                    <Icon size={16} color={cat.color} />
                  </View>
                  <Text style={s.catLabel}>{cat.label}</Text>
                  <View style={s.inputWrap}>
                    <Text style={s.peso}>₱</Text>
                    <TextInput
                      style={s.input}
                      value={val}
                      onChangeText={(t) => setAmount(cat.id, t)}
                      placeholder="0"
                      placeholderTextColor={C.outline}
                      keyboardType="decimal-pad"
                      returnKeyType="done"
                      onSubmitEditing={Keyboard.dismiss}
                    />
                  </View>
                </View>
              );
            })}

            <View style={{ height: 8 }} />
          </ScrollView>

          {/* Save button */}
          <View style={s.footer}>
            <Pressable
              style={({ pressed }) => [s.saveBtn, pressed && { opacity: 0.85 }]}
              onPress={handleSave}
            >
              <Check size={16} color="#fff" />
              <Text style={s.saveBtnText}>Save Budgets</Text>
            </Pressable>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  overlay:  { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: C.surfaceLowest,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 20,
  },
  handle: {
    width: 40, height: 4, borderRadius: 999,
    backgroundColor: C.surfaceHigh,
    alignSelf: 'center', marginBottom: 12,
  },
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', paddingHorizontal: 20, marginBottom: 12,
  },
  title:    { fontSize: 18, fontWeight: '800', color: C.onSurface },
  subtitle: { fontSize: 12, fontWeight: '500', color: C.onSurfaceVariant, marginTop: 2 },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: C.surfaceLow,
    alignItems: 'center', justifyContent: 'center',
  },

  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginHorizontal: 20, marginBottom: 16,
    backgroundColor: C.primaryContainerAlpha,
    borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10,
  },
  totalLabel:  { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, color: C.primary },
  totalAmount: { fontSize: 16, fontWeight: '900', color: C.primary },

  scrollContent: { paddingHorizontal: 20 },

  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: C.surfaceHigh,
  },
  iconWrap: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  catLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: C.onSurface },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: C.surfaceLow, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 8, minWidth: 110,
  },
  peso:  { fontSize: 13, fontWeight: '700', color: C.onSurfaceVariant },
  input: { fontSize: 14, fontWeight: '700', color: C.onSurface, minWidth: 70, textAlign: 'right', padding: 0 },

  footer: { padding: 20, paddingTop: 12 },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: C.primary, borderRadius: 16, paddingVertical: 16,
    shadowColor: C.primary, shadowOpacity: 0.35, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  saveBtnText: { fontSize: 16, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
});

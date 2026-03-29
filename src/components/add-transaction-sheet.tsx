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
  Briefcase,
  CalendarDays,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Dumbbell,
  Home,
  Music2,
  Pencil,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
  X,
  Zap,
} from 'lucide-react-native';
import type { Transaction as DbTransaction } from '@/services/db';

// ─── Tokens ───────────────────────────────────────────────────────────────────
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
  error: '#b31b25',
};

// ─── Types ────────────────────────────────────────────────────────────────────
type TxType = 'expense' | 'income';

interface Category {
  id: string;
  label: string;
  Icon: React.ComponentType<{ size: number; color: string }>;
  color: string;
  bg: string;
}

const EXPENSE_CATEGORIES: Category[] = [
  { id: 'food',          label: 'Food',      Icon: UtensilsCrossed, color: '#e65100', bg: '#fff3e0' },
  { id: 'housing',       label: 'Housing',   Icon: Home,            color: '#1565c0', bg: '#e3f2fd' },
  { id: 'transport',     label: 'Transport', Icon: Car,             color: '#6a1b9a', bg: '#f3e5f5' },
  { id: 'shopping',      label: 'Shopping',  Icon: ShoppingBag,     color: '#ad1457', bg: '#fce4ec' },
  { id: 'health',        label: 'Health',    Icon: Dumbbell,        color: '#2e7d32', bg: '#e8f5e9' },
  { id: 'entertainment', label: 'Entertain', Icon: Music2,          color: '#f57f17', bg: '#fffde7' },
  { id: 'utilities',     label: 'Utilities', Icon: Zap,             color: '#0277bd', bg: '#e1f5fe' },
  { id: 'other',         label: 'Other',     Icon: Wallet,          color: '#37474f', bg: '#eceff1' },
];

const INCOME_CATEGORIES: Category[] = [
  { id: 'salary',     label: 'Salary',     Icon: CreditCard,  color: C.primary, bg: C.primaryContainerAlpha },
  { id: 'business',   label: 'Business',   Icon: Briefcase,   color: '#1565c0', bg: '#e3f2fd' },
  { id: 'investment', label: 'Investment', Icon: TrendingUp,  color: '#6a1b9a', bg: '#f3e5f5' },
  { id: 'other',      label: 'Other',      Icon: Wallet,      color: '#37474f', bg: '#eceff1' },
];

const PAYMENT_METHODS = ['VISA 4242', 'AMEX Gold', 'Main Vault', 'GCash', 'Cash'];

// ─── Date helpers ──────────────────────────────────────────────────────────────
function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function offsetDate(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDateLabel(iso: string): string {
  const today     = todayISO();
  const yesterday = offsetDate(today, -1);
  const tomorrow  = offsetDate(today, 1);
  if (iso === today)     return 'Today';
  if (iso === yesterday) return 'Yesterday';
  if (iso === tomorrow)  return 'Tomorrow';
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

// ─── Mini calendar ────────────────────────────────────────────────────────────
function MiniCalendar({
  selected,
  onSelect,
  onClose,
}: {
  selected: string;
  onSelect: (iso: string) => void;
  onClose: () => void;
}) {
  const selDate  = new Date(selected + 'T00:00:00');
  const [year, setYear]   = useState(selDate.getFullYear());
  const [month, setMonth] = useState(selDate.getMonth()); // 0-based

  const today = todayISO();

  // First day of month + total days
  const firstDay  = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMo  = new Date(year, month + 1, 0).getDate();

  const monthName = new Date(year, month, 1).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });

  function prevMonth() {
    if (month === 0) { setMonth(11); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  }
  function nextMonth() {
    if (month === 11) { setMonth(0); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  }

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMo }, (_, i) => i + 1),
  ];

  return (
    <View style={cal.container}>
      <View style={cal.header}>
        <Pressable onPress={prevMonth} style={cal.navBtn} hitSlop={8}>
          <ChevronLeft size={16} color={C.primary} />
        </Pressable>
        <Text style={cal.monthLabel}>{monthName}</Text>
        <Pressable onPress={nextMonth} style={cal.navBtn} hitSlop={8}>
          <ChevronRight size={16} color={C.primary} />
        </Pressable>
      </View>

      <View style={cal.weekRow}>
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
          <Text key={d} style={cal.weekDay}>{d}</Text>
        ))}
      </View>

      <View style={cal.grid}>
        {cells.map((day, i) => {
          if (!day) return <View key={`e${i}`} style={cal.cell} />;
          const iso      = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isSelected = iso === selected;
          const isToday  = iso === today;
          const isFuture = iso > today;
          return (
            <Pressable
              key={iso}
              style={[cal.cell, isSelected && cal.cellSelected, isToday && !isSelected && cal.cellToday]}
              onPress={() => { if (!isFuture) { onSelect(iso); onClose(); } }}
              disabled={isFuture}
            >
              <Text style={[
                cal.cellText,
                isSelected && cal.cellTextSelected,
                isToday && !isSelected && cal.cellTextToday,
                isFuture && cal.cellTextFuture,
              ]}>
                {day}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const cal = StyleSheet.create({
  container: {
    backgroundColor: C.surfaceLowest,
    borderRadius: 16,
    padding: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: C.surfaceHigh,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  navBtn:  { padding: 4 },
  monthLabel: { fontSize: 13, fontWeight: '800', color: C.onSurface },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekDay: { flex: 1, textAlign: 'center', fontSize: 9, fontWeight: '700', color: C.onSurfaceVariant, letterSpacing: 0.3 },
  grid:   { flexDirection: 'row', flexWrap: 'wrap' },
  cell:   { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  cellSelected: { backgroundColor: C.primary, borderRadius: 999 },
  cellToday:    { borderWidth: 1.5, borderColor: C.primary, borderRadius: 999 },
  cellText:          { fontSize: 12, fontWeight: '600', color: C.onSurface },
  cellTextSelected:  { color: '#fff', fontWeight: '800' },
  cellTextToday:     { color: C.primary, fontWeight: '800' },
  cellTextFuture:    { color: C.outline },
});

// ─── Props ────────────────────────────────────────────────────────────────────
interface AddTransactionSheetProps {
  visible: boolean;
  onClose: () => void;
  editTx?: DbTransaction | null;
  onAdd?: (tx: {
    type: TxType;
    amount: number;
    category: string;
    description: string;
    paymentMethod: string;
    date: string;
  }) => void;
  onEdit?: (id: number, tx: {
    type: TxType;
    amount: number;
    category: string;
    description: string;
    paymentMethod: string;
    date: string;
  }) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────
export function AddTransactionSheet({
  visible,
  onClose,
  editTx,
  onAdd,
  onEdit,
}: AddTransactionSheetProps) {
  const slideAnim = useRef(new Animated.Value(600)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  const isEditMode = !!editTx;

  const [type, setType]                 = useState<TxType>('expense');
  const [amount, setAmount]             = useState('');
  const [categoryId, setCategoryId]     = useState('');
  const [description, setDescription]  = useState('');
  const [payment, setPayment]           = useState(PAYMENT_METHODS[0]);
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [showCalendar, setShowCalendar] = useState(false);
  const [isRecurring, setIsRecurring]   = useState(false);
  const [error, setError]               = useState('');

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  // Populate form when editing
  useEffect(() => {
    if (visible) {
      if (editTx) {
        setType(editTx.type);
        setAmount(String(editTx.amount));
        setCategoryId(editTx.category);
        setDescription(editTx.description);
        setPayment(editTx.payment_method || PAYMENT_METHODS[0]);
        setSelectedDate(editTx.date);
        setIsRecurring(editTx.is_recurring === 1);
      } else {
        setType('expense');
        setAmount('');
        setCategoryId('');
        setDescription('');
        setPayment(PAYMENT_METHODS[0]);
        setSelectedDate(todayISO());
        setIsRecurring(false);
      }
      setError('');
      setShowCalendar(false);
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, bounciness: 4 }),
        Animated.timing(fadeAnim,  { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 600, duration: 250, useNativeDriver: true }),
        Animated.timing(fadeAnim,  { toValue: 0,   duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  function handleSubmit() {
    const num = parseFloat(amount.replace(/,/g, ''));
    if (!amount || isNaN(num) || num <= 0) { setError('Please enter a valid amount.'); return; }
    if (!categoryId) { setError('Please select a category.'); return; }
    setError('');

    const tx = { type, amount: num, category: categoryId, description, paymentMethod: payment, date: selectedDate, isRecurring };

    if (isEditMode && editTx) {
      onEdit?.(editTx.id, tx);
    } else {
      onAdd?.(tx);
    }
    onClose();
  }

  function formatAmountInput(text: string) {
    setAmount(text.replace(/[^0-9.]/g, ''));
  }

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Backdrop */}
        <Animated.View style={[s.backdrop, { opacity: fadeAnim }]}>
          <TouchableWithoutFeedback onPress={onClose}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
        </Animated.View>

        {/* Sheet */}
        <Animated.View style={[s.sheet, { transform: [{ translateY: slideAnim }] }]}>
          <View style={s.handle} />

          {/* Header */}
          <View style={s.sheetHeader}>
            <View style={s.sheetTitleRow}>
              {isEditMode && <Pencil size={15} color={C.primary} />}
              <Text style={s.sheetTitle}>
                {isEditMode ? 'Edit Transaction' : 'Add Transaction'}
              </Text>
            </View>
            <Pressable onPress={onClose} style={s.closeBtn} hitSlop={8}>
              <X size={20} color={C.onSurfaceVariant} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.scrollContent}
          >
            {/* Type Toggle */}
            <View style={s.typeToggle}>
              {(['expense', 'income'] as TxType[]).map((t) => (
                <Pressable
                  key={t}
                  style={[s.typeBtn, type === t && s.typeBtnActive]}
                  onPress={() => { setType(t); setCategoryId(''); }}
                >
                  <Text style={[s.typeBtnText, type === t && s.typeBtnTextActive]}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Amount Input */}
            <View style={s.amountWrap}>
              <Text style={s.currencySymbol}>₱</Text>
              <TextInput
                style={s.amountInput}
                value={amount}
                onChangeText={formatAmountInput}
                placeholder="0.00"
                placeholderTextColor={C.outline}
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={Keyboard.dismiss}
              />
            </View>

            {/* Date Picker Row */}
            <Text style={s.fieldLabel}>Date</Text>
            <View style={s.dateRow}>
              <Pressable
                style={s.dateNavBtn}
                onPress={() => setSelectedDate(d => offsetDate(d, -1))}
                hitSlop={6}
              >
                <ChevronLeft size={18} color={C.primary} />
              </Pressable>

              <Pressable
                style={s.dateCenterBtn}
                onPress={() => setShowCalendar(v => !v)}
              >
                <CalendarDays size={14} color={C.primary} />
                <Text style={s.dateLabelText}>{formatDateLabel(selectedDate)}</Text>
                {selectedDate !== todayISO() && (
                  <Pressable
                    style={s.todayBadge}
                    onPress={() => { setSelectedDate(todayISO()); setShowCalendar(false); }}
                    hitSlop={4}
                  >
                    <Text style={s.todayBadgeText}>Today</Text>
                  </Pressable>
                )}
              </Pressable>

              <Pressable
                style={[s.dateNavBtn, selectedDate >= todayISO() && s.dateNavBtnDisabled]}
                onPress={() => {
                  if (selectedDate < todayISO()) setSelectedDate(d => offsetDate(d, 1));
                }}
                hitSlop={6}
                disabled={selectedDate >= todayISO()}
              >
                <ChevronRight size={18} color={selectedDate >= todayISO() ? C.outline : C.primary} />
              </Pressable>
            </View>

            {/* Calendar Dropdown */}
            {showCalendar && (
              <MiniCalendar
                selected={selectedDate}
                onSelect={setSelectedDate}
                onClose={() => setShowCalendar(false)}
              />
            )}

            {/* Category */}
            <Text style={s.fieldLabel}>Category</Text>
            <View style={s.categoryGrid}>
              {categories.map((cat) => {
                const active = categoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    style={[s.catChip, active && { borderColor: cat.color, borderWidth: 2 }]}
                    onPress={() => setCategoryId(cat.id)}
                  >
                    <View style={[s.catIcon, { backgroundColor: cat.bg }]}>
                      <cat.Icon size={16} color={cat.color} />
                    </View>
                    <Text style={[s.catLabel, active && { color: cat.color, fontWeight: '700' }]}>
                      {cat.label}
                    </Text>
                    {active && (
                      <View style={[s.catCheck, { backgroundColor: cat.color }]}>
                        <Check size={8} color="#fff" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>

            {/* Description */}
            <Text style={s.fieldLabel}>
              Description <Text style={s.optional}>(optional)</Text>
            </Text>
            <TextInput
              style={s.descInput}
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Grocery run at SM..."
              placeholderTextColor={C.outline}
              returnKeyType="done"
              onSubmitEditing={Keyboard.dismiss}
            />

            {/* Payment Method */}
            <Text style={s.fieldLabel}>Payment Method</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.paymentScroll}>
              {PAYMENT_METHODS.map((m) => (
                <Pressable
                  key={m}
                  style={[s.paymentChip, payment === m && s.paymentChipActive]}
                  onPress={() => setPayment(m)}
                >
                  <Text style={[s.paymentChipText, payment === m && s.paymentChipTextActive]}>
                    {m}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Recurring toggle */}
            <Pressable
              style={[s.recurringRow, isRecurring && s.recurringRowActive]}
              onPress={() => setIsRecurring(v => !v)}
            >
              <RefreshCw size={15} color={isRecurring ? C.primary : C.onSurfaceVariant} />
              <View style={s.recurringText}>
                <Text style={[s.recurringLabel, isRecurring && { color: C.primary }]}>Recurring Monthly</Text>
                <Text style={s.recurringDesc}>Auto-add this every month</Text>
              </View>
              <View style={[s.toggle, isRecurring && s.toggleOn]}>
                <View style={[s.toggleThumb, isRecurring && s.toggleThumbOn]} />
              </View>
            </Pressable>

            {!!error && <Text style={s.errorText}>{error}</Text>}

            <Pressable
              style={({ pressed }) => [s.submitBtn, pressed && s.submitBtnPressed]}
              onPress={handleSubmit}
            >
              <Text style={s.submitText}>
                {isEditMode
                  ? 'Save Changes'
                  : `Add ${type === 'expense' ? 'Expense' : 'Income'}`}
              </Text>
            </Pressable>

            <View style={{ height: 16 }} />
          </ScrollView>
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
    maxHeight: '94%',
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
  sheetHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingHorizontal: 20, marginBottom: 16,
  },
  sheetTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetTitle:    { fontSize: 18, fontWeight: '800', color: C.onSurface },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: C.surfaceLow,
    alignItems: 'center', justifyContent: 'center',
  },
  scrollContent: { paddingHorizontal: 20 },

  typeToggle: {
    flexDirection: 'row', backgroundColor: C.surfaceLow,
    borderRadius: 12, padding: 4, marginBottom: 24,
  },
  typeBtn:         { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  typeBtnActive:   { backgroundColor: C.primary, shadowColor: C.primary, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  typeBtnText:     { fontSize: 14, fontWeight: '600', color: C.onSurfaceVariant },
  typeBtnTextActive:{ color: '#ffffff', fontWeight: '700' },

  amountWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 28, gap: 6 },
  currencySymbol:{ fontSize: 28, fontWeight: '700', color: C.onSurface, marginTop: 4 },
  amountInput:   { fontSize: 48, fontWeight: '900', color: C.onSurface, minWidth: 120, textAlign: 'center', padding: 0 },

  fieldLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, color: C.onSurfaceVariant, marginBottom: 10, textTransform: 'uppercase' },
  optional:   { fontWeight: '400', textTransform: 'none', color: C.outline },

  // Date row
  dateRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.surfaceLow, borderRadius: 14,
    marginBottom: 20, overflow: 'hidden',
  },
  dateNavBtn: { padding: 14, alignItems: 'center', justifyContent: 'center' },
  dateNavBtnDisabled: { opacity: 0.35 },
  dateCenterBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 7, paddingVertical: 14,
  },
  dateLabelText: { fontSize: 14, fontWeight: '700', color: C.onSurface },
  todayBadge: {
    backgroundColor: C.primaryContainerAlpha,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
  },
  todayBadgeText: { fontSize: 10, fontWeight: '700', color: C.primary },

  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  catChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12,
    backgroundColor: C.surfaceLow, borderWidth: 2, borderColor: 'transparent', position: 'relative',
  },
  catIcon:  { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  catLabel: { fontSize: 13, fontWeight: '600', color: C.onSurface },
  catCheck: { position: 'absolute', top: -4, right: -4, width: 14, height: 14, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },

  descInput: { backgroundColor: C.surfaceLow, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, fontWeight: '500', color: C.onSurface, marginBottom: 24 },

  paymentScroll: { marginBottom: 24 },
  paymentChip:   { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: C.surfaceLow, marginRight: 8, borderWidth: 2, borderColor: 'transparent' },
  paymentChipActive:   { borderColor: C.primary, backgroundColor: C.primaryContainerAlpha },
  paymentChipText:     { fontSize: 13, fontWeight: '600', color: C.onSurfaceVariant },
  paymentChipTextActive:{ color: C.primary, fontWeight: '700' },

  recurringRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surfaceLow, borderRadius: 14, padding: 14, marginBottom: 20 },
  recurringRowActive: { backgroundColor: C.primaryContainerAlpha },
  recurringText: { flex: 1 },
  recurringLabel: { fontSize: 14, fontWeight: '700', color: C.onSurface, marginBottom: 1 },
  recurringDesc:  { fontSize: 11, fontWeight: '500', color: C.onSurfaceVariant },
  toggle:        { width: 40, height: 22, borderRadius: 11, backgroundColor: C.surfaceHigh, justifyContent: 'center', padding: 2 },
  toggleOn:      { backgroundColor: C.primary },
  toggleThumb:   { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', alignSelf: 'flex-start' },
  toggleThumbOn: { alignSelf: 'flex-end' },
  errorText: { fontSize: 13, color: C.error, fontWeight: '600', marginBottom: 12 },
  submitBtn: { backgroundColor: C.primary, borderRadius: 16, paddingVertical: 16, alignItems: 'center', shadowColor: C.primary, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  submitBtnPressed: { opacity: 0.85 },
  submitText: { fontSize: 16, fontWeight: '800', color: '#ffffff', letterSpacing: 0.5 },
});

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated, KeyboardAvoidingView, Modal, PanResponder, Platform,
  Pressable, RefreshControl, ScrollView, StatusBar, StyleSheet,
  Text, TextInput, TouchableWithoutFeedback, Vibration, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import {
  Check, Edit2, Menu, PiggyBank, Plus, TrendingUp, Trash2,
} from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import { BottomNav } from '@/components/bottom-nav';
import { DrawerMenu } from '@/components/drawer-menu';
import { GoalFormSheet, getGoalIcon } from '@/components/goal-form-sheet';
import {
  getTotalBalance, getMonthSummary, getBalanceHistory,
  getGoals, insertGoal, updateGoal, deleteGoal, addToGoal,
  type Goal,
} from '@/services/db';
import { useTheme, type AppColors } from '@/theme';

function formatPHP(n: number): string {
  return '₱' + Math.abs(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ─── Donut Chart ──────────────────────────────────────────────────────────────
function DonutChart({ progress, size = 48, C }: { progress: number; size?: number; C: AppColors }) {
  const sw = 4, radius = (size - sw) / 2, circ = 2 * Math.PI * radius;
  const center = size / 2;
  return (
    <Svg width={size} height={size}>
      <Circle cx={center} cy={center} r={radius} stroke={C.surfaceHigh} strokeWidth={sw} fill="none" />
      <Circle cx={center} cy={center} r={radius} stroke={C.primary} strokeWidth={sw} fill="none"
        strokeDasharray={circ} strokeDashoffset={circ * (1 - Math.min(progress, 1))}
        strokeLinecap="round" rotation="-90" origin={`${center},${center}`}
      />
    </Svg>
  );
}

// ─── Balance History Chart ────────────────────────────────────────────────────
function BalanceHistoryChart({ C }: { C: AppColors }) {
  const history = getBalanceHistory(6);
  const W = 300, H = 90, padX = 8, padY = 8;

  const values = history.map(h => h.balance);
  const minV = Math.min(...values, 0);
  const maxV = Math.max(...values, 1);
  const range = maxV - minV || 1;

  function xFor(i: number) { return padX + (i / Math.max(history.length - 1, 1)) * (W - padX * 2); }
  function yFor(v: number) { return H - padY - ((v - minV) / range) * (H - padY * 2); }

  const points = history.map((h, i) => ({ x: xFor(i), y: yFor(h.balance) }));
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = linePath + ` L${points[points.length - 1].x.toFixed(1)},${H} L${points[0].x.toFixed(1)},${H} Z`;

  const lastPoint = points[points.length - 1];

  return (
    <View>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <LinearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.primary} stopOpacity="0.25" />
            <Stop offset="1" stopColor={C.primary} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Path d={areaPath} fill="url(#balGrad)" />
        <Path d={linePath} stroke={C.primary} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {lastPoint && (
          <Circle cx={lastPoint.x} cy={lastPoint.y} r={4} fill={C.primary} />
        )}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        {history.map((h, i) => (
          <Text key={i} style={{ fontSize: 9, fontWeight: '600', color: C.outline }}>
            {new Date(h.month + '-01').toLocaleDateString('en-PH', { month: 'short' })}
          </Text>
        ))}
      </View>
    </View>
  );
}

// ─── Swipeable Goal Card ──────────────────────────────────────────────────────
function SwipeableGoalCard({
  goal, onEdit, onDelete, onDeposit, C,
}: {
  goal: Goal; onEdit: () => void; onDelete: () => void; onDeposit: () => void; C: AppColors;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);

  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_, g) => {
      const base = isOpen.current ? -80 : 0;
      translateX.setValue(Math.max(Math.min(base + g.dx, 0), -80));
    },
    onPanResponderRelease: (_, g) => {
      const shouldOpen = isOpen.current ? g.dx > -20 : g.dx < -30;
      isOpen.current = shouldOpen;
      Animated.spring(translateX, { toValue: shouldOpen ? -80 : 0, useNativeDriver: true, bounciness: 3 }).start();
    },
  })).current;

  const Icon = getGoalIcon(goal.icon_name);
  const pct  = goal.target > 0 ? Math.min(goal.current / goal.target, 1) : 0;
  const pctDisplay = Math.round(pct * 100);

  const gc = useMemo(() => StyleSheet.create({
    swipeContainer: { position: 'relative', width: 168, marginRight: 12 },
    actions: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 80, flexDirection: 'row', borderRadius: 20, overflow: 'hidden' },
    editBtn:   { flex: 1, backgroundColor: '#0066cc', alignItems: 'center', justifyContent: 'center' },
    deleteBtn: { flex: 1, backgroundColor: C.danger, alignItems: 'center', justifyContent: 'center' },
    card: { backgroundColor: C.surfaceLowest, borderRadius: 20, padding: 16, width: 168, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
    donutWrap: { position: 'absolute', top: 14, right: 14, alignItems: 'center', justifyContent: 'center' },
    donutPct:  { position: 'absolute', fontSize: 9, fontWeight: '800', color: C.primary },
    iconWrap:  { width: 36, height: 36, borderRadius: 10, backgroundColor: C.primaryContainerAlpha, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    title:     { fontSize: 13, fontWeight: '800', color: C.onSurface, marginBottom: 4, paddingRight: 54 },
    amounts:   { marginBottom: 10 },
    currentAmt:{ fontSize: 13, fontWeight: '700', color: C.onSurface },
    targetAmt: { fontSize: 11, fontWeight: '500', color: C.onSurfaceVariant },
    track:     { height: 5, backgroundColor: C.surfaceHigh, borderRadius: 999, overflow: 'hidden' },
    fill:      { height: '100%' as any, backgroundColor: C.primary, borderRadius: 999 },
    completeBadge: { marginTop: 8, backgroundColor: C.primaryContainerAlpha, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
    completeBadgeText: { fontSize: 9, fontWeight: '800', color: C.primary, letterSpacing: 1 },
    depositBtn: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.primaryContainerAlpha, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
    depositBtnText: { fontSize: 9, fontWeight: '800', color: C.primary, letterSpacing: 0.8 },
  }), [C]);

  return (
    <View style={gc.swipeContainer}>
      <View style={gc.actions}>
        <Pressable style={gc.editBtn} onPress={onEdit}><Edit2 size={15} color="#fff" /></Pressable>
        <Pressable style={gc.deleteBtn} onPress={onDelete}><Trash2 size={15} color="#fff" /></Pressable>
      </View>
      <Animated.View {...pan.panHandlers} style={[gc.card, { transform: [{ translateX }] }]}>
        <View style={gc.donutWrap}>
          <DonutChart progress={pct} size={48} C={C} />
          <Text style={gc.donutPct}>{pctDisplay}%</Text>
        </View>
        <View style={gc.iconWrap}><Icon size={18} color={C.primary} /></View>
        <Text style={gc.title} numberOfLines={1}>{goal.title}</Text>
        <Text style={gc.amounts}>
          <Text style={gc.currentAmt}>{formatPHP(goal.current)}</Text>
          <Text style={gc.targetAmt}> / {formatPHP(goal.target)}</Text>
        </Text>
        <View style={gc.track}>
          <View style={[gc.fill, { width: `${pctDisplay}%` as any }]} />
        </View>
        {pct >= 1 ? (
          <View style={gc.completeBadge}><Text style={gc.completeBadgeText}>ACHIEVED</Text></View>
        ) : (
          <Pressable style={gc.depositBtn} onPress={onDeposit}>
            <PiggyBank size={10} color={C.primary} />
            <Text style={gc.depositBtnText}>ADD FUNDS</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export default function VaultScreen() {
  const C = useTheme();
  const [drawerOpen, setDrawerOpen]       = useState(false);
  const [balance, setBalance]             = useState(0);
  const [monthInc, setMonthInc]           = useState(0);
  const [goals, setGoals]                 = useState<Goal[]>([]);
  const [formVisible, setFormVisible]     = useState(false);
  const [editGoal, setEditGoal]           = useState<Goal | null>(null);
  const [depositGoal, setDepositGoal]     = useState<Goal | null>(null);
  const [depositAmt, setDepositAmt]       = useState('');
  const [deleteTarget, setDeleteTarget]   = useState<Goal | null>(null);
  const [refreshing, setRefreshing]       = useState(false);

  const load = useCallback(() => {
    setBalance(getTotalBalance());
    setMonthInc(getMonthSummary().income);
    setGoals(getGoals());
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
    setRefreshing(false);
  }, [load]);

  const balanceAbs = Math.abs(balance);
  const balanceInt = Math.floor(balanceAbs).toLocaleString('en-PH');
  const balanceDec = '.' + (balanceAbs % 1).toFixed(2).slice(2);

  function openAdd()          { setEditGoal(null); setFormVisible(true); }
  function openEdit(g: Goal)  { setEditGoal(g); setFormVisible(true); }
  function openDeposit(g: Goal) { setDepositGoal(g); setDepositAmt(''); }

  function confirmDeposit() {
    if (!depositGoal) return;
    const amt = parseFloat(depositAmt.replace(/,/g, ''));
    if (isNaN(amt) || amt <= 0) return;
    Vibration.vibrate(50);
    addToGoal(depositGoal.id, amt);
    setDepositGoal(null);
    load();
  }

  const s = useMemo(() => StyleSheet.create({
    root:     { flex: 1, backgroundColor: C.surface },
    safeArea: { flex: 1 },
    header:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: C.surface },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    iconBtn:        { padding: 8, borderRadius: 20 },
    iconBtnPressed: { backgroundColor: C.surfaceLow },
    appTitle: { fontSize: 15, fontWeight: '900', letterSpacing: 2.5, color: C.primary },
    avatarRing: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden', borderWidth: 2, borderColor: C.primaryContainer },
    avatarImg:  { width: '100%' as any, height: '100%' as any },
    scroll:        { flex: 1 },
    scrollContent: { paddingBottom: 8 },

    hero:          { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24, backgroundColor: C.surface },
    heroLabel:     { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: C.onSurfaceVariant, textTransform: 'uppercase', marginBottom: 8 },
    heroAmountRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 10 },
    heroAmount:    { fontSize: 46, fontWeight: '900', color: C.onSurface, letterSpacing: -2, lineHeight: 52 },
    heroAmountCents: { fontSize: 28, fontWeight: '600', color: C.onSurfaceVariant, marginBottom: 4, marginLeft: 1, lineHeight: 36 },
    heroSubRow:    { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 18 },
    heroTrend:     { fontSize: 13, fontWeight: '700', color: C.primary },
    addGoalBtn:    { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-end', backgroundColor: C.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, marginTop: -32 },
    addGoalBtnText:{ fontSize: 11, fontWeight: '800', letterSpacing: 1, color: '#ffffff' },

    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 12 },
    sectionTitle:  { fontSize: 17, fontWeight: '800', color: C.onSurface },
    sectionSub:    { fontSize: 11, fontWeight: '500', color: C.onSurfaceVariant },

    goalsRow: { paddingHorizontal: 20, paddingBottom: 4, marginBottom: 16 },

    emptyGoals:     { paddingHorizontal: 20, paddingVertical: 24, alignItems: 'center', gap: 6 },
    emptyGoalsText: { fontSize: 14, fontWeight: '600', color: C.onSurfaceVariant },
    emptyGoalsLink: { fontSize: 13, fontWeight: '700', color: C.primary },

    historyCard: { backgroundColor: C.surfaceLowest, marginHorizontal: 16, marginBottom: 12, borderRadius: 20, padding: 20, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
    historyTitle: { fontSize: 15, fontWeight: '800', color: C.onSurface, marginBottom: 4 },
    historySub:   { fontSize: 11, fontWeight: '500', color: C.onSurfaceVariant, marginBottom: 14 },

    velocityCard:      { backgroundColor: C.primaryCard, marginHorizontal: 16, marginBottom: 12, borderRadius: 20, padding: 22, shadowColor: C.primaryCard, shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
    velocityLabel:     { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', marginBottom: 6 },
    velocityAmount:    { fontSize: 34, fontWeight: '900', color: '#ffffff', letterSpacing: -1, marginBottom: 14 },
    velocityBody:      { fontSize: 14, fontWeight: '400', color: 'rgba(255,255,255,0.8)', lineHeight: 21, marginBottom: 20 },
    velocityHighlight: { fontWeight: '800', color: '#ffffff' },
    depositBtn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#ffffff', borderRadius: 12, paddingVertical: 13 },
    depositBtnText:    { fontSize: 12, fontWeight: '800', letterSpacing: 1.2, color: C.primaryCard },

    // Deposit modal
    dmOverlay:    { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
    dmBackdrop:   { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
    dmSheet:      { width: '100%' as any, backgroundColor: C.surfaceLowest, borderRadius: 24, padding: 24, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20, elevation: 12 },
    dmTitle:      { fontSize: 18, fontWeight: '800', color: C.onSurface, marginBottom: 4 },
    dmSubtitle:   { fontSize: 13, fontWeight: '500', color: C.onSurfaceVariant, marginBottom: 20 },
    dmInputRow:   { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.surfaceLow, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 20 },
    dmPeso:       { fontSize: 16, fontWeight: '700', color: C.onSurfaceVariant },
    dmInput:      { flex: 1, fontSize: 22, fontWeight: '700', color: C.onSurface, padding: 0 },
    dmConfirmBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.primary, borderRadius: 14, paddingVertical: 14 },
    dmConfirmText:{ fontSize: 13, fontWeight: '800', color: '#fff', letterSpacing: 1 },

    // Delete modal
    delOverlay:   { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
    delBackdrop:  { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
    delSheet:     { width: '100%' as any, backgroundColor: C.surfaceLowest, borderRadius: 24, padding: 24, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20, elevation: 12 },
    delTitle:     { fontSize: 18, fontWeight: '800', color: C.onSurface, marginBottom: 8 },
    delBody:      { fontSize: 14, fontWeight: '500', color: C.onSurfaceVariant, marginBottom: 24, lineHeight: 20 },
    delBtnRow:    { flexDirection: 'row', gap: 12 },
    delCancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 14, backgroundColor: C.surfaceLow, alignItems: 'center' },
    delCancelText:{ fontSize: 14, fontWeight: '700', color: C.onSurface },
    delConfirmBtn:{ flex: 1, paddingVertical: 13, borderRadius: 14, backgroundColor: C.danger, alignItems: 'center' },
    delConfirmText:{ fontSize: 14, fontWeight: '700', color: '#fff' },
  }), [C]);

  return (
    <View style={s.root}>
      <StatusBar barStyle={C.isDark ? 'light-content' : 'dark-content'} backgroundColor={C.surface} />
      <SafeAreaView style={s.safeArea} edges={['top']}>

        <View style={s.header}>
          <View style={s.headerLeft}>
            <Pressable style={({ pressed }) => [s.iconBtn, pressed && s.iconBtnPressed]} onPress={() => setDrawerOpen(true)}>
              <Menu size={22} color={C.primary} />
            </Pressable>
            <Text style={s.appTitle}>NOCTURNAL PULSE</Text>
          </View>
        </View>

        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {/* Hero */}
          <View style={s.hero}>
            <Text style={s.heroLabel}>TOTAL VAULT ASSETS</Text>
            <View style={s.heroAmountRow}>
              <Text style={s.heroAmount}>₱{balanceInt}</Text>
              <Text style={s.heroAmountCents}>{balanceDec}</Text>
            </View>
            <View style={s.heroSubRow}>
              <TrendingUp size={15} color={C.primary} />
              <Text style={s.heroTrend}>Net balance across all transactions</Text>
            </View>
            <Pressable style={({ pressed }) => [s.addGoalBtn, pressed && { opacity: 0.85 }]} onPress={openAdd}>
              <Plus size={14} color="#ffffff" />
              <Text style={s.addGoalBtnText}>ADD NEW GOAL</Text>
            </Pressable>
          </View>

          {/* Balance History */}
          <View style={s.historyCard}>
            <Text style={s.historyTitle}>Balance History</Text>
            <Text style={s.historySub}>Running net balance — last 6 months</Text>
            <BalanceHistoryChart C={C} />
          </View>

          {/* Active Goals */}
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Active Goals</Text>
            <Text style={s.sectionSub}>{goals.length} goal{goals.length !== 1 ? 's' : ''} · swipe to manage</Text>
          </View>

          {goals.length === 0 ? (
            <View style={s.emptyGoals}>
              <Text style={s.emptyGoalsText}>No goals yet.</Text>
              <Pressable onPress={openAdd}>
                <Text style={s.emptyGoalsLink}>Tap "+ Add New Goal" to create one.</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.goalsRow}>
              {goals.map(goal => (
                <SwipeableGoalCard
                  key={goal.id}
                  goal={goal}
                  C={C}
                  onEdit={() => openEdit(goal)}
                  onDelete={() => setDeleteTarget(goal)}
                  onDeposit={() => openDeposit(goal)}
                />
              ))}
            </ScrollView>
          )}

          {/* Saving Velocity */}
          <View style={s.velocityCard}>
            <Text style={s.velocityLabel}>SAVING VELOCITY</Text>
            <Text style={s.velocityAmount}>{formatPHP(monthInc)} / mo</Text>
            <Text style={s.velocityBody}>
              Your total income this month.{' '}
              <Text style={s.velocityHighlight}>Keep tracking</Text>
              {' '}your transactions to see your real savings rate on the Charts screen.
            </Text>
            <Pressable style={({ pressed }) => [s.depositBtn, pressed && { opacity: 0.9 }]} onPress={openAdd}>
              <Plus size={14} color={C.primaryCard} />
              <Text style={s.depositBtnText}>NEW GOAL</Text>
            </Pressable>
          </View>

          <View style={{ height: 20 }} />
        </ScrollView>

        <BottomNav />

        <GoalFormSheet
          visible={formVisible}
          onClose={() => setFormVisible(false)}
          editGoal={editGoal}
          onSave={(input) => {
            if (editGoal) updateGoal(editGoal.id, input);
            else insertGoal(input);
            load();
          }}
        />

        {/* Deposit Modal */}
        <Modal transparent visible={!!depositGoal} animationType="fade" onRequestClose={() => setDepositGoal(null)}>
          <KeyboardAvoidingView style={s.dmOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <TouchableWithoutFeedback onPress={() => setDepositGoal(null)}>
              <View style={s.dmBackdrop} />
            </TouchableWithoutFeedback>
            <View style={s.dmSheet}>
              <Text style={s.dmTitle}>Add Funds</Text>
              <Text style={s.dmSubtitle} numberOfLines={1}>{depositGoal?.title}</Text>
              <View style={s.dmInputRow}>
                <Text style={s.dmPeso}>₱</Text>
                <TextInput
                  style={s.dmInput}
                  value={depositAmt}
                  onChangeText={t => setDepositAmt(t.replace(/[^0-9.]/g, ''))}
                  placeholder="0.00"
                  placeholderTextColor={C.outline}
                  keyboardType="decimal-pad"
                  autoFocus
                />
              </View>
              <Pressable style={({ pressed }) => [s.dmConfirmBtn, pressed && { opacity: 0.85 }]} onPress={confirmDeposit}>
                <Check size={15} color="#fff" />
                <Text style={s.dmConfirmText}>CONFIRM DEPOSIT</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Delete Confirmation Modal */}
        <Modal transparent visible={!!deleteTarget} animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
          <View style={s.delOverlay}>
            <TouchableWithoutFeedback onPress={() => setDeleteTarget(null)}>
              <View style={s.delBackdrop} />
            </TouchableWithoutFeedback>
            <View style={s.delSheet}>
              <Text style={s.delTitle}>Delete Goal</Text>
              <Text style={s.delBody}>Remove "{deleteTarget?.title}"? This cannot be undone.</Text>
              <View style={s.delBtnRow}>
                <Pressable style={({ pressed }) => [s.delCancelBtn, pressed && { opacity: 0.8 }]} onPress={() => setDeleteTarget(null)}>
                  <Text style={s.delCancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [s.delConfirmBtn, pressed && { opacity: 0.8 }]}
                  onPress={() => {
                    if (!deleteTarget) return;
                    Vibration.vibrate(60);
                    deleteGoal(deleteTarget.id);
                    setDeleteTarget(null);
                    load();
                  }}
                >
                  <Text style={s.delConfirmText}>Delete</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        <DrawerMenu visible={drawerOpen} onClose={() => setDrawerOpen(false)} onDataCleared={load} />
      </SafeAreaView>
    </View>
  );
}

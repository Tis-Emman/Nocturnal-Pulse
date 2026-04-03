import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated, Modal, PanResponder, RefreshControl, Share,
  useWindowDimensions, View, Text, TextInput, ScrollView,
  Pressable, StyleSheet, StatusBar, Image, Vibration,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Menu, Search, SlidersHorizontal, ShoppingBag, Wallet,
  UtensilsCrossed, Car, Dumbbell, Landmark, SearchX, Plus,
  Home, Music2, Zap, CreditCard, Briefcase, Trash2, X,
  RefreshCw, Share2, AlertTriangle,
} from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import { BottomNav } from '@/components/bottom-nav';
import { AddTransactionSheet } from '@/components/add-transaction-sheet';
import { DrawerMenu } from '@/components/drawer-menu';
import { useTheme } from '@/theme';
import {
  getTransactions, searchTransactions, insertTransaction,
  updateTransaction, deleteTransaction, type Transaction as DbTransaction,
} from '@/services/db';

// ─── CSV Export ───────────────────────────────────────────────────────────────
function exportCSV(txs: DbTransaction[]) {
  const header = 'Date,Type,Category,Description,Payment Method,Amount,Recurring';
  const lines  = txs.map(t =>
    [t.date, t.type, t.category,
     `"${t.description.replace(/"/g, '""')}"`,
     `"${t.payment_method.replace(/"/g, '""')}"`,
     t.amount.toFixed(2), t.is_recurring ? 'Yes' : 'No',
    ].join(',')
  );
  return [header, ...lines].join('\n');
}

type Filter = 'all' | 'expenses' | 'income';
interface Group { label: string; transactions: DbTransaction[]; }

// ─── Category maps ────────────────────────────────────────────────────────────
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
const ALL_CATEGORIES = Object.keys(CATEGORY_ICON);

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatAmount(amount: number, isIncome: boolean): string {
  const abs = Math.abs(amount).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${isIncome ? '+ ' : '- '}₱${abs}`;
}
function dateLabel(iso: string): string {
  const today     = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (iso === today)     return 'Today';
  if (iso === yesterday) return 'Yesterday';
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}
function groupByDate(txs: DbTransaction[]): Group[] {
  const map = new Map<string, DbTransaction[]>();
  for (const tx of txs) { const e = map.get(tx.date) ?? []; e.push(tx); map.set(tx.date, e); }
  return Array.from(map.entries()).map(([date, transactions]) => ({ label: dateLabel(date), transactions }));
}

// ─── Delete Confirm Modal ─────────────────────────────────────────────────────
function DeleteModal({ name, onConfirm, onCancel }: { name: string; onConfirm: () => void; onCancel: () => void }) {
  const C = useTheme();
  const dm = StyleSheet.create({
    backdrop:      { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
    center:        { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
    card:          { width: '100%', backgroundColor: C.surfaceLowest, borderRadius: 24, padding: 24, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 24, elevation: 12 },
    iconWrap:      { width: 56, height: 56, borderRadius: 28, backgroundColor: C.dangerBg, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
    title:         { fontSize: 18, fontWeight: '800', color: C.onSurface, marginBottom: 8, textAlign: 'center' },
    body:          { fontSize: 13, color: C.onSurfaceVariant, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
    bodyName:      { fontWeight: '700', color: C.onSurface },
    btnRow:        { flexDirection: 'row', gap: 12, width: '100%' },
    cancelBtn:     { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: C.surfaceLow, alignItems: 'center' },
    cancelText:    { fontSize: 14, fontWeight: '700', color: C.onSurfaceVariant },
    deleteBtn:     { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: C.danger, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
    deleteText:    { fontSize: 14, fontWeight: '700', color: '#fff' },
  });
  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={dm.backdrop} onPress={onCancel} />
      <View style={dm.center}>
        <View style={dm.card}>
          <View style={dm.iconWrap}><AlertTriangle size={26} color={C.danger} /></View>
          <Text style={dm.title}>Delete Transaction</Text>
          <Text style={dm.body} numberOfLines={2}>
            <Text style={dm.bodyName}>"{name}"</Text>{' '}will be permanently removed.
          </Text>
          <View style={dm.btnRow}>
            <Pressable style={({ pressed }) => [dm.cancelBtn, pressed && { opacity: 0.7 }]} onPress={onCancel}>
              <Text style={dm.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [dm.deleteBtn, pressed && { opacity: 0.85 }]} onPress={onConfirm}>
              <Trash2 size={14} color="#fff" />
              <Text style={dm.deleteText}>Delete</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Swipeable Row ─────────────────────────────────────────────────────────────
const DELETE_W = 80;

function SwipeableRow({ children, onDelete }: { children: React.ReactNode; onDelete: () => void }) {
  const C = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const rowWidth   = screenWidth - 32;
  const translateX = useRef(new Animated.Value(0)).current;
  const isOpen     = useRef(false);

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder:       () => false,
    onMoveShouldSetPanResponder:        (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_, g) => {
      const base = isOpen.current ? -DELETE_W : 0;
      translateX.setValue(Math.max(Math.min(base + g.dx, 0), -DELETE_W));
    },
    onPanResponderRelease: (_, g) => {
      const base  = isOpen.current ? -DELETE_W : 0;
      const open  = base + g.dx < -(DELETE_W / 2);
      isOpen.current = open;
      Animated.spring(translateX, { toValue: open ? -DELETE_W : 0, useNativeDriver: true, bounciness: 4 }).start();
    },
  })).current;

  function close() {
    isOpen.current = false;
    Animated.spring(translateX, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
  }

  return (
    <View style={{ overflow: 'hidden', borderRadius: 16, marginBottom: 2 }}>
      <Animated.View style={[{ flexDirection: 'row' }, { transform: [{ translateX }] }]} {...pan.panHandlers}>
        <View style={{ width: rowWidth }}>{children}</View>
        <Pressable
          style={{ width: DELETE_W, backgroundColor: C.danger, alignItems: 'center', justifyContent: 'center', gap: 4 }}
          onPress={() => { close(); onDelete(); }}
        >
          <Trash2 size={18} color="#fff" />
          <Text style={{ fontSize: 8, fontWeight: '800', color: '#fff', letterSpacing: 0.5 }}>DELETE</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const C = useTheme();
  const [drawerOpen, setDrawerOpen]     = useState(false);
  const [filter, setFilter]             = useState<Filter>('all');
  const [catFilter, setCatFilter]       = useState<string | null>(null);
  const [filterOpen, setFilterOpen]     = useState(false);
  const [search, setSearch]             = useState('');
  const [sheetVisible, setSheetVisible] = useState(false);
  const [editTx, setEditTx]             = useState<DbTransaction | null>(null);
  const [rows, setRows]                 = useState<DbTransaction[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [refreshing, setRefreshing]     = useState(false);

  const load = useCallback(() => {
    let results: DbTransaction[];
    if (search.trim()) {
      results = searchTransactions(search.trim());
    } else {
      results = getTransactions(filter === 'all' ? undefined : filter === 'expenses' ? 'expense' : 'income');
    }
    if (catFilter) results = results.filter(t => t.category === catFilter);
    setRows(results);
  }, [filter, search, catFilter]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function onRefresh() {
    setRefreshing(true);
    load();
    setRefreshing(false);
  }

  const filteredGroups = groupByDate(rows);

  const allRows       = useMemo(() => getTransactions(), [rows]);
  const expenseCount  = useMemo(() => allRows.filter(t => t.type === 'expense').length, [allRows]);
  const incomeCount   = useMemo(() => allRows.filter(t => t.type === 'income').length, [allRows]);

  function handleExport() {
    Share.share({ message: exportCSV(rows), title: 'Transactions Export' });
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    Vibration.vibrate(60);
    deleteTransaction(deleteTarget.id);
    setDeleteTarget(null);
    load();
  }

  const s = useMemo(() => StyleSheet.create({
    root:       { flex: 1, backgroundColor: C.surface },
    safeArea:   { flex: 1 },
    header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: C.surface },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headerRight:{ flexDirection: 'row', alignItems: 'center', gap: 8 },
    iconBtn:    { padding: 8, borderRadius: 20 },
    iconBtnPressed: { backgroundColor: C.surfaceLow },
    appTitle:   { fontSize: 15, fontWeight: '900', letterSpacing: 2.5, color: C.primary },
    avatarRing: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden', borderWidth: 2, borderColor: C.primaryContainer },
    avatarImg:  { width: '100%', height: '100%' },
    scroll:     { flex: 1 },
    scrollContent: { paddingHorizontal: 16, paddingTop: 8 },
    searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceLowest, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
    searchIconWrap: { marginRight: 10 },
    searchInput:{ flex: 1, fontSize: 14, fontWeight: '500', color: C.onSurface, padding: 0 },
    filterRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
    pill:       { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: C.surfaceHigh, flexDirection: 'row', alignItems: 'center', gap: 6 },
    pillActive: { backgroundColor: C.primary, shadowColor: C.primary, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
    pillText:   { fontSize: 13, fontWeight: '600', color: C.onSurfaceVariant },
    pillTextActive: { color: '#ffffff' },
    badge:      { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.surfaceHigh, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
    badgeActive:{ backgroundColor: 'rgba(255,255,255,0.25)' },
    badgeText:  { fontSize: 9, fontWeight: '800', color: C.onSurfaceVariant },
    badgeTextActive: { color: '#fff' },
    tuneBtn:    { marginLeft: 'auto', width: 38, height: 38, borderRadius: 19, backgroundColor: C.surfaceLow, alignItems: 'center', justifyContent: 'center' },
    tuneBtnActive: { backgroundColor: C.primaryContainerAlpha },
    catFilterScroll: { marginBottom: 16 },
    catFilterRow:    { gap: 8, paddingRight: 8 },
    catPill:    { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: C.surfaceHigh },
    catPillActive:   { backgroundColor: C.primary },
    catPillText:     { fontSize: 11, fontWeight: '600', color: C.onSurfaceVariant },
    catPillTextActive: { color: '#fff' },
    group:       { marginBottom: 30 },
    groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
    groupLabel:  { fontSize: 10, fontWeight: '800', letterSpacing: 3, color: C.outline },
    groupLine:   { flex: 1, height: 1, backgroundColor: C.surfaceHigh },
    txRow:       { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 10, borderRadius: 16, gap: 12, backgroundColor: C.surfaceLowest },
    txRowPressed:{ backgroundColor: C.surfaceLow },
    txIconWrap:  { width: 46, height: 46, borderRadius: 14, backgroundColor: C.surfaceHighest, alignItems: 'center', justifyContent: 'center' },
    txIconWrapIncome: { backgroundColor: C.primaryContainerAlpha },
    txInfo:      { flex: 1 },
    txName:      { fontSize: 15, fontWeight: '700', color: C.onSurface, marginBottom: 2 },
    txCategoryRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    txCategory:  { fontSize: 12, fontWeight: '500', color: C.onSurfaceVariant },
    txRight:     { alignItems: 'flex-end' },
    txAmount:    { fontSize: 15, fontWeight: '900', color: C.onSurface, marginBottom: 2 },
    txAmountIncome: { color: C.primary },
    txMeta:      { fontSize: 11, fontWeight: '600', color: C.outline },
    emptyState:  { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, paddingHorizontal: 32, gap: 12 },
    emptyIconWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.surfaceHigh, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    emptyTitle:  { fontSize: 16, fontWeight: '700', color: C.onSurface },
    emptySub:    { fontSize: 13, fontWeight: '500', color: C.onSurfaceVariant, textAlign: 'center', lineHeight: 20 },
    fab:         { position: 'absolute', bottom: 90, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', shadowColor: C.primary, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8, zIndex: 10 },
    fabPressed:  { opacity: 0.85, transform: [{ scale: 0.95 }] },
  }), [C]);

  return (
    <View style={s.root}>
      <StatusBar barStyle={C.isDark ? 'light-content' : 'dark-content'} backgroundColor={C.surface} />
      <SafeAreaView style={s.safeArea} edges={['top']}>

        <View style={s.header}>
          <View style={s.headerLeft}>
            <Pressable style={({ pressed }) => [s.iconBtn, pressed && s.iconBtnPressed]} hitSlop={8} onPress={() => setDrawerOpen(true)}>
              <Menu size={22} color={C.primary} />
            </Pressable>
            <Text style={s.appTitle}>NOCTURNAL PULSE</Text>
          </View>
          <View style={s.headerRight}>
            <Pressable style={({ pressed }) => [s.iconBtn, pressed && s.iconBtnPressed]} onPress={handleExport} hitSlop={8}>
              <Share2 size={19} color={C.primary} />
            </Pressable>
            <View style={s.avatarRing}>
              <Image source={{ uri: 'https://i.pravatar.cc/80?img=47' }} style={s.avatarImg} />
            </View>
          </View>
        </View>

        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {/* Search */}
          <View style={s.searchWrap}>
            <View style={s.searchIconWrap}><Search size={17} color={C.outline} /></View>
            <TextInput
              style={s.searchInput}
              placeholder="Search transactions, tags, or vendors..."
              placeholderTextColor={C.outlineVariant}
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
            />
          </View>

          {/* Filter Row */}
          <View style={s.filterRow}>
            {([
              { id: 'all',      label: 'All Activity', count: allRows.length },
              { id: 'expenses', label: 'Expenses',     count: expenseCount },
              { id: 'income',   label: 'Income',       count: incomeCount  },
            ] as { id: Filter; label: string; count: number }[]).map(({ id, label, count }) => (
              <Pressable key={id} style={[s.pill, filter === id && s.pillActive]} onPress={() => setFilter(id)}>
                <Text style={[s.pillText, filter === id && s.pillTextActive]}>{label}</Text>
                {count > 0 && (
                  <View style={[s.badge, filter === id && s.badgeActive]}>
                    <Text style={[s.badgeText, filter === id && s.badgeTextActive]}>{count}</Text>
                  </View>
                )}
              </Pressable>
            ))}
            <Pressable
              style={[s.tuneBtn, filterOpen && s.tuneBtnActive]} hitSlop={6}
              onPress={() => { setFilterOpen(o => !o); if (filterOpen) setCatFilter(null); }}
            >
              {filterOpen ? <X size={16} color={C.primary} /> : <SlidersHorizontal size={16} color={C.onSurfaceVariant} />}
            </Pressable>
          </View>

          {/* Category Filter */}
          {filterOpen && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.catFilterRow} style={s.catFilterScroll}>
              {ALL_CATEGORIES.map((cat) => {
                const Icon   = CATEGORY_ICON[cat];
                const active = catFilter === cat;
                return (
                  <Pressable key={cat} style={[s.catPill, active && s.catPillActive]} onPress={() => setCatFilter(active ? null : cat)}>
                    <Icon size={12} color={active ? '#fff' : C.onSurfaceVariant} />
                    <Text style={[s.catPillText, active && s.catPillTextActive]}>{CATEGORY_LABEL[cat]}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Empty State */}
          {filteredGroups.length === 0 && (
            <View style={s.emptyState}>
              <View style={s.emptyIconWrap}><SearchX size={28} color={C.outline} /></View>
              <Text style={s.emptyTitle}>No transactions found</Text>
              <Text style={s.emptySub}>Try adjusting your search or filter to find what you're looking for.</Text>
            </View>
          )}

          {/* Transaction Groups */}
          {filteredGroups.map((group) => (
            <View key={group.label} style={s.group}>
              <View style={s.groupHeader}>
                <Text style={s.groupLabel}>{group.label.toUpperCase()}</Text>
                <View style={s.groupLine} />
              </View>
              {group.transactions.map((tx) => {
                const isIncome = tx.type === 'income';
                const Icon     = CATEGORY_ICON[tx.category] ?? Wallet;
                const catLabel = CATEGORY_LABEL[tx.category] ?? tx.category;
                const time     = new Date(tx.created_at).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', hour12: false });
                return (
                  <SwipeableRow
                    key={tx.id}
                    onDelete={() => setDeleteTarget({ id: tx.id, name: tx.description || catLabel })}
                  >
                    <Pressable
                      style={({ pressed }) => [s.txRow, pressed && s.txRowPressed]}
                      onPress={() => setEditTx(tx)}
                    >
                      <View style={[s.txIconWrap, isIncome && s.txIconWrapIncome]}>
                        <Icon size={19} color={isIncome ? C.primary : C.onSurface} />
                      </View>
                      <View style={s.txInfo}>
                        <Text style={s.txName} numberOfLines={1}>{tx.description || catLabel}</Text>
                        <View style={s.txCategoryRow}>
                          <Text style={s.txCategory}>{catLabel}</Text>
                          {tx.is_recurring === 1 && <RefreshCw size={9} color={C.primary} />}
                        </View>
                      </View>
                      <View style={s.txRight}>
                        <Text style={[s.txAmount, isIncome && s.txAmountIncome]}>{formatAmount(tx.amount, isIncome)}</Text>
                        <Text style={s.txMeta}>{time} · {tx.payment_method}</Text>
                      </View>
                    </Pressable>
                  </SwipeableRow>
                );
              })}
            </View>
          ))}

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* FAB */}
        <Pressable style={({ pressed }) => [s.fab, pressed && s.fabPressed]} onPress={() => setSheetVisible(true)}>
          <Plus size={24} color="#fff" />
        </Pressable>

        <BottomNav />

        <AddTransactionSheet
          visible={sheetVisible}
          onClose={() => setSheetVisible(false)}
          onAdd={(tx) => { Vibration.vibrate([0, 40, 60, 80]); insertTransaction(tx); load(); }}
        />
        <AddTransactionSheet
          visible={!!editTx}
          onClose={() => setEditTx(null)}
          editTx={editTx}
          onEdit={(id, tx) => { updateTransaction(id, tx); load(); setEditTx(null); }}
        />
        <DrawerMenu visible={drawerOpen} onClose={() => setDrawerOpen(false)} onDataCleared={load} />

        {deleteTarget && (
          <DeleteModal
            name={deleteTarget.name}
            onConfirm={confirmDelete}
            onCancel={() => setDeleteTarget(null)}
          />
        )}

      </SafeAreaView>
    </View>
  );
}

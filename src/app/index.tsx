import React, { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  PanResponder,
  Share,
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  StatusBar,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Menu,
  Search,
  SlidersHorizontal,
  ShoppingBag,
  Wallet,
  UtensilsCrossed,
  Car,
  Dumbbell,
  Landmark,
  SearchX,
  Plus,
  Home,
  Music2,
  Zap,
  CreditCard,
  Briefcase,
  Trash2,
  X,
  RefreshCw,
  Share2,
} from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import { BottomNav } from '@/components/bottom-nav';
import { AddTransactionSheet } from '@/components/add-transaction-sheet';
import { DrawerMenu } from '@/components/drawer-menu';
import {
  getTransactions,
  searchTransactions,
  insertTransaction,
  updateTransaction,
  deleteTransaction,
  type Transaction as DbTransaction,
} from '@/services/db';

// ─── CSV Export ───────────────────────────────────────────────────────────────
function exportCSV(txs: DbTransaction[]) {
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

// ─── Design Tokens ────────────────────────────────────────────────────────────
const C = {
  primary: '#006a33',
  primaryContainer: '#3fff8b',
  primaryContainerAlpha: '#3fff8b28',
  surface: '#f5f6f7',
  surfaceLowest: '#ffffff',
  surfaceLow: '#eff1f2',
  surfaceHigh: '#e0e3e4',
  surfaceHighest: '#dadddf',
  onSurface: '#2c2f30',
  onSurfaceVariant: '#595c5d',
  outline: '#757778',
  outlineVariant: '#abadae',
  danger: '#b31b25',
};

// ─── Types ────────────────────────────────────────────────────────────────────
type Filter = 'all' | 'expenses' | 'income';

interface Group {
  label: string;
  transactions: DbTransaction[];
}

// ─── Category → Icon / Label maps ─────────────────────────────────────────────
const CATEGORY_ICON: Record<string, React.ComponentType<{ size: number; color: string }>> = {
  food:          UtensilsCrossed,
  housing:       Home,
  transport:     Car,
  shopping:      ShoppingBag,
  health:        Dumbbell,
  entertainment: Music2,
  utilities:     Zap,
  salary:        CreditCard,
  business:      Briefcase,
  investment:    Landmark,
  other:         Wallet,
};

const CATEGORY_LABEL: Record<string, string> = {
  food:          'Food & Dining',
  housing:       'Housing',
  transport:     'Transportation',
  shopping:      'Shopping',
  health:        'Health & Wellness',
  entertainment: 'Entertainment',
  utilities:     'Utilities',
  salary:        'Salary',
  business:      'Business Income',
  investment:    'Investments',
  other:         'Other',
};

const ALL_CATEGORIES = Object.keys(CATEGORY_ICON);

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatAmount(amount: number, isIncome: boolean): string {
  const abs = Math.abs(amount).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${isIncome ? '+ ' : '- '}₱${abs}`;
}

function dateLabel(iso: string): string {
  const today     = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (iso === today)     return 'Today';
  if (iso === yesterday) return 'Yesterday';
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

function groupByDate(txs: DbTransaction[]): Group[] {
  const map = new Map<string, DbTransaction[]>();
  for (const tx of txs) {
    const existing = map.get(tx.date) ?? [];
    existing.push(tx);
    map.set(tx.date, existing);
  }
  return Array.from(map.entries()).map(([date, transactions]) => ({
    label: dateLabel(date),
    transactions,
  }));
}

// ─── Swipeable Row ─────────────────────────────────────────────────────────────
function SwipeableRow({
  children,
  onDelete,
}: {
  children: React.ReactNode;
  onDelete: () => void;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => {
        const base = isOpen.current ? -72 : 0;
        const next = base + g.dx;
        translateX.setValue(Math.max(Math.min(next, 0), -72));
      },
      onPanResponderRelease: (_, g) => {
        const shouldOpen = isOpen.current ? g.dx > -20 : g.dx < -30;
        isOpen.current = shouldOpen;
        Animated.spring(translateX, {
          toValue: shouldOpen ? -72 : 0,
          useNativeDriver: true,
          bounciness: 3,
        }).start();
      },
    })
  ).current;

  function handleDelete() {
    Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start(() => {
      isOpen.current = false;
      onDelete();
    });
  }

  return (
    <View style={sw.container}>
      <View style={sw.deleteBg}>
        <Pressable style={sw.deleteBtn} onPress={handleDelete}>
          <Trash2 size={17} color="#fff" />
          <Text style={sw.deleteTxt}>Delete</Text>
        </Pressable>
      </View>
      <Animated.View {...panResponder.panHandlers} style={{ transform: [{ translateX }] }}>
        {children}
      </Animated.View>
    </View>
  );
}

const sw = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderRadius: 16,
    marginBottom: 2,
  },
  deleteBg: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 72,
    backgroundColor: C.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  deleteBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 8,
    flex: 1,
    width: '100%',
  },
  deleteTxt: {
    fontSize: 9,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.5,
  },
});

// ─── Component ────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filter, setFilter]         = useState<Filter>('all');
  const [catFilter, setCatFilter]   = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch]         = useState('');
  const [sheetVisible, setSheetVisible] = useState(false);
  const [editTx, setEditTx]         = useState<DbTransaction | null>(null);
  const [rows, setRows]             = useState<DbTransaction[]>([]);

  const load = useCallback(() => {
    let results: DbTransaction[];
    if (search.trim()) {
      results = searchTransactions(search.trim());
    } else {
      results = getTransactions(
        filter === 'all' ? undefined : filter === 'expenses' ? 'expense' : 'income'
      );
    }
    if (catFilter) results = results.filter(t => t.category === catFilter);
    setRows(results);
  }, [filter, search, catFilter]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filteredGroups = groupByDate(rows);

  function handleExport() {
    const csv = exportCSV(rows);
    Share.share({ message: csv, title: 'Transactions Export' });
  }

  function handleDelete(id: number, name: string) {
    Alert.alert('Delete Transaction', `Remove "${name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => { deleteTransaction(id); load(); },
      },
    ]);
  }

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" backgroundColor={C.surface} />
      <SafeAreaView style={s.safeArea} edges={['top']}>

        {/* ── Header ── */}
        <View style={s.header}>
          <View style={s.headerLeft}>
            <Pressable
              style={({ pressed }) => [s.iconBtn, pressed && s.iconBtnPressed]}
              hitSlop={8}
              onPress={() => setDrawerOpen(true)}
            >
              <Menu size={22} color={C.primary} />
            </Pressable>
            <Text style={s.appTitle}>NOCTURNAL PULSE</Text>
          </View>
          <View style={s.headerRight}>
            <Pressable
              style={({ pressed }) => [s.iconBtn, pressed && s.iconBtnPressed]}
              onPress={handleExport}
              hitSlop={8}
            >
              <Share2 size={19} color={C.primary} />
            </Pressable>
            <View style={s.avatarRing}>
              <Image
                source={{ uri: 'https://i.pravatar.cc/80?img=47' }}
                style={s.avatarImg}
              />
            </View>
          </View>
        </View>

        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* ── Search ── */}
          <View style={s.searchWrap}>
            <View style={s.searchIconWrap}>
              <Search size={17} color={C.outline} />
            </View>
            <TextInput
              style={s.searchInput}
              placeholder="Search transactions, tags, or vendors..."
              placeholderTextColor={C.outlineVariant}
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
            />
          </View>

          {/* ── Filter Row ── */}
          <View style={s.filterRow}>
            {(['all', 'expenses', 'income'] as Filter[]).map((f) => (
              <Pressable
                key={f}
                style={[s.pill, filter === f && s.pillActive]}
                onPress={() => setFilter(f)}
              >
                <Text style={[s.pillText, filter === f && s.pillTextActive]}>
                  {f === 'all' ? 'All Activity' : f.charAt(0).toUpperCase() + f.slice(1)}
                </Text>
              </Pressable>
            ))}
            <Pressable
              style={[s.tuneBtn, filterOpen && s.tuneBtnActive]}
              hitSlop={6}
              onPress={() => { setFilterOpen(o => !o); if (filterOpen) setCatFilter(null); }}
            >
              {filterOpen
                ? <X size={16} color={C.primary} />
                : <SlidersHorizontal size={16} color={C.onSurfaceVariant} />
              }
            </Pressable>
          </View>

          {/* ── Category Filter Panel ── */}
          {filterOpen && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.catFilterRow}
              style={s.catFilterScroll}
            >
              {ALL_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICON[cat];
                const active = catFilter === cat;
                return (
                  <Pressable
                    key={cat}
                    style={[s.catPill, active && s.catPillActive]}
                    onPress={() => setCatFilter(active ? null : cat)}
                  >
                    <Icon size={12} color={active ? '#fff' : C.onSurfaceVariant} />
                    <Text style={[s.catPillText, active && s.catPillTextActive]}>
                      {CATEGORY_LABEL[cat]}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* ── Empty State ── */}
          {filteredGroups.length === 0 && (
            <View style={s.emptyState}>
              <View style={s.emptyIconWrap}>
                <SearchX size={28} color={C.outline} />
              </View>
              <Text style={s.emptyTitle}>No transactions found</Text>
              <Text style={s.emptySub}>
                Try adjusting your search or filter to find what you're looking for.
              </Text>
            </View>
          )}

          {/* ── Transaction Groups ── */}
          {filteredGroups.map((group) => (
            <View key={group.label} style={s.group}>
              <View style={s.groupHeader}>
                <Text style={s.groupLabel}>{group.label.toUpperCase()}</Text>
                <View style={s.groupLine} />
              </View>

              {group.transactions.map((tx) => {
                const isIncome = tx.type === 'income';
                const Icon = CATEGORY_ICON[tx.category] ?? Wallet;
                const catLabel = CATEGORY_LABEL[tx.category] ?? tx.category;
                const time = new Date(tx.created_at).toLocaleTimeString('en-PH', {
                  hour: '2-digit', minute: '2-digit', hour12: false,
                });
                return (
                  <SwipeableRow
                    key={tx.id}
                    onDelete={() => handleDelete(tx.id, tx.description || catLabel)}
                  >
                    <Pressable
                      style={({ pressed }) => [s.txRow, pressed && s.txRowPressed]}
                      onPress={() => setEditTx(tx)}
                    >
                      <View style={[s.txIconWrap, isIncome && s.txIconWrapIncome]}>
                        <Icon size={19} color={isIncome ? C.primary : C.onSurface} />
                      </View>

                      <View style={s.txInfo}>
                        <Text style={s.txName} numberOfLines={1}>
                          {tx.description || catLabel}
                        </Text>
                        <View style={s.txCategoryRow}>
                          <Text style={s.txCategory}>{catLabel}</Text>
                          {tx.is_recurring === 1 && (
                            <RefreshCw size={9} color={C.primary} />
                          )}
                        </View>
                      </View>

                      <View style={s.txRight}>
                        <Text style={[s.txAmount, isIncome && s.txAmountIncome]}>
                          {formatAmount(tx.amount, isIncome)}
                        </Text>
                        <Text style={s.txMeta}>{time} • {tx.payment_method}</Text>
                      </View>
                    </Pressable>
                  </SwipeableRow>
                );
              })}
            </View>
          ))}

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* ── FAB ── */}
        <Pressable
          style={({ pressed }) => [s.fab, pressed && s.fabPressed]}
          onPress={() => setSheetVisible(true)}
        >
          <Plus size={24} color="#fff" />
        </Pressable>

        <BottomNav />

        <AddTransactionSheet
          visible={sheetVisible}
          onClose={() => setSheetVisible(false)}
          onAdd={(tx) => { insertTransaction(tx); load(); }}
        />

        <AddTransactionSheet
          visible={!!editTx}
          onClose={() => setEditTx(null)}
          editTx={editTx}
          onEdit={(id, tx) => { updateTransaction(id, tx); load(); setEditTx(null); }}
        />

        <DrawerMenu
          visible={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          onDataCleared={load}
        />
      </SafeAreaView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root:    { flex: 1, backgroundColor: C.surface },
  safeArea: { flex: 1 },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: C.surface,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { padding: 8, borderRadius: 20 },
  iconBtnPressed: { backgroundColor: C.surfaceLow },
  appTitle: { fontSize: 15, fontWeight: '900', letterSpacing: 2.5, color: C.primary },
  avatarRing: {
    width: 38, height: 38, borderRadius: 19, overflow: 'hidden',
    borderWidth: 2, borderColor: C.primaryContainer,
  },
  avatarImg: { width: '100%', height: '100%' },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 8 },

  // Search
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surfaceLowest,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  searchIconWrap: { marginRight: 10 },
  searchInput: {
    flex: 1, fontSize: 14, fontWeight: '500', color: C.onSurface, padding: 0,
  },

  // Filter pills
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  pill: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 999, backgroundColor: C.surfaceHigh,
  },
  pillActive: {
    backgroundColor: C.primary,
    shadowColor: C.primary, shadowOpacity: 0.3,
    shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5,
  },
  pillText:       { fontSize: 13, fontWeight: '600', color: C.onSurfaceVariant },
  pillTextActive: { color: '#ffffff' },
  tuneBtn: {
    marginLeft: 'auto', width: 38, height: 38, borderRadius: 19,
    backgroundColor: C.surfaceLow,
    alignItems: 'center', justifyContent: 'center',
  },
  tuneBtnActive: {
    backgroundColor: C.primaryContainerAlpha,
  },

  // Category filter panel
  catFilterScroll: { marginBottom: 16 },
  catFilterRow: { gap: 8, paddingRight: 8 },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: C.surfaceHigh,
  },
  catPillActive:     { backgroundColor: C.primary },
  catPillText:       { fontSize: 11, fontWeight: '600', color: C.onSurfaceVariant },
  catPillTextActive: { color: '#fff' },

  // Groups
  group:       { marginBottom: 30 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  groupLabel:  { fontSize: 10, fontWeight: '800', letterSpacing: 3, color: C.outline },
  groupLine:   { flex: 1, height: 1, backgroundColor: C.surfaceHigh },

  // Transaction rows
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 16,
    gap: 12,
    backgroundColor: C.surfaceLowest,
  },
  txRowPressed:       { backgroundColor: C.surfaceLow },
  txIconWrap: {
    width: 46, height: 46, borderRadius: 14,
    backgroundColor: C.surfaceHighest,
    alignItems: 'center', justifyContent: 'center',
  },
  txIconWrapIncome:   { backgroundColor: C.primaryContainerAlpha },
  txInfo:             { flex: 1 },
  txName:             { fontSize: 15, fontWeight: '700', color: C.onSurface, marginBottom: 2 },
  txCategoryRow:      { flexDirection: 'row', alignItems: 'center', gap: 4 },
  txCategory:         { fontSize: 12, fontWeight: '500', color: C.onSurfaceVariant },
  txRight:            { alignItems: 'flex-end' },
  txAmount:           { fontSize: 15, fontWeight: '900', color: C.onSurface, marginBottom: 2 },
  txAmountIncome:     { color: C.primary },
  txMeta:             { fontSize: 11, fontWeight: '600', color: C.outline },

  // Empty state
  emptyState: {
    alignItems: 'center', justifyContent: 'center',
    paddingVertical: 60, paddingHorizontal: 32, gap: 12,
  },
  emptyIconWrap: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: C.surfaceHigh,
    alignItems: 'center', justifyContent: 'center', marginBottom: 4,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: C.onSurface },
  emptySub: {
    fontSize: 13, fontWeight: '500', color: C.onSurfaceVariant,
    textAlign: 'center', lineHeight: 20,
  },

  // FAB
  fab: {
    position: 'absolute',
    bottom: 90, right: 20,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: C.primary,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: C.primary, shadowOpacity: 0.4,
    shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
    elevation: 8, zIndex: 10,
  },
  fabPressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
});

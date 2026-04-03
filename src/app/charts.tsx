import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, StatusBar,
  Image, useWindowDimensions, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Menu, Wallet, LayoutGrid, ShoppingBag, Home, UtensilsCrossed,
  Car, Dumbbell, Music2, Zap, Briefcase, Landmark,
  TrendingDown, TrendingUp, ChevronLeft, ChevronRight,
} from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import { BottomNav } from '@/components/bottom-nav';
import { DrawerMenu } from '@/components/drawer-menu';
import { useTheme } from '@/theme';
import {
  getDailyTotals, getWeeklyTotals, getCategoryTotals,
  getMonthSummary, getBudgets, getPaymentMethodTotals, getPaymentMethods,
  type PaymentMethod,
} from '@/services/db';
import { getPMIcon } from '@/components/payment-method-manager';

const DEFAULT_EXPENSE_BUDGETS: Record<string, number> = {
  food: 18000, housing: 30000, transport: 12000, shopping: 15000,
  health: 8000, entertainment: 5000, utilities: 6000, other: 5000,
};

const CAT_DISPLAY: Record<string, {
  label: string;
  Icon: React.ComponentType<{ size: number; color: string }>;
  bg: string; iconColor: string;
}> = {
  food:          { label: 'Food & Drink',  Icon: UtensilsCrossed, bg: '#fff4e6', iconColor: '#cc6600' },
  housing:       { label: 'Housing',       Icon: Home,            bg: '#e8f5e9', iconColor: '#006a33' },
  transport:     { label: 'Transport',     Icon: Car,             bg: '#e8f4ff', iconColor: '#0066cc' },
  shopping:      { label: 'Shopping',      Icon: ShoppingBag,     bg: '#fce4ec', iconColor: '#ad1457' },
  health:        { label: 'Health',        Icon: Dumbbell,        bg: '#e8f5e9', iconColor: '#2e7d32' },
  entertainment: { label: 'Entertain',     Icon: Music2,          bg: '#fffde7', iconColor: '#f57f17' },
  utilities:     { label: 'Utilities',     Icon: Zap,             bg: '#e1f5fe', iconColor: '#0277bd' },
  business:      { label: 'Business',      Icon: Briefcase,       bg: '#e8f4ff', iconColor: '#0066cc' },
  investment:    { label: 'Investment',    Icon: Landmark,        bg: '#f3e5f5', iconColor: '#6a1b9a' },
  other:         { label: 'Other',         Icon: Wallet,          bg: '#eceff1', iconColor: '#37474f' },
};

function formatPHP(n: number): string {
  return '₱' + Math.abs(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function currentMonthISO(): string { return new Date().toISOString().slice(0, 7); }
function offsetMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function monthLabel(ym: string): string {
  return new Date(ym + '-01').toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
}
function monthShortLabel(ym: string): string {
  return new Date(ym + '-01').toLocaleDateString('en-PH', { month: 'short' });
}

// ─── Month Nav ────────────────────────────────────────────────────────────────
function MonthNav({ month, onChange, C }: { month: string; onChange: (m: string) => void; C: ReturnType<typeof useTheme> }) {
  const isCurrentMonth = month === currentMonthISO();
  const mn = StyleSheet.create({
    row:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 8 },
    btn:        { padding: 6, borderRadius: 20, backgroundColor: C.surfaceLow },
    btnDisabled:{ opacity: 0.35 },
    label:      { fontSize: 14, fontWeight: '800', color: C.onSurface, flex: 1, textAlign: 'center' },
  });
  return (
    <View style={mn.row}>
      <Pressable onPress={() => onChange(offsetMonth(month, -1))} style={mn.btn} hitSlop={8}>
        <ChevronLeft size={16} color={C.primary} />
      </Pressable>
      <Text style={mn.label}>{monthLabel(month)}</Text>
      <Pressable
        onPress={() => { if (!isCurrentMonth) onChange(offsetMonth(month, 1)); }}
        style={[mn.btn, isCurrentMonth && mn.btnDisabled]} hitSlop={8} disabled={isCurrentMonth}
      >
        <ChevronRight size={16} color={isCurrentMonth ? C.outline : C.primary} />
      </Pressable>
    </View>
  );
}

// ─── Area Chart ───────────────────────────────────────────────────────────────
function AreaChart({ data, C }: { data: number[]; C: ReturnType<typeof useTheme> }) {
  const W = 280, H = 100, PAD_X = 4, PAD_Y = 10;
  const chartW = W - PAD_X * 2, chartH = H - PAD_Y * 2;
  if (data.length === 0) {
    return (
      <View style={{ height: H, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <TrendingDown size={24} color={C.surfaceHigh} />
        <Text style={{ fontSize: 11, color: C.outline, fontWeight: '600' }}>No expense data this month</Text>
      </View>
    );
  }
  const points = data.map((v, i) => ({
    x: PAD_X + (i / Math.max(data.length - 1, 1)) * chartW,
    y: PAD_Y + (1 - v) * chartH,
  }));
  function buildPath(pts: { x: number; y: number }[]): string {
    if (pts.length < 2) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const cp1x = pts[i].x + (pts[i + 1].x - pts[i].x) * 0.4;
      const cp2x = pts[i + 1].x - (pts[i + 1].x - pts[i].x) * 0.4;
      d += ` C ${cp1x} ${pts[i].y}, ${cp2x} ${pts[i + 1].y}, ${pts[i + 1].x} ${pts[i + 1].y}`;
    }
    return d;
  }
  const linePath = buildPath(points);
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${H} L ${points[0].x} ${H} Z`;
  const maxIdx   = data.indexOf(Math.max(...data));
  return (
    <Svg width={W} height={H}>
      <Defs>
        <LinearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={C.primary} stopOpacity={0.22} />
          <Stop offset="100%" stopColor={C.primary} stopOpacity={0.01} />
        </LinearGradient>
      </Defs>
      <Path d={areaPath} fill="url(#ag)" />
      <Path d={linePath} fill="none" stroke={C.primary} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {points.map((pt, i) => i === maxIdx ? (
        <Circle key={i} cx={pt.x} cy={pt.y} r={4} fill={C.surfaceLowest} stroke={C.primary} strokeWidth={2} />
      ) : null)}
    </Svg>
  );
}

// ─── Bar Chart (weekly) ───────────────────────────────────────────────────────
function WeekBarChart({ data, C }: { data: number[]; C: ReturnType<typeof useTheme> }) {
  const max = Math.max(...data, 1);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 90, marginBottom: 4 }}>
      {data.map((v, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
          <View style={{
            width: '100%', borderRadius: 6,
            height: Math.max((v / max) * 70, 4),
            backgroundColor: i === data.length - 1 ? C.primary : C.primaryContainerAlpha,
          }} />
          <Text style={{ fontSize: 9, fontWeight: '700', color: C.outline }}>W{i + 1}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Donut Chart ──────────────────────────────────────────────────────────────
function DonutChart({ filled, C }: { filled: number; C: ReturnType<typeof useTheme> }) {
  const SIZE = 124, cx = 62, cy = 62, radius = 52, sw = 10;
  const circ = 2 * Math.PI * radius;
  const dashFilled = circ * Math.min(filled, 1);
  const strokeColor = filled > 0.9 ? C.danger : filled > 0.7 ? '#e65100' : C.primary;
  return (
    <Svg width={SIZE} height={SIZE}>
      <Circle cx={cx} cy={cy} r={radius} fill="none" stroke={C.surfaceHigh} strokeWidth={sw} />
      <Circle cx={cx} cy={cy} r={radius} fill="none"
        stroke={strokeColor} strokeWidth={sw}
        strokeDasharray={`${dashFilled} ${circ - dashFilled}`}
        strokeLinecap="round" rotation={-90} origin={`${cx},${cy}`}
      />
    </Svg>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function ChartsScreen() {
  const C  = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [period, setPeriod]     = useState<'Daily' | 'Weekly'>('Daily');
  const [month, setMonth]       = useState(currentMonthISO());
  const [refreshing, setRefreshing] = useState(false);
  const { width }               = useWindowDimensions();
  const isNarrow                = width < 600;

  const [areaData, setAreaData]   = useState<number[]>([]);
  const [areaLabels, setLabels]   = useState<string[]>([]);
  const [weekData, setWeekData]   = useState<number[]>([]);
  const [monthExp, setMonthExp]   = useState(0);
  const [monthInc, setMonthInc]   = useState(0);
  const [budgetPct, setBudgetPct] = useState(0);
  const [totalBudget, setTotalBudget] = useState(99000);
  const [topCats, setTopCats]     = useState<{ category: string; total: number }[]>([]);
  const [momChange, setMomChange] = useState<number | null>(null);
  const [pmTotals, setPmTotals]   = useState<{ method: string; total: number }[]>([]);
  const [pmMethods, setPmMethods] = useState<PaymentMethod[]>([]);

  const load = useCallback(() => {
    const daily   = getDailyTotals(7, month);
    const hasData = daily.some(d => d.total_expense > 0);
    if (hasData) {
      const maxD = Math.max(...daily.map(d => d.total_expense), 1);
      setAreaData(daily.map(d => Math.max(d.total_expense / maxD, 0.04)));
    } else {
      setAreaData([]);
    }
    setLabels(daily.map(d => new Date(d.date + 'T00:00:00').toLocaleDateString('en-PH', { day: 'numeric' })));

    const weekly = getWeeklyTotals(4);
    setWeekData(weekly.map(w => w.total_expense));

    const summary = getMonthSummary(month);
    setMonthExp(summary.expense);
    setMonthInc(summary.income);

    // Month-over-month comparison
    const prevMonth   = offsetMonth(month, -1);
    const prevSummary = getMonthSummary(prevMonth);
    if (prevSummary.expense > 0) {
      setMomChange(((summary.expense - prevSummary.expense) / prevSummary.expense) * 100);
    } else {
      setMomChange(summary.expense > 0 ? 100 : null);
    }

    const customBudgets = getBudgets();
    const tb = Object.keys(DEFAULT_EXPENSE_BUDGETS)
      .reduce((sum, cat) => sum + (customBudgets[cat] ?? DEFAULT_EXPENSE_BUDGETS[cat]), 0);
    setTotalBudget(tb);
    setBudgetPct(tb > 0 ? summary.expense / tb : 0);
    setTopCats(getCategoryTotals(month).slice(0, 3));
    setPmTotals(getPaymentMethodTotals(month));
    setPmMethods(getPaymentMethods());
  }, [month]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function onRefresh() {
    setRefreshing(true);
    load();
    setRefreshing(false);
  }

  const savingsRate = monthInc > 0
    ? Math.round(((monthInc - monthExp) / monthInc) * 100) : 0;

  const s = useMemo(() => StyleSheet.create({
    root:        { flex: 1, backgroundColor: C.surface },
    safeArea:    { flex: 1 },
    flex1:       { flex: 1 },
    header:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: C.surface },
    headerLeft:  { flexDirection: 'row', alignItems: 'center', gap: 10 },
    iconBtn:     { padding: 8, borderRadius: 20 },
    iconBtnPressed: { backgroundColor: C.surfaceLow },
    appTitle:    { fontSize: 15, fontWeight: '900', letterSpacing: 2.5, color: C.primary },
    avatarRing:  { width: 38, height: 38, borderRadius: 19, overflow: 'hidden', borderWidth: 2, borderColor: C.primaryContainer },
    avatarImg:   { width: '100%', height: '100%' },
    scroll:      { flex: 1 },
    scrollContent: { paddingBottom: 8 },
    heroSection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
    heroLeft:    { flex: 1, marginRight: 12 },
    heroLabel:   { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: C.primary, marginBottom: 6, textTransform: 'uppercase' },
    heroTitle:   { fontSize: 26, fontWeight: '900', color: C.onSurface, lineHeight: 32, letterSpacing: -0.5 },
    heroMiniCard:{ backgroundColor: C.primaryCard, borderRadius: 16, padding: 12, alignItems: 'flex-start', shadowColor: C.primaryCard, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6, minWidth: 110 },
    heroMiniLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 1, color: 'rgba(255,255,255,0.7)', marginBottom: 4, textTransform: 'uppercase' },
    heroMiniAmount:{ fontSize: 14, fontWeight: '900', color: '#ffffff', marginBottom: 6 },
    heroMiniBadge: { backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
    heroMiniBadgeText: { fontSize: 10, fontWeight: '800', color: '#ffffff' },
    momBadge:    { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginTop: 6 },
    momText:     { fontSize: 9, fontWeight: '800', color: 'rgba(255,255,255,0.9)' },
    twoColRow:   { flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginTop: 12 },
    twoColRowStacked: { flexDirection: 'column' },
    card:        { backgroundColor: C.surfaceLowest, borderRadius: 20, padding: 14, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
    cardTitle:   { fontSize: 13, fontWeight: '800', color: C.onSurface, marginBottom: 2 },
    cardSubtitle:{ fontSize: 10, fontWeight: '500', color: C.onSurfaceVariant, lineHeight: 14, marginBottom: 10 },
    pillRow:     { flexDirection: 'row', gap: 6, marginBottom: 10 },
    pill:        { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: C.surfaceLow },
    pillActive:  { backgroundColor: C.primary },
    pillText:    { fontSize: 10, fontWeight: '700', color: C.onSurfaceVariant },
    pillTextActive: { color: '#ffffff' },
    chartWrap:   { alignItems: 'center', marginBottom: 4 },
    xAxisRow:    { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
    xAxisLabel:  { fontSize: 8, fontWeight: '600', color: C.outline, textAlign: 'center' },
    budgetCard:  { alignItems: 'center' },
    donutWrap:   { alignItems: 'center', justifyContent: 'center', marginTop: 10, marginBottom: 10, position: 'relative', width: 124, height: 124 },
    donutCenter: { position: 'absolute', alignItems: 'center', justifyContent: 'center', top: 0, left: 0, right: 0, bottom: 0 },
    donutPct:    { fontSize: 22, fontWeight: '900', color: C.onSurface, lineHeight: 26 },
    donutLabel:  { fontSize: 8, fontWeight: '800', letterSpacing: 1.5, color: C.onSurfaceVariant, textTransform: 'uppercase' },
    budgetFooter:{ alignItems: 'center', marginTop: 2 },
    budgetFooterLabel: { fontSize: 10, fontWeight: '500', color: C.onSurfaceVariant, marginBottom: 2 },
    budgetFooterAmount: { fontSize: 16, fontWeight: '900', color: C.onSurface },
    analysisHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
    analysisIconBadge: { width: 26, height: 26, borderRadius: 8, backgroundColor: C.primaryContainerAlpha, alignItems: 'center', justifyContent: 'center' },
    insightRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 10 },
    insightIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 },
    insightIconGreen: { backgroundColor: C.primaryContainerAlpha },
    insightIconBlue:  { backgroundColor: C.isDark ? 'rgba(0,102,204,0.18)' : '#e8f4ff' },
    insightText: { flex: 1, minWidth: 0 },
    insightTitle:{ fontSize: 11, fontWeight: '800', color: C.onSurface, marginBottom: 2 },
    insightDesc: { fontSize: 10, fontWeight: '500', color: C.onSurfaceVariant, lineHeight: 13 },
    outflowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    viewAll:     { fontSize: 9, fontWeight: '800', letterSpacing: 0.8, color: C.primary },
    outflowRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
    outflowIcon: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    outflowInfo: { flex: 1 },
    outflowName: { fontSize: 11, fontWeight: '700', color: C.onSurface, marginBottom: 1 },
    outflowCat:  { fontSize: 8, fontWeight: '700', letterSpacing: 0.8, color: C.onSurfaceVariant, textTransform: 'uppercase' },
    outflowAmount: { fontSize: 11, fontWeight: '800', color: C.onSurface, flexShrink: 0 },
    outflowDivider: { height: 1, backgroundColor: C.surfaceLow, marginVertical: 2 },
    pmCard:         { backgroundColor: C.surfaceLowest, borderRadius: 20, padding: 18, marginHorizontal: 16, marginTop: 12, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
    pmHeader:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
    pmTitle:        { fontSize: 15, fontWeight: '800', color: C.onSurface },
    pmSub:          { fontSize: 10, fontWeight: '500', color: C.onSurfaceVariant },
    pmRow:          { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
    pmIcon:         { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    pmInfo:         { flex: 1 },
    pmName:         { fontSize: 13, fontWeight: '700', color: C.onSurface, marginBottom: 3 },
    pmTrackWrap:    { height: 4, backgroundColor: C.surfaceHigh, borderRadius: 999, overflow: 'hidden' },
    pmTrackFill:    { height: '100%' as any, borderRadius: 999 },
    pmAmount:       { fontSize: 13, fontWeight: '800', color: C.onSurface, minWidth: 80, textAlign: 'right' },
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
          <View style={s.avatarRing}>
            <Image source={{ uri: 'https://i.pravatar.cc/80?img=47' }} style={s.avatarImg} />
          </View>
        </View>

        <MonthNav month={month} onChange={setMonth} C={C} />

        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {/* Hero */}
          <View style={s.heroSection}>
            <View style={s.heroLeft}>
              <Text style={s.heroLabel}>FINANCIAL INSIGHTS</Text>
              <Text style={s.heroTitle}>{'Spending\nVelocity'}</Text>
            </View>
            <View style={s.heroMiniCard}>
              <Text style={s.heroMiniLabel}>Total Spent</Text>
              <Text style={s.heroMiniAmount}>{formatPHP(monthExp)}</Text>
              <View style={[s.heroMiniBadge, savingsRate < 0 && { backgroundColor: 'rgba(179,27,37,0.25)' }]}>
                <Text style={s.heroMiniBadgeText}>
                  {savingsRate >= 0 ? `+${savingsRate}%` : `${savingsRate}%`} saved
                </Text>
              </View>
              {momChange !== null && (
                <View style={s.momBadge}>
                  {momChange >= 0
                    ? <TrendingUp size={9} color="rgba(255,255,255,0.9)" />
                    : <TrendingDown size={9} color="rgba(255,255,255,0.9)" />}
                  <Text style={s.momText}>
                    {momChange >= 0 ? '+' : ''}{momChange.toFixed(1)}% vs {monthShortLabel(offsetMonth(month, -1))}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={[s.twoColRow, isNarrow && s.twoColRowStacked]}>
            {/* Activity Stream */}
            <View style={[s.card, s.flex1]}>
              <Text style={s.cardTitle}>Activity Stream</Text>
              <Text style={s.cardSubtitle}>
                {period === 'Daily' ? `Daily spend — ${monthLabel(month)}` : 'Weekly spend — last 4 weeks'}
              </Text>
              <View style={s.pillRow}>
                {(['Daily', 'Weekly'] as const).map((p) => (
                  <Pressable key={p} style={[s.pill, period === p && s.pillActive]} onPress={() => setPeriod(p)}>
                    <Text style={[s.pillText, period === p && s.pillTextActive]}>{p}</Text>
                  </Pressable>
                ))}
              </View>
              {period === 'Daily' ? (
                <>
                  <View style={s.chartWrap}>
                    <AreaChart data={areaData} C={C} />
                  </View>
                  {areaData.length > 0 && (() => {
                    const n = areaLabels.length;
                    const count = Math.min(n, 6);
                    const indices = Array.from({ length: count }, (_, i) => Math.round(i * (n - 1) / (count - 1)));
                    return (
                      <View style={s.xAxisRow}>
                        {indices.map((idx) => (
                          <Text key={idx} style={s.xAxisLabel}>{areaLabels[idx]}</Text>
                        ))}
                      </View>
                    );
                  })()}
                </>
              ) : (
                <WeekBarChart data={weekData.length > 0 ? weekData : [0, 0, 0, 0]} C={C} />
              )}
            </View>

            {/* Budget Status */}
            <View style={[s.card, s.flex1, s.budgetCard]}>
              <Text style={s.cardTitle}>Budget Status</Text>
              <View style={s.donutWrap}>
                <DonutChart filled={budgetPct} C={C} />
                <View style={s.donutCenter}>
                  <Text style={[s.donutPct, budgetPct > 0.9 && { color: C.danger }]}>
                    {Math.round(budgetPct * 100)}%
                  </Text>
                  <Text style={s.donutLabel}>USED</Text>
                </View>
              </View>
              <View style={s.budgetFooter}>
                <Text style={s.budgetFooterLabel}>Remaining budget</Text>
                <Text style={s.budgetFooterAmount}>{formatPHP(Math.max(totalBudget - monthExp, 0))}</Text>
              </View>
            </View>
          </View>

          <View style={[s.twoColRow, isNarrow && s.twoColRowStacked]}>
            {/* Smart Analysis */}
            <View style={[s.card, s.flex1]}>
              <View style={s.analysisHeader}>
                <View style={s.analysisIconBadge}><LayoutGrid size={14} color={C.primary} /></View>
                <Text style={s.cardTitle}>Smart Analysis</Text>
              </View>
              <View style={s.insightRow}>
                <View style={[s.insightIcon, s.insightIconGreen]}>
                  <TrendingDown size={14} color={C.primary} />
                </View>
                <View style={s.insightText}>
                  <Text style={s.insightTitle}>Savings Rate</Text>
                  <Text style={s.insightDesc}>
                    {savingsRate >= 0
                      ? `Saving ${savingsRate}% of income this month`
                      : `Spending exceeds income by ${Math.abs(savingsRate)}%`}
                  </Text>
                </View>
              </View>
              <View style={s.insightRow}>
                <View style={[s.insightIcon, s.insightIconBlue]}>
                  <Wallet size={14} color={C.isDark ? '#60a5fa' : '#0066cc'} />
                </View>
                <View style={s.insightText}>
                  <Text style={s.insightTitle}>Month vs Last</Text>
                  <Text style={s.insightDesc}>
                    {momChange === null
                      ? 'No comparison data yet'
                      : momChange >= 0
                        ? `Spending up ${momChange.toFixed(1)}% vs ${monthShortLabel(offsetMonth(month, -1))}`
                        : `Spending down ${Math.abs(momChange).toFixed(1)}% vs ${monthShortLabel(offsetMonth(month, -1))}`}
                  </Text>
                </View>
              </View>
            </View>

            {/* Highest Outflow */}
            <View style={[s.card, s.flex1]}>
              <View style={s.outflowHeader}>
                <Text style={s.cardTitle}>Highest Outflow</Text>
                <Text style={s.viewAll}>THIS MONTH</Text>
              </View>
              {topCats.length === 0 ? (
                <Text style={{ fontSize: 12, color: C.onSurfaceVariant, marginTop: 8 }}>No expense data yet</Text>
              ) : topCats.map((cat, i) => {
                const cfg = CAT_DISPLAY[cat.category];
                if (!cfg) return null;
                const Icon = cfg.Icon;
                return (
                  <React.Fragment key={cat.category}>
                    <View style={s.outflowRow}>
                      <View style={[s.outflowIcon, { backgroundColor: C.isDark ? C.surfaceLow : cfg.bg }]}>
                        <Icon size={13} color={C.isDark ? C.primary : cfg.iconColor} />
                      </View>
                      <View style={s.outflowInfo}>
                        <Text style={s.outflowName}>{cfg.label}</Text>
                        <Text style={s.outflowCat}>{cfg.label.toUpperCase()}</Text>
                      </View>
                      <Text style={s.outflowAmount}>{formatPHP(cat.total)}</Text>
                    </View>
                    {i < topCats.length - 1 && <View style={s.outflowDivider} />}
                  </React.Fragment>
                );
              })}
            </View>
          </View>

          {/* Payment Method Breakdown */}
          {pmTotals.length > 0 && (() => {
            const grandTotal = pmTotals.reduce((s, p) => s + p.total, 0);
            return (
              <View style={s.pmCard}>
                <View style={s.pmHeader}>
                  <Text style={s.pmTitle}>By Payment Method</Text>
                  <Text style={s.pmSub}>{monthLabel(month)}</Text>
                </View>
                {pmTotals.map((pt) => {
                  const def   = pmMethods.find(m => m.name === pt.method);
                  const color = def?.color ?? C.primary;
                  const Icon  = getPMIcon(def?.icon ?? 'wallet');
                  const pct   = grandTotal > 0 ? pt.total / grandTotal : 0;
                  return (
                    <View key={pt.method} style={s.pmRow}>
                      <View style={[s.pmIcon, { backgroundColor: color + '22' }]}>
                        <Icon size={16} color={color} />
                      </View>
                      <View style={s.pmInfo}>
                        <Text style={s.pmName}>{pt.method}</Text>
                        <View style={s.pmTrackWrap}>
                          <View style={[s.pmTrackFill, { width: `${Math.round(pct * 100)}%` as any, backgroundColor: color }]} />
                        </View>
                      </View>
                      <Text style={s.pmAmount}>{formatPHP(pt.total)}</Text>
                    </View>
                  );
                })}
              </View>
            );
          })()}

          <View style={{ height: 100 }} />
        </ScrollView>

        <BottomNav />
        <DrawerMenu visible={drawerOpen} onClose={() => setDrawerOpen(false)} onDataCleared={load} />
      </SafeAreaView>
    </View>
  );
}

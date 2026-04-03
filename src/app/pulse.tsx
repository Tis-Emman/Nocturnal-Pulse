import { AddTransactionSheet } from "@/components/add-transaction-sheet";
import { BottomNav } from "@/components/bottom-nav";
import { BudgetSetupSheet } from "@/components/budget-setup-sheet";
import { DrawerMenu } from "@/components/drawer-menu";
import {
  getBudgets,
  getCategoryTotals,
  getDailyTotals,
  getMonthSummary,
  getTotalBalance,
  getTransactions,
  insertTransaction,
  type Transaction as DbTransaction,
  type DailySummary,
} from "@/services/db";
import { useTheme } from "@/theme";
import { useFocusEffect } from "expo-router";
import {
  AlertTriangle,
  Briefcase,
  TrendingUp,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Dumbbell,
  Home,
  Landmark,
  Menu,
  Music2,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
  UtensilsCrossed,
  Wallet,
  X,
  Zap,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ─── Category config ──────────────────────────────────────────────────────────
const CAT_CONFIG: Record<
  string,
  {
    label: string;
    budget: number;
    Icon: React.ComponentType<{ size: number; color: string }>;
  }
> = {
  food:          { label: "FOOD",       budget: 18000, Icon: UtensilsCrossed },
  housing:       { label: "HOUSING",    budget: 30000, Icon: Home },
  transport:     { label: "TRANSPORT",  budget: 12000, Icon: Car },
  shopping:      { label: "SHOPPING",   budget: 15000, Icon: ShoppingBag },
  health:        { label: "HEALTH",     budget: 8000,  Icon: Dumbbell },
  entertainment: { label: "ENTERTAIN",  budget: 5000,  Icon: Music2 },
  utilities:     { label: "UTILITIES",  budget: 6000,  Icon: Zap },
  salary:        { label: "SALARY",     budget: 0,     Icon: CreditCard },
  business:      { label: "BUSINESS",   budget: 0,     Icon: Briefcase },
  investment:    { label: "INVESTMENT", budget: 0,     Icon: Landmark },
  other:         { label: "OTHER",      budget: 5000,  Icon: Wallet },
};

const CATEGORY_ICON: Record<string, React.ComponentType<{ size: number; color: string }>> =
  Object.fromEntries(Object.entries(CAT_CONFIG).map(([k, v]) => [k, v.Icon]));

// ─── Month helpers ────────────────────────────────────────────────────────────
function currentMonthISO(): string { return new Date().toISOString().slice(0, 7); }

function offsetMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(ym: string): string {
  return new Date(ym + "-01").toLocaleDateString("en-PH", { month: "long", year: "numeric" });
}

function formatPHP(n: number, showSign = false): string {
  const abs = Math.abs(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (showSign) return `${n < 0 ? "- " : "+ "}₱${abs}`;
  return `₱${abs}`;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function PulseScreen() {
  const C = useTheme();
  const [drawerOpen, setDrawerOpen]             = useState(false);
  const [month, setMonth]                       = useState(currentMonthISO());
  const [sheetVisible, setSheetVisible]         = useState(false);
  const [budgetSheetVisible, setBudgetSheetVisible] = useState(false);
  const [balance, setBalance]                   = useState(0);
  const [monthSummary, setMonthSummary]         = useState({ expense: 0, income: 0 });
  const [categoryTotals, setCategoryTotals]     = useState<{ category: string; total: number }[]>([]);
  const [dailyTotals, setDailyTotals]           = useState<number[]>([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
  const [recentTxs, setRecentTxs]               = useState<DbTransaction[]>([]);
  const [customBudgets, setCustomBudgets]       = useState<Record<string, number>>({});
  const [rawDailyTotals, setRawDailyTotals]     = useState<DailySummary[]>([]);
  const [refreshing, setRefreshing]             = useState(false);
  const [dismissedAlerts, setDismissedAlerts]   = useState<Set<string>>(new Set());

  const load = useCallback(() => {
    setBalance(getTotalBalance());
    setMonthSummary(getMonthSummary(month));
    setCategoryTotals(getCategoryTotals(month));
    setCustomBudgets(getBudgets());
    const daily = getDailyTotals(7, month);
    const max = Math.max(...daily.map((d) => d.total_expense), 1);
    setDailyTotals(daily.map((d) => Math.max(d.total_expense / max, 0.04)));
    const allDaily = getDailyTotals(undefined, month);
    setRawDailyTotals(allDaily);
    setRecentTxs(getTransactions().slice(0, 3));
  }, [month]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
    setRefreshing(false);
  }, [load]);

  const savingsRate =
    monthSummary.income > 0
      ? Math.round(((monthSummary.income - monthSummary.expense) / monthSummary.income) * 100)
      : 0;

  // Budget alerts: categories at ≥80%
  const budgetAlerts = useMemo(() => {
    return categoryTotals
      .map(({ category, total }) => {
        const cfg = CAT_CONFIG[category];
        if (!cfg) return null;
        const budget = customBudgets[category] ?? cfg.budget;
        if (budget <= 0) return null;
        const pct = (total / budget) * 100;
        if (pct < 80) return null;
        return { category, label: cfg.label, pct: Math.round(pct), isDanger: pct >= 100 };
      })
      .filter(Boolean) as { category: string; label: string; pct: number; isDanger: boolean }[];
  }, [categoryTotals, customBudgets]);

  const visibleAlerts = budgetAlerts.filter(a => !dismissedAlerts.has(a.category));

  const insights = useMemo(() => {
    // Top spending category
    const topCat = [...categoryTotals].sort((a, b) => b.total - a.total)[0];

    // Peak day of week by average spend
    const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const totByDow = [0, 0, 0, 0, 0, 0, 0];
    const cntByDow = [0, 0, 0, 0, 0, 0, 0];
    for (const d of rawDailyTotals) {
      if (d.total_expense > 0) {
        const dow = new Date(d.date + 'T00:00:00').getDay();
        totByDow[dow] += d.total_expense;
        cntByDow[dow]++;
      }
    }
    const avgByDow = totByDow.map((t, i) => cntByDow[i] > 0 ? t / cntByDow[i] : 0);
    const peakDow = avgByDow.indexOf(Math.max(...avgByDow));
    const peakDay = avgByDow[peakDow] > 0 ? DAY_NAMES[peakDow] : null;

    // Average daily spend this month
    const [y, m] = month.split('-').map(Number);
    const today = new Date();
    const isCurrentMonth = y === today.getFullYear() && m === today.getMonth() + 1;
    const daysElapsed = isCurrentMonth ? today.getDate() : new Date(y, m, 0).getDate();
    const avgDaily = monthSummary.expense / Math.max(daysElapsed, 1);

    // Projected month-end spend
    const daysInMonth = new Date(y, m, 0).getDate();
    const projected = isCurrentMonth ? avgDaily * daysInMonth : null;

    return { topCat, peakDay, avgDaily, projected };
  }, [categoryTotals, rawDailyTotals, month, monthSummary]);

  const s = useMemo(() => StyleSheet.create({
    root:     { flex: 1, backgroundColor: C.surface },
    safeArea: { flex: 1 },

    monthNav:      { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 6 },
    monthNavBtn:   { padding: 6, borderRadius: 20, backgroundColor: C.surfaceLow },
    monthNavLabel: { flex: 1, textAlign: "center", fontSize: 13, fontWeight: "800", color: C.onSurface },

    header:       { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 12, backgroundColor: C.surface },
    headerLeft:   { flexDirection: "row", alignItems: "center", gap: 10 },
    iconBtn:       { padding: 8, borderRadius: 20 },
    iconBtnPressed: { backgroundColor: C.surfaceLow },
    appTitle:      { fontSize: 15, fontWeight: "900", letterSpacing: 2.5, color: C.primary },
    avatarRing:    { width: 38, height: 38, borderRadius: 19, overflow: "hidden", borderWidth: 2, borderColor: C.primaryContainer },
    avatarImg:     { width: "100%" as any, height: "100%" as any },

    scroll:        { flex: 1 },
    scrollContent: { paddingBottom: 8 },

    // Budget alert banners
    alertBanner: { flexDirection: "row", alignItems: "center", marginHorizontal: 16, marginTop: 8, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
    alertText:   { flex: 1, fontSize: 12, fontWeight: "700" },
    alertDismiss:{ padding: 4 },

    // Hero card
    heroCard: { backgroundColor: C.primaryCard, marginHorizontal: 16, marginTop: 12, borderRadius: 24, overflow: "hidden", shadowColor: C.primaryCard, shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
    decCircleLarge: { position: "absolute", width: 220, height: 220, borderRadius: 110, backgroundColor: "rgba(255,255,255,0.06)", top: -60, right: -50 },
    decCircleSmall: { position: "absolute", width: 120, height: 120, borderRadius: 60, backgroundColor: "rgba(255,255,255,0.06)", top: 40, right: 60 },
    heroContent:  { padding: 24 },
    heroLabel:    { fontSize: 10, fontWeight: "700", letterSpacing: 2.5, color: "rgba(255,255,255,0.65)", marginBottom: 10, textTransform: "uppercase" },
    heroAmountRow: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginBottom: 20 },
    heroCurrency: { fontSize: 22, fontWeight: "700", color: "rgba(255,255,255,0.85)", marginTop: 6 },
    heroAmount:   { fontSize: 42, fontWeight: "900", color: "#ffffff", letterSpacing: -1, lineHeight: 46 },
    heroDivider:  { height: 1, backgroundColor: "rgba(255,255,255,0.15)", marginBottom: 16 },
    heroFooter:   { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
    goalSection:  { flex: 1, marginRight: 16 },
    goalLabel:    { fontSize: 9, fontWeight: "700", letterSpacing: 1.5, color: "rgba(255,255,255,0.6)", marginBottom: 6, textTransform: "uppercase" },
    goalRow:      { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
    goalAmount:   { fontSize: 17, fontWeight: "800", color: "#ffffff" },
    goalBadge:    { backgroundColor: C.primaryContainer, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
    goalBadgeText:{ fontSize: 10, fontWeight: "700", color: C.primaryCard },
    progressTrack:{ height: 5, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 999, overflow: "hidden" },
    progressFill: { height: "100%" as any, backgroundColor: C.primaryContainer, borderRadius: 999 },
    addBtn:       { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#ffffff", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
    addBtnPressed:{ opacity: 0.85 },
    addBtnText:   { fontSize: 12, fontWeight: "700", color: C.primaryCard },

    // Category cards
    categoryWrapper: { position: "relative" },
    categoryFade:    { position: "absolute", right: 0, top: 0, bottom: 0, width: 40 },
    categoryScroll:  { marginTop: 16, marginBottom: 4 },
    categoryContent: { paddingHorizontal: 16, gap: 12 },
    categoryCard:    { backgroundColor: C.surfaceLowest, borderRadius: 16, padding: 16, width: 150, shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
    categoryHeader:  { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
    categoryIconWrap:{ width: 28, height: 28, borderRadius: 8, backgroundColor: C.primaryContainerAlpha, alignItems: "center", justifyContent: "center" },
    categoryLabel:   { fontSize: 9, fontWeight: "800", letterSpacing: 1.5, color: C.primary },
    categoryAmount:  { fontSize: 18, fontWeight: "800", color: C.onSurface, marginBottom: 4 },
    categoryBudget:  { fontSize: 9, fontWeight: "600", color: C.outline, marginBottom: 8 },
    catTrack:        { height: 4, backgroundColor: C.surfaceHigh, borderRadius: 999, overflow: "hidden" },
    catFill:         { height: "100%" as any, backgroundColor: C.primary, borderRadius: 999 },

    // Card
    card:           { backgroundColor: C.surfaceLowest, marginHorizontal: 16, marginTop: 12, borderRadius: 20, padding: 20, shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
    cardTitle:      { fontSize: 16, fontWeight: "800", color: C.onSurface, marginBottom: 4 },

    growthRow:   { flexDirection: "row", alignItems: "baseline", gap: 8, marginBottom: 20 },
    growthValue: { fontSize: 28, fontWeight: "900", color: C.primary },
    growthSub:   { fontSize: 12, fontWeight: "500", color: C.onSurfaceVariant },

    barChart:  { flexDirection: "row", alignItems: "flex-end", gap: 6, height: 90, marginBottom: 16 },
    barWrap:   { flex: 1, justifyContent: "flex-end", height: 80 },
    bar:       { borderRadius: 6, width: "100%" as any },
    cardFooter:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: C.surfaceHigh, paddingTop: 12 },

    // Insights
    insightRow:      { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.surfaceHigh },
    insightRowLast:  { borderBottomWidth: 0 },
    insightIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.primaryContainerAlpha, alignItems: "center", justifyContent: "center" },
    insightLabel:    { fontSize: 11, fontWeight: "600", color: C.onSurfaceVariant, marginBottom: 2 },
    insightValue:    { fontSize: 14, fontWeight: "800", color: C.onSurface },
    insightValueAccent: { color: C.primary },
    cardFooterLabel: { fontSize: 12, fontWeight: "500", color: C.onSurfaceVariant },
    cardFooterValue: { fontSize: 14, fontWeight: "800", color: C.onSurface },

    recentHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingHorizontal: 20, marginTop: 24, marginBottom: 0 },
    sectionTitle: { fontSize: 18, fontWeight: "800", color: C.onSurface },
    sectionSub:   { fontSize: 11, fontWeight: "500", color: C.onSurfaceVariant, marginTop: 2 },
    viewAll:      { fontSize: 12, fontWeight: "700", color: C.primary },

    txRow:        { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 12, borderRadius: 12 },
    txRowPressed: { backgroundColor: C.surfaceLow },
    txIcon:       { width: 44, height: 44, borderRadius: 13, backgroundColor: C.surfaceHigh, alignItems: "center", justifyContent: "center" },
    txIconIncome: { backgroundColor: C.primaryContainerAlpha },
    txInfo:       { flex: 1 },
    txName:       { fontSize: 14, fontWeight: "700", color: C.onSurface, marginBottom: 2 },
    txSub:        { fontSize: 11, fontWeight: "500", color: C.onSurfaceVariant },
    txRight:      { alignItems: "flex-end" },
    txAmount:     { fontSize: 14, fontWeight: "800", color: C.onSurface, marginBottom: 2 },
    txAmountIncome: { color: C.primary },
    txTag:        { fontSize: 9, fontWeight: "700", letterSpacing: 0.5, color: C.outline },
    divider:      { height: 1, backgroundColor: C.surfaceLow, marginVertical: 2 },
  }), [C]);

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.primaryCard} />
      <SafeAreaView style={s.safeArea} edges={["top"]}>
        {/* Header */}
        <View style={s.header}>
          <View style={s.headerLeft}>
            <Pressable style={({ pressed }) => [s.iconBtn, pressed && s.iconBtnPressed]} onPress={() => setDrawerOpen(true)}>
              <Menu size={22} color={C.primary} />
            </Pressable>
            <Text style={s.appTitle}>NOCTURNAL PULSE</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Pressable style={({ pressed }) => [s.iconBtn, pressed && s.iconBtnPressed]} onPress={() => setBudgetSheetVisible(true)}>
              <SlidersHorizontal size={20} color={C.primary} />
            </Pressable>
          </View>
        </View>

        {/* Month navigation */}
        <View style={s.monthNav}>
          <Pressable onPress={() => setMonth((m) => offsetMonth(m, -1))} style={s.monthNavBtn} hitSlop={8}>
            <ChevronLeft size={16} color={C.primary} />
          </Pressable>
          <Text style={s.monthNavLabel}>{monthLabel(month)}</Text>
          <Pressable
            onPress={() => { if (month < currentMonthISO()) setMonth((m) => offsetMonth(m, 1)); }}
            style={[s.monthNavBtn, month >= currentMonthISO() && { opacity: 0.3 }]}
            hitSlop={8}
            disabled={month >= currentMonthISO()}
          >
            <ChevronRight size={16} color={C.primary} />
          </Pressable>
        </View>

        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {/* Budget alert banners */}
          {visibleAlerts.map(alert => {
            const alertColor = alert.isDanger ? C.danger : '#e65100';
            const alertBg    = alert.isDanger ? C.dangerBg : (C.isDark ? '#2d1a00' : '#fff3e0');
            return (
              <View key={alert.category} style={[s.alertBanner, { backgroundColor: alertBg }]}>
                <AlertTriangle size={16} color={alertColor} />
                <Text style={[s.alertText, { color: alertColor }]}>
                  {alert.isDanger
                    ? `${alert.label} budget exceeded! (${alert.pct}%)`
                    : `${alert.label} at ${alert.pct}% of budget`}
                </Text>
                <Pressable style={s.alertDismiss} onPress={() => setDismissedAlerts(prev => new Set([...prev, alert.category]))}>
                  <X size={14} color={alertColor} />
                </Pressable>
              </View>
            );
          })}

          {/* Hero Balance Card */}
          <View style={s.heroCard}>
            <View style={s.decCircleLarge} />
            <View style={s.decCircleSmall} />
            <View style={s.heroContent}>
              <Text style={s.heroLabel}>TOTAL AVAILABLE BALANCE</Text>
              <View style={s.heroAmountRow}>
                <Text style={s.heroCurrency}>₱</Text>
                <Text style={s.heroAmount}>
                  {Math.abs(balance).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </Text>
              </View>
              <View style={s.heroDivider} />
              <View style={s.heroFooter}>
                <View style={s.goalSection}>
                  <Text style={s.goalLabel}>MONTHLY SAVINGS GOAL</Text>
                  <View style={s.goalRow}>
                    <Text style={s.goalAmount}>{formatPHP(monthSummary.income)}</Text>
                    <View style={s.goalBadge}>
                      <Text style={s.goalBadgeText}>{savingsRate}% Saved</Text>
                    </View>
                  </View>
                  <View style={s.progressTrack}>
                    <View style={[s.progressFill, { width: `${Math.min(Math.max(savingsRate, 0), 100)}%` as any }]} />
                  </View>
                </View>
                <Pressable style={({ pressed }) => [s.addBtn, pressed && s.addBtnPressed]} onPress={() => setSheetVisible(true)}>
                  <Plus size={14} color={C.primaryCard} />
                  <Text style={s.addBtnText}>Add Transaction</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Category Cards */}
          <View style={s.categoryWrapper}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.categoryScroll} contentContainerStyle={s.categoryContent}>
              {categoryTotals.map(({ category, total }) => {
                const cfg = CAT_CONFIG[category];
                if (!cfg) return null;
                const budget = customBudgets[category] ?? cfg.budget;
                const pct = budget > 0 ? Math.min(Math.round((total / budget) * 100), 100) : 0;
                const Icon = cfg.Icon;
                const isWarning = budget > 0 && pct >= 80 && pct < 100;
                const isDanger  = budget > 0 && pct >= 100;
                const alertColor = isDanger ? C.danger : '#e65100';
                const fillColor  = isDanger ? C.danger : isWarning ? '#e65100' : C.primary;
                return (
                  <View key={category} style={[s.categoryCard, (isWarning || isDanger) && { borderWidth: 1.5, borderColor: alertColor + '55' }]}>
                    <View style={s.categoryHeader}>
                      <View style={[s.categoryIconWrap, (isWarning || isDanger) && { backgroundColor: alertColor + '18' }]}>
                        <Icon size={16} color={isWarning || isDanger ? alertColor : C.primary} />
                      </View>
                      <Text style={[s.categoryLabel, (isWarning || isDanger) && { color: alertColor }]}>{cfg.label}</Text>
                      {(isWarning || isDanger) && <AlertTriangle size={12} color={alertColor} style={{ marginLeft: 'auto' as any }} />}
                    </View>
                    <Text style={s.categoryAmount}>{formatPHP(total)}</Text>
                    <Text style={[s.categoryBudget, (isWarning || isDanger) && { color: alertColor }]}>
                      {budget > 0 ? `${pct}% OF ${formatPHP(budget)}` : "NO BUDGET SET"}
                    </Text>
                    <View style={s.catTrack}>
                      <View style={[s.catFill, { width: `${pct}%` as any, backgroundColor: fillColor }]} />
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          {/* Growth Velocity */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Growth Velocity</Text>
            <View style={s.growthRow}>
              <Text style={s.growthValue}>{savingsRate >= 0 ? "+" : ""}{savingsRate}%</Text>
              <Text style={s.growthSub}>savings rate this month</Text>
            </View>
            <View style={s.barChart}>
              {dailyTotals.map((h, i) => (
                <View key={i} style={s.barWrap}>
                  <View style={[s.bar, { height: h * 80, backgroundColor: i === dailyTotals.length - 1 ? C.primary : C.primary + (Math.round((0.2 + h * 0.5) * 255)).toString(16).padStart(2, '0') }]} />
                </View>
              ))}
            </View>
            <View style={s.cardFooter}>
              <Text style={s.cardFooterLabel}>This Month Expenses</Text>
              <Text style={s.cardFooterValue}>{formatPHP(monthSummary.expense)}</Text>
            </View>
          </View>

          {/* Spending Insights */}
          {(insights.topCat || insights.peakDay) ? (
            <View style={s.card}>
              <Text style={s.cardTitle}>Spending Insights</Text>

              {insights.topCat && (
                <View style={s.insightRow}>
                  <View style={s.insightIconWrap}>
                    {(() => { const Icon = CAT_CONFIG[insights.topCat.category]?.Icon ?? Wallet; return <Icon size={16} color={C.primary} />; })()}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.insightLabel}>Top Category</Text>
                    <Text style={s.insightValue}>
                      {CAT_CONFIG[insights.topCat.category]?.label ?? insights.topCat.category.toUpperCase()}
                      {'  '}
                      <Text style={s.insightValueAccent}>{formatPHP(insights.topCat.total)}</Text>
                    </Text>
                  </View>
                </View>
              )}

              {insights.peakDay && (
                <View style={s.insightRow}>
                  <View style={s.insightIconWrap}>
                    <ChevronRight size={16} color={C.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.insightLabel}>Peak Spending Day</Text>
                    <Text style={s.insightValue}>
                      {insights.peakDay}s {'  '}
                      <Text style={[s.insightValue, { fontSize: 12, fontWeight: '600', color: C.onSurfaceVariant }]}>spend most on this day</Text>
                    </Text>
                  </View>
                </View>
              )}

              <View style={s.insightRow}>
                <View style={s.insightIconWrap}>
                  <SlidersHorizontal size={16} color={C.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.insightLabel}>Daily Average</Text>
                  <Text style={s.insightValue}>
                    <Text style={s.insightValueAccent}>{formatPHP(insights.avgDaily)}</Text>
                    {' / day this month'}
                  </Text>
                </View>
              </View>

              {insights.projected !== null && (
                <View style={[s.insightRow, s.insightRowLast]}>
                  <View style={s.insightIconWrap}>
                    <TrendingUp size={16} color={C.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.insightLabel}>Projected Month-End</Text>
                    <Text style={s.insightValue}>
                      <Text style={s.insightValueAccent}>{formatPHP(insights.projected)}</Text>
                      {' total expenses'}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          ) : null}

          {/* Recent Ledger */}
          <View style={s.recentHeader}>
            <View>
              <Text style={s.sectionTitle}>Recent Ledger</Text>
              <Text style={s.sectionSub}>Real-time spending updates</Text>
            </View>
            <Pressable>
              <Text style={s.viewAll}>View All History</Text>
            </Pressable>
          </View>

          <View style={s.card}>
            {recentTxs.length === 0 ? (
              <Text style={[s.txSub, { textAlign: "center", paddingVertical: 16 }]}>No transactions yet</Text>
            ) : (
              recentTxs.map((tx, i) => {
                const isIncome = tx.type === "income";
                const Icon = CATEGORY_ICON[tx.category] ?? Wallet;
                const catLabel = CAT_CONFIG[tx.category]?.label ?? tx.category.toUpperCase();
                return (
                  <View key={tx.id}>
                    <Pressable style={({ pressed }) => [s.txRow, pressed && s.txRowPressed]}>
                      <View style={[s.txIcon, isIncome && s.txIconIncome]}>
                        <Icon size={18} color={isIncome ? C.primary : C.onSurface} />
                      </View>
                      <View style={s.txInfo}>
                        <Text style={s.txName}>{tx.description || catLabel}</Text>
                        <Text style={s.txSub}>{tx.payment_method}</Text>
                      </View>
                      <View style={s.txRight}>
                        <Text style={[s.txAmount, isIncome && s.txAmountIncome]}>{formatPHP(tx.amount, true)}</Text>
                        <Text style={s.txTag}>{catLabel}</Text>
                      </View>
                    </Pressable>
                    {i < recentTxs.length - 1 && <View style={s.divider} />}
                  </View>
                );
              })
            )}
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        <BottomNav />

        <AddTransactionSheet
          visible={sheetVisible}
          onClose={() => setSheetVisible(false)}
          onAdd={(tx) => { insertTransaction(tx); load(); }}
        />

        <BudgetSetupSheet
          visible={budgetSheetVisible}
          onClose={() => setBudgetSheetVisible(false)}
          onSave={() => load()}
        />

        <DrawerMenu visible={drawerOpen} onClose={() => setDrawerOpen(false)} onDataCleared={load} />
      </SafeAreaView>
    </View>
  );
}

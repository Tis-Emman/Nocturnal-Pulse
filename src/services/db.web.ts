/**
 * Web fallback — uses localStorage instead of expo-sqlite.
 * Metro picks this file automatically on web platform.
 */

// ─── Types ────────────────────────────────────────────────────────────────────
export interface Transaction {
  id: number;
  type: 'expense' | 'income';
  amount: number;
  category: string;
  description: string;
  payment_method: string;
  date: string;
  created_at: number;
  is_recurring: number;
}

export interface TransactionInput {
  type: 'expense' | 'income';
  amount: number;
  category: string;
  description: string;
  paymentMethod: string;
  date?: string;
  isRecurring?: boolean;
}

export interface PaymentMethod {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  { id: '1', name: 'VISA 4242',  icon: 'credit-card', color: '#1a1f71' },
  { id: '2', name: 'AMEX Gold',  icon: 'credit-card', color: '#B8860B' },
  { id: '3', name: 'Main Vault', icon: 'landmark',    color: '#006a33' },
  { id: '4', name: 'GCash',      icon: 'smartphone',  color: '#007DFF' },
  { id: '5', name: 'Cash',       icon: 'banknote',    color: '#16a34a' },
];

export interface DailySummary {
  date: string;
  total_expense: number;
  total_income: number;
}

export interface WeeklySummary {
  weekStart: string;
  total_expense: number;
  total_income: number;
}

export interface Goal {
  id: number;
  title: string;
  icon_name: string;
  target: number;
  current: number;
  created_at: number;
}

export interface GoalInput {
  title: string;
  icon_name: string;
  target: number;
  current?: number;
}

// ─── Storage helpers ──────────────────────────────────────────────────────────
const TX_KEY     = 'np_transactions';
const BUDGET_KEY = 'np_budgets';
const GOAL_KEY   = 'np_goals';

function loadTx(): Transaction[] {
  try { const r = localStorage.getItem(TX_KEY); return r ? JSON.parse(r) : []; } catch { return []; }
}
function saveTx(rows: Transaction[]) { localStorage.setItem(TX_KEY, JSON.stringify(rows)); }
function nextTxId(rows: Transaction[]): number {
  return rows.length === 0 ? 1 : Math.max(...rows.map(r => r.id)) + 1;
}

function loadGoals(): Goal[] {
  try { const r = localStorage.getItem(GOAL_KEY); return r ? JSON.parse(r) : []; } catch { return []; }
}
function saveGoals(goals: Goal[]) { localStorage.setItem(GOAL_KEY, JSON.stringify(goals)); }
function nextGoalId(goals: Goal[]): number {
  return goals.length === 0 ? 1 : Math.max(...goals.map(g => g.id)) + 1;
}

function todayISO(): string { return new Date().toISOString().slice(0, 10); }
function monthPrefix(): string { return new Date().toISOString().slice(0, 7); }
function offsetDate(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// ─── Init / Seed ──────────────────────────────────────────────────────────────
export function initDb(): void {}

export function seedIfEmpty(): void {}

// ─── Transactions ─────────────────────────────────────────────────────────────
export function insertTransaction(input: TransactionInput): number {
  const rows = loadTx();
  const id   = nextTxId(rows);
  rows.unshift({
    id,
    type:           input.type,
    amount:         input.amount,
    category:       input.category,
    description:    input.description ?? '',
    payment_method: input.paymentMethod ?? '',
    date:           input.date ?? todayISO(),
    created_at:     Date.now(),
    is_recurring:   input.isRecurring ? 1 : 0,
  });
  saveTx(rows);
  return id;
}

export function updateTransaction(id: number, input: TransactionInput): void {
  const rows = loadTx();
  const idx  = rows.findIndex(r => r.id === id);
  if (idx === -1) return;
  rows[idx] = {
    ...rows[idx],
    type:           input.type,
    amount:         input.amount,
    category:       input.category,
    description:    input.description ?? '',
    payment_method: input.paymentMethod ?? '',
    date:           input.date ?? todayISO(),
    is_recurring:   input.isRecurring ? 1 : 0,
  };
  saveTx(rows);
}

export function getTransactions(filter?: 'expense' | 'income'): Transaction[] {
  const rows = loadTx();
  const filtered = filter ? rows.filter(r => r.type === filter) : rows;
  return filtered.sort((a, b) => b.date.localeCompare(a.date) || b.created_at - a.created_at);
}

export function searchTransactions(query: string): Transaction[] {
  const q = query.toLowerCase();
  return loadTx()
    .filter(r => r.description.toLowerCase().includes(q) || r.category.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date) || b.created_at - a.created_at);
}

export function deleteTransaction(id: number): void {
  saveTx(loadTx().filter(r => r.id !== id));
}

export function generateRecurringTransactions(): void {
  const rows = loadTx();
  const currentMonth = monthPrefix();
  const recurring = rows.filter(r => r.is_recurring === 1);
  const seen = new Set<string>();

  for (const tx of recurring) {
    const key = `${tx.type}:${tx.category}:${tx.amount}:${tx.payment_method}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const exists = rows.some(r =>
      r.type === tx.type && r.category === tx.category &&
      r.amount === tx.amount && r.date.startsWith(currentMonth) && r.is_recurring === 0
    );
    if (!exists) {
      rows.unshift({
        id: nextTxId(rows),
        type: tx.type, amount: tx.amount, category: tx.category,
        description: tx.description, payment_method: tx.payment_method,
        date: todayISO(), created_at: Date.now(), is_recurring: 0,
      });
    }
  }
  saveTx(rows);
}

// ─── Aggregates ───────────────────────────────────────────────────────────────
export function getTotalBalance(): number {
  return loadTx().reduce((sum, r) => sum + (r.type === 'income' ? r.amount : -r.amount), 0);
}

export function getMonthSummary(month?: string): { expense: number; income: number } {
  const prefix = month ?? monthPrefix();
  const rows   = loadTx().filter(r => r.date.startsWith(prefix));
  return {
    expense: rows.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0),
    income:  rows.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0),
  };
}

export function getCategoryTotals(month?: string): { category: string; total: number }[] {
  const prefix = month ?? monthPrefix();
  const rows   = loadTx().filter(r => r.type === 'expense' && r.date.startsWith(prefix));
  const map    = new Map<string, number>();
  for (const r of rows) map.set(r.category, (map.get(r.category) ?? 0) + r.amount);
  return Array.from(map.entries())
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
}

export function getDailyTotals(days = 7, month?: string): DailySummary[] {
  const rows = loadTx();
  if (month) {
    const [y, mo] = month.split('-').map(Number);
    const daysInMonth = new Date(y, mo, 0).getDate();
    const map = new Map<string, DailySummary>();
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${month}-${String(d).padStart(2, '0')}`;
      map.set(dateStr, { date: dateStr, total_expense: 0, total_income: 0 });
    }
    for (const r of rows.filter(r => r.date.startsWith(month))) {
      const e = map.get(r.date);
      if (!e) continue;
      if (r.type === 'expense') e.total_expense += r.amount;
      else e.total_income += r.amount;
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }
  const since = offsetDate(todayISO(), -(days - 1));
  const map = new Map<string, DailySummary>();
  for (let i = 0; i < days; i++) {
    const d = offsetDate(todayISO(), -(days - 1 - i));
    map.set(d, { date: d, total_expense: 0, total_income: 0 });
  }
  for (const r of rows.filter(r => r.date >= since)) {
    const e = map.get(r.date);
    if (!e) continue;
    if (r.type === 'expense') e.total_expense += r.amount;
    else e.total_income += r.amount;
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function getWeeklyTotals(weeks = 4): WeeklySummary[] {
  const today = todayISO();
  const rows  = loadTx();
  const results: WeeklySummary[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const weekEnd   = offsetDate(today, -i * 7);
    const weekStart = offsetDate(weekEnd, -6);
    const filtered  = rows.filter(r => r.date >= weekStart && r.date <= weekEnd);
    results.push({
      weekStart,
      total_expense: filtered.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0),
      total_income:  filtered.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0),
    });
  }
  return results;
}

// ─── Budgets ──────────────────────────────────────────────────────────────────
export function getBudgets(): Record<string, number> {
  try { const r = localStorage.getItem(BUDGET_KEY); return r ? JSON.parse(r) : {}; } catch { return {}; }
}
export function setBudget(category: string, amount: number): void {
  const b = getBudgets(); b[category] = amount;
  localStorage.setItem(BUDGET_KEY, JSON.stringify(b));
}

// ─── Goals ────────────────────────────────────────────────────────────────────
export function getGoals(): Goal[] {
  return loadGoals().sort((a, b) => a.created_at - b.created_at);
}
export function insertGoal(input: GoalInput): number {
  const goals = loadGoals();
  const id    = nextGoalId(goals);
  goals.push({ id, title: input.title, icon_name: input.icon_name, target: input.target, current: input.current ?? 0, created_at: Date.now() });
  saveGoals(goals);
  return id;
}
export function updateGoal(id: number, input: GoalInput): void {
  const goals = loadGoals();
  const idx   = goals.findIndex(g => g.id === id);
  if (idx === -1) return;
  goals[idx] = { ...goals[idx], title: input.title, icon_name: input.icon_name, target: input.target, current: input.current ?? goals[idx].current };
  saveGoals(goals);
}
export function deleteGoal(id: number): void {
  saveGoals(loadGoals().filter(g => g.id !== id));
}
export function clearAllData(): void {
  localStorage.removeItem(TX_KEY);
  localStorage.removeItem(GOAL_KEY);
  localStorage.removeItem(BUDGET_KEY);
}

export function addToGoal(id: number, amount: number): void {
  const goals = loadGoals();
  const g = goals.find(g => g.id === id);
  if (g) { g.current = Math.min(g.current + amount, g.target); saveGoals(goals); }
}

// ─── Settings ─────────────────────────────────────────────────────────────────
const SETTINGS_KEY = 'np_settings';

export function getSetting(key: string): string | null {
  try {
    const r = localStorage.getItem(SETTINGS_KEY);
    const obj = r ? JSON.parse(r) : {};
    return obj[key] ?? null;
  } catch { return null; }
}

export function setSetting(key: string, value: string): void {
  try {
    const r = localStorage.getItem(SETTINGS_KEY);
    const obj = r ? JSON.parse(r) : {};
    obj[key] = value;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(obj));
  } catch {}
}

export function getPaymentMethods(): PaymentMethod[] {
  const raw = getSetting('payment_methods');
  if (!raw) return [...DEFAULT_PAYMENT_METHODS];
  try { return JSON.parse(raw); } catch { return [...DEFAULT_PAYMENT_METHODS]; }
}

export function savePaymentMethods(methods: PaymentMethod[]): void {
  setSetting('payment_methods', JSON.stringify(methods));
}

export function getPaymentMethodTotals(month: string): { method: string; total: number }[] {
  const rows = loadTx().filter(t => t.type === 'expense' && t.date.startsWith(month));
  const map = new Map<string, number>();
  for (const t of rows) map.set(t.payment_method, (map.get(t.payment_method) ?? 0) + t.amount);
  return Array.from(map.entries())
    .map(([method, total]) => ({ method, total }))
    .sort((a, b) => b.total - a.total);
}

// ─── Analytics ────────────────────────────────────────────────────────────────

export function getBalanceHistory(months = 6): { month: string; balance: number }[] {
  const rows = loadTx();
  const today = new Date();
  const result: { month: string; balance: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const nextD = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const nextYm = `${nextD.getFullYear()}-${String(nextD.getMonth() + 1).padStart(2, '0')}`;
    const cutoff = `${nextYm}-01`;
    const balance = rows
      .filter(r => r.date < cutoff)
      .reduce((sum, r) => sum + (r.type === 'income' ? r.amount : -r.amount), 0);
    result.push({ month: ym, balance });
  }
  return result;
}

export function getRecurringTemplates(): Transaction[] {
  const seen = new Set<string>();
  const result: Transaction[] = [];
  const rows = loadTx()
    .filter(r => r.is_recurring === 1)
    .sort((a, b) => b.created_at - a.created_at);
  for (const tx of rows) {
    const key = `${tx.type}:${tx.category}:${tx.amount}:${tx.payment_method}`;
    if (!seen.has(key)) { seen.add(key); result.push(tx); }
  }
  return result;
}

export function stopRecurring(tx: Transaction): void {
  const rows = loadTx().map(r => {
    if (r.type === tx.type && r.category === tx.category &&
        r.amount === tx.amount && r.payment_method === tx.payment_method &&
        r.is_recurring === 1) {
      return { ...r, is_recurring: 0 as const };
    }
    return r;
  });
  saveTx(rows);
}

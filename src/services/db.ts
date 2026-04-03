import * as SQLite from 'expo-sqlite';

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
  is_recurring: number; // 0 | 1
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

// ─── DB instance ──────────────────────────────────────────────────────────────
let _db: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!_db) _db = SQLite.openDatabaseSync('nocturnal_pulse.db');
  return _db;
}

// ─── Init ─────────────────────────────────────────────────────────────────────
export function initDb(): void {
  const db = getDb();
  db.execSync(`
    CREATE TABLE IF NOT EXISTS transactions (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      type           TEXT    NOT NULL CHECK(type IN ('expense','income')),
      amount         REAL    NOT NULL,
      category       TEXT    NOT NULL,
      description    TEXT    DEFAULT '',
      payment_method TEXT    DEFAULT '',
      date           TEXT    NOT NULL,
      created_at     INTEGER NOT NULL,
      is_recurring   INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date DESC);
    CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);

    CREATE TABLE IF NOT EXISTS budgets (
      category TEXT PRIMARY KEY,
      amount   REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goals (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      title      TEXT    NOT NULL,
      icon_name  TEXT    NOT NULL DEFAULT 'target',
      target     REAL    NOT NULL,
      current    REAL    NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  // Migration: add is_recurring to existing tables that predate it
  try { db.execSync('ALTER TABLE transactions ADD COLUMN is_recurring INTEGER DEFAULT 0'); } catch {}
}

// ─── Seed ─────────────────────────────────────────────────────────────────────
export function seedIfEmpty(): void {}

// ─── Transactions ─────────────────────────────────────────────────────────────

export function insertTransaction(input: TransactionInput): number {
  const db   = getDb();
  const date = input.date ?? todayISO();
  const result = db.runSync(
    `INSERT INTO transactions (type, amount, category, description, payment_method, date, created_at, is_recurring)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [input.type, input.amount, input.category, input.description ?? '', input.paymentMethod ?? '',
     date, Date.now(), input.isRecurring ? 1 : 0]
  );
  return result.lastInsertRowId;
}

export function updateTransaction(id: number, input: TransactionInput): void {
  const db   = getDb();
  const date = input.date ?? todayISO();
  db.runSync(
    `UPDATE transactions
     SET type=?, amount=?, category=?, description=?, payment_method=?, date=?, is_recurring=?
     WHERE id=?`,
    [input.type, input.amount, input.category, input.description ?? '',
     input.paymentMethod ?? '', date, input.isRecurring ? 1 : 0, id]
  );
}

export function getTransactions(filter?: 'expense' | 'income'): Transaction[] {
  const db = getDb();
  if (filter) {
    return db.getAllSync<Transaction>(
      'SELECT * FROM transactions WHERE type=? ORDER BY date DESC, created_at DESC', [filter]
    );
  }
  return db.getAllSync<Transaction>(
    'SELECT * FROM transactions ORDER BY date DESC, created_at DESC'
  );
}

export function searchTransactions(query: string): Transaction[] {
  const q = `%${query.toLowerCase()}%`;
  return getDb().getAllSync<Transaction>(
    `SELECT * FROM transactions
     WHERE LOWER(description) LIKE ? OR LOWER(category) LIKE ?
     ORDER BY date DESC, created_at DESC`,
    [q, q]
  );
}

export function deleteTransaction(id: number): void {
  getDb().runSync('DELETE FROM transactions WHERE id=?', [id]);
}

/** Auto-generate recurring transactions for the current month if not already present. */
export function generateRecurringTransactions(): void {
  const db = getDb();
  const currentMonth = monthPrefix();
  const recurring = db.getAllSync<Transaction>(
    'SELECT * FROM transactions WHERE is_recurring=1 ORDER BY created_at DESC'
  );

  const seen = new Set<string>();
  for (const tx of recurring) {
    const key = `${tx.type}:${tx.category}:${tx.amount}:${tx.payment_method}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const exists = db.getFirstSync<{ n: number }>(
      `SELECT COUNT(*) as n FROM transactions
       WHERE type=? AND category=? AND amount=? AND date LIKE ? AND is_recurring=0`,
      [tx.type, tx.category, tx.amount, `${currentMonth}%`]
    );
    if (!exists || exists.n === 0) {
      db.runSync(
        `INSERT INTO transactions (type, amount, category, description, payment_method, date, created_at, is_recurring)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
        [tx.type, tx.amount, tx.category, tx.description, tx.payment_method, todayISO(), Date.now()]
      );
    }
  }
}

// ─── Aggregates ───────────────────────────────────────────────────────────────

export function getTotalBalance(): number {
  const row = getDb().getFirstSync<{ balance: number }>(
    `SELECT SUM(CASE WHEN type='income' THEN amount ELSE -amount END) as balance FROM transactions`
  );
  return row?.balance ?? 0;
}

export function getMonthSummary(month?: string): { expense: number; income: number } {
  const prefix = month ?? monthPrefix();
  const row = getDb().getFirstSync<{ expense: number; income: number }>(
    `SELECT
       SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) as expense,
       SUM(CASE WHEN type='income'  THEN amount ELSE 0 END) as income
     FROM transactions WHERE date LIKE ?`,
    [`${prefix}%`]
  );
  return { expense: row?.expense ?? 0, income: row?.income ?? 0 };
}

export function getCategoryTotals(month?: string): { category: string; total: number }[] {
  const prefix = month ?? monthPrefix();
  return getDb().getAllSync<{ category: string; total: number }>(
    `SELECT category, SUM(amount) as total
     FROM transactions WHERE type='expense' AND date LIKE ?
     GROUP BY category ORDER BY total DESC`,
    [`${prefix}%`]
  );
}

/** Daily totals for last N days, or all days in a specific month. */
export function getDailyTotals(days = 7, month?: string): DailySummary[] {
  const db = getDb();
  if (month) {
    const [y, mo] = month.split('-').map(Number);
    const daysInMonth = new Date(y, mo, 0).getDate();
    const skeleton: DailySummary[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      skeleton.push({ date: `${month}-${String(d).padStart(2, '0')}`, total_expense: 0, total_income: 0 });
    }
    const rows = db.getAllSync<DailySummary>(
      `SELECT date,
         SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) as total_expense,
         SUM(CASE WHEN type='income'  THEN amount ELSE 0 END) as total_income
       FROM transactions WHERE date LIKE ?
       GROUP BY date ORDER BY date ASC`,
      [`${month}%`]
    );
    const map = new Map(rows.map(r => [r.date, r]));
    return skeleton.map(d => map.get(d.date) ?? d);
  }
  const since = offsetDate(todayISO(), -(days - 1));
  return db.getAllSync<DailySummary>(
    `SELECT date,
       SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) as total_expense,
       SUM(CASE WHEN type='income'  THEN amount ELSE 0 END) as total_income
     FROM transactions WHERE date >= ?
     GROUP BY date ORDER BY date ASC`,
    [since]
  );
}

/** Weekly totals for last N weeks (one bar per week). */
export function getWeeklyTotals(weeks = 4): WeeklySummary[] {
  const db = getDb();
  const today = todayISO();
  const results: WeeklySummary[] = [];

  for (let i = weeks - 1; i >= 0; i--) {
    const weekEnd   = offsetDate(today, -i * 7);
    const weekStart = offsetDate(weekEnd, -6);
    const row = db.getFirstSync<{ exp: number; inc: number }>(
      `SELECT
         SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) as exp,
         SUM(CASE WHEN type='income'  THEN amount ELSE 0 END) as inc
       FROM transactions WHERE date >= ? AND date <= ?`,
      [weekStart, weekEnd]
    );
    results.push({ weekStart, total_expense: row?.exp ?? 0, total_income: row?.inc ?? 0 });
  }
  return results;
}

// ─── Budgets ──────────────────────────────────────────────────────────────────

export function getBudgets(): Record<string, number> {
  const rows = getDb().getAllSync<{ category: string; amount: number }>(
    'SELECT category, amount FROM budgets'
  );
  return Object.fromEntries(rows.map(r => [r.category, r.amount]));
}

export function setBudget(category: string, amount: number): void {
  getDb().runSync(
    'INSERT OR REPLACE INTO budgets (category, amount) VALUES (?, ?)', [category, amount]
  );
}

// ─── Goals ────────────────────────────────────────────────────────────────────

export function getGoals(): Goal[] {
  return getDb().getAllSync<Goal>('SELECT * FROM goals ORDER BY created_at ASC');
}

export function insertGoal(input: GoalInput): number {
  const result = getDb().runSync(
    `INSERT INTO goals (title, icon_name, target, current, created_at) VALUES (?, ?, ?, ?, ?)`,
    [input.title, input.icon_name, input.target, input.current ?? 0, Date.now()]
  );
  return result.lastInsertRowId;
}

export function updateGoal(id: number, input: GoalInput): void {
  getDb().runSync(
    `UPDATE goals SET title=?, icon_name=?, target=?, current=? WHERE id=?`,
    [input.title, input.icon_name, input.target, input.current ?? 0, id]
  );
}

export function deleteGoal(id: number): void {
  getDb().runSync('DELETE FROM goals WHERE id=?', [id]);
}

export function clearAllData(): void {
  getDb().execSync('DELETE FROM transactions; DELETE FROM goals; DELETE FROM budgets;');
}

export function addToGoal(id: number, amount: number): void {
  getDb().runSync(
    'UPDATE goals SET current = MIN(current + ?, target) WHERE id=?', [amount, id]
  );
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export function getSetting(key: string): string | null {
  const row = getDb().getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key=?', [key]);
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  getDb().runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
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
  return getDb().getAllSync<{ method: string; total: number }>(
    `SELECT payment_method as method, SUM(amount) as total
     FROM transactions WHERE type='expense' AND date LIKE ?
     GROUP BY payment_method ORDER BY total DESC`,
    [`${month}%`]
  );
}

// ─── Analytics ────────────────────────────────────────────────────────────────

/** Running net balance for each of the last N months (cumulative). */
export function getBalanceHistory(months = 6): { month: string; balance: number }[] {
  const db = getDb();
  const today = new Date();
  const result: { month: string; balance: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const nextD = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const nextYm = `${nextD.getFullYear()}-${String(nextD.getMonth() + 1).padStart(2, '0')}`;
    const row = db.getFirstSync<{ balance: number }>(
      `SELECT SUM(CASE WHEN type='income' THEN amount ELSE -amount END) as balance
       FROM transactions WHERE date < ?`,
      [`${nextYm}-01`]
    );
    result.push({ month: ym, balance: row?.balance ?? 0 });
  }
  return result;
}

/** Unique recurring transaction templates (one per type+category+amount+method key). */
export function getRecurringTemplates(): Transaction[] {
  const db = getDb();
  const seen = new Set<string>();
  const result: Transaction[] = [];
  const rows = db.getAllSync<Transaction>(
    'SELECT * FROM transactions WHERE is_recurring=1 ORDER BY created_at DESC'
  );
  for (const tx of rows) {
    const key = `${tx.type}:${tx.category}:${tx.amount}:${tx.payment_method}`;
    if (!seen.has(key)) { seen.add(key); result.push(tx); }
  }
  return result;
}

/** Mark all recurring transactions matching a template key as non-recurring. */
export function stopRecurring(tx: Transaction): void {
  getDb().runSync(
    `UPDATE transactions SET is_recurring=0
     WHERE type=? AND category=? AND amount=? AND payment_method=? AND is_recurring=1`,
    [tx.type, tx.category, tx.amount, tx.payment_method]
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthPrefix(): string {
  return new Date().toISOString().slice(0, 7);
}

function offsetDate(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

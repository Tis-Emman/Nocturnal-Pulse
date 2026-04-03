# Nocturnal Pulse

A personal budget tracking mobile app built with Expo and React Native. Tracks income, expenses, budgets, and savings goals — fully offline with local SQLite storage.

## Features

- **Transactions** — log income and expenses across 11 categories, search by description or category, filter by type, swipe to delete, edit in-place, pull-to-refresh
- **Budget tracking** — set monthly spending limits per category, view real-time progress against each budget
- **Savings goals** — create goals with custom icons and target amounts, contribute incrementally, track progress with donut charts
- **Analytics** — daily/weekly bar charts, monthly category breakdown, payment method distribution, running balance history
- **Recurring transactions** — mark any transaction as recurring and have it auto-generated each month
- **Payment methods** — manage custom cards/wallets (VISA, AMEX, GCash, Cash, etc.)
- **CSV export** — share transaction history as a CSV file via the native share sheet
- **Light/dark theme** — follows system appearance
- **Philippine Peso (₱)** — locale-aware formatting with `en-PH`

## Screens

| Route | Description |
|---|---|
| `/` | Transaction feed — search, filter, add, edit, delete |
| `/pulse` | Monthly budget overview with daily spending chart |
| `/vault` | Savings goals and balance history |
| `/charts` | Full analytics — daily, weekly, category, payment method |
| `/onboarding` | First-run setup |

## Tech Stack

- **Expo SDK 55** (canary) with Expo Router (file-based routing)
- **React Native 0.83** / **React 19**
- **expo-sqlite** — synchronous SQLite for offline-first data persistence
- **react-native-reanimated 4** + **react-native-gesture-handler** — animations and swipe gestures
- **react-native-svg** — custom charts (bar, line, donut, area)
- **lucide-react-native** — icons
- **TypeScript 5.9** with typed routes and React Compiler enabled

## Database Schema

Four tables managed by `src/services/db.ts`:

```
transactions  — id, type, amount, category, description, payment_method, date, created_at, is_recurring
budgets       — category (PK), amount
goals         — id, title, icon_name, target, current, created_at
settings      — key (PK), value  (stores payment methods JSON, etc.)
```

## Getting Started

```bash
npm install
npx expo start
```

Open in [Expo Go](https://expo.dev/go), an Android emulator, or an iOS simulator.

## Project Structure

```
src/
  app/          # Expo Router screens
  components/   # Reusable UI components and bottom sheets
  services/
    db.ts       # SQLite data layer (native)
    db.web.ts   # SQLite data layer (web)
  theme.ts      # Color tokens and useTheme hook
assets/
  images/       # App icon and splash assets
```

# 💰 Budget Buddy

A simple, self-contained personal budgeting tool. No accounts, no servers, no
build step — just open it in a browser. Your data stays on your device.

## Features

- **Monthly overview** — income, expenses, remaining balance, and savings rate
  at a glance, with a month navigator to review past or plan future months.
- **Transactions** — add income and expenses with description, category, amount,
  and date. Filter by type and delete entries.
- **Category budgets** — set a monthly budget per category and track progress
  with color-coded bars that turn red when you go over. Budgets carry forward to
  new months automatically.
- **Spending breakdown** — see where your money goes, sorted by amount with
  percentages.
- **Import / Export** — back up or move your data as a JSON file.
- **Local persistence** — everything is saved in your browser's `localStorage`.

## Usage

Open `index.html` in any modern web browser. That's it.

To serve it locally instead (optional):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Files

| File | Purpose |
|------|---------|
| `index.html` | App structure and markup |
| `styles.css` | Styling (dark theme, responsive) |
| `app.js`     | Application logic and state management |

## Data & privacy

All data is stored locally in your browser via `localStorage` under the key
`budget-buddy-v1`. Nothing is sent anywhere. Clearing your browser data or using
**Reset Month** will remove it, so use **Export JSON** to keep backups.

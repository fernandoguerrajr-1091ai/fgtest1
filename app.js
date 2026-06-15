/* Budget Buddy — a self-contained personal budgeting tool.
 * State is persisted in localStorage. No build step, no dependencies. */

(function () {
  "use strict";

  const STORAGE_KEY = "budget-buddy-v1";

  // Default categories with display colors. Budgets are stored per-month.
  const DEFAULT_CATEGORIES = [
    { name: "Housing", color: "#60a5fa", budget: 0 },
    { name: "Groceries", color: "#34d399", budget: 0 },
    { name: "Transport", color: "#fbbf24", budget: 0 },
    { name: "Utilities", color: "#a78bfa", budget: 0 },
    { name: "Dining", color: "#fb7185", budget: 0 },
    { name: "Entertainment", color: "#f472b6", budget: 0 },
    { name: "Health", color: "#22d3ee", budget: 0 },
    { name: "Other", color: "#94a3b8", budget: 0 },
  ];

  const INCOME_CATEGORIES = ["Salary", "Freelance", "Gift", "Investment", "Other"];

  // ---- State ----------------------------------------------------------------
  let state = load();
  // The month currently being viewed, formatted YYYY-MM.
  let viewMonth = monthKey(new Date());

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn("Could not load saved data:", e);
    }
    return { transactions: [], budgets: {} };
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Could not save data:", e);
    }
  }

  // ---- Helpers --------------------------------------------------------------
  function monthKey(date) {
    return date.toISOString().slice(0, 7); // YYYY-MM
  }

  function formatMonth(key) {
    const [y, m] = key.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  }

  function money(n) {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "USD",
    }).format(n || 0);
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // Returns the category config array for the viewed month, seeding defaults.
  function getBudgets() {
    if (!state.budgets[viewMonth]) {
      // Carry forward previous month's budgets if available, else defaults.
      const prevKeys = Object.keys(state.budgets).sort();
      const lastKey = prevKeys.filter((k) => k < viewMonth).pop();
      const seed = lastKey
        ? state.budgets[lastKey]
        : DEFAULT_CATEGORIES;
      state.budgets[viewMonth] = seed.map((c) => ({ ...c }));
      save();
    }
    return state.budgets[viewMonth];
  }

  function monthTransactions() {
    return state.transactions.filter((t) => t.date.startsWith(viewMonth));
  }

  // ---- DOM references -------------------------------------------------------
  const el = {
    currentMonth: document.getElementById("current-month"),
    prevMonth: document.getElementById("prev-month"),
    nextMonth: document.getElementById("next-month"),
    totalIncome: document.getElementById("total-income"),
    totalExpenses: document.getElementById("total-expenses"),
    balance: document.getElementById("balance"),
    savingsRate: document.getElementById("savings-rate"),
    form: document.getElementById("txn-form"),
    type: document.getElementById("txn-type"),
    desc: document.getElementById("txn-desc"),
    category: document.getElementById("txn-category"),
    amount: document.getElementById("txn-amount"),
    date: document.getElementById("txn-date"),
    budgetList: document.getElementById("budget-list"),
    addBudget: document.getElementById("add-budget"),
    catBreakdown: document.getElementById("category-breakdown"),
    txnList: document.getElementById("txn-list"),
    filterType: document.getElementById("filter-type"),
    exportBtn: document.getElementById("export-btn"),
    importInput: document.getElementById("import-input"),
    resetBtn: document.getElementById("reset-btn"),
  };

  // ---- Rendering ------------------------------------------------------------
  function render() {
    el.currentMonth.textContent = formatMonth(viewMonth);
    renderCategoryOptions();
    renderSummary();
    renderBudgets();
    renderBreakdown();
    renderTransactions();
  }

  function renderCategoryOptions() {
    const isIncome = el.type.value === "income";
    const cats = isIncome
      ? INCOME_CATEGORIES
      : getBudgets().map((c) => c.name);
    const prev = el.category.value;
    el.category.innerHTML = cats
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      .join("");
    if (cats.includes(prev)) el.category.value = prev;
  }

  function renderSummary() {
    const txns = monthTransactions();
    const income = sum(txns.filter((t) => t.type === "income"));
    const expenses = sum(txns.filter((t) => t.type === "expense"));
    const balance = income - expenses;
    const rate = income > 0 ? (balance / income) * 100 : 0;

    el.totalIncome.textContent = money(income);
    el.totalExpenses.textContent = money(expenses);
    el.balance.textContent = money(balance);
    el.balance.style.color = balance < 0 ? "var(--expense)" : "var(--primary)";
    el.savingsRate.textContent = `${rate.toFixed(0)}%`;
    el.savingsRate.style.color = rate < 0 ? "var(--expense)" : "var(--income)";
  }

  function renderBudgets() {
    const budgets = getBudgets();
    const txns = monthTransactions();

    el.budgetList.innerHTML = budgets
      .map((cat) => {
        const spent = sum(
          txns.filter((t) => t.type === "expense" && t.category === cat.name)
        );
        const hasBudget = cat.budget > 0;
        const pct = hasBudget ? Math.min((spent / cat.budget) * 100, 100) : 0;
        const over = hasBudget && spent > cat.budget;
        const barColor = over ? "var(--expense)" : cat.color;

        return `
          <div class="budget-row">
            <div class="budget-row-head">
              <span class="budget-name">
                <span class="budget-dot" style="background:${cat.color}"></span>
                ${escapeHtml(cat.name)}
              </span>
              <span class="budget-amounts">
                ${money(spent)} /
                <button class="budget-edit" data-cat="${escapeHtml(cat.name)}">
                  ${hasBudget ? money(cat.budget) : "set budget"}
                </button>
                ${over ? '<span class="over">over!</span>' : ""}
              </span>
            </div>
            <div class="progress">
              <div class="progress-bar" style="width:${pct}%;background:${barColor}"></div>
            </div>
          </div>`;
      })
      .join("");

    el.budgetList.querySelectorAll(".budget-edit").forEach((btn) => {
      btn.addEventListener("click", () => editBudget(btn.dataset.cat));
    });
  }

  function renderBreakdown() {
    const txns = monthTransactions().filter((t) => t.type === "expense");
    const total = sum(txns);

    if (total === 0) {
      el.catBreakdown.innerHTML =
        '<p class="empty">No expenses yet this month.</p>';
      return;
    }

    const budgets = getBudgets();
    const byCat = {};
    txns.forEach((t) => {
      byCat[t.category] = (byCat[t.category] || 0) + t.amount;
    });

    const rows = Object.entries(byCat)
      .sort((a, b) => b[1] - a[1])
      .map(([name, amount]) => {
        const cat = budgets.find((c) => c.name === name);
        const color = cat ? cat.color : "var(--muted)";
        const pct = (amount / total) * 100;
        return `
          <div class="cat-item">
            <div class="cat-item-head">
              <span class="budget-name">
                <span class="budget-dot" style="background:${color}"></span>
                ${escapeHtml(name)}
              </span>
              <span>${money(amount)} <span class="cat-pct">(${pct.toFixed(0)}%)</span></span>
            </div>
            <div class="progress">
              <div class="progress-bar" style="width:${pct}%;background:${color}"></div>
            </div>
          </div>`;
      });

    el.catBreakdown.innerHTML = rows.join("");
  }

  function renderTransactions() {
    const filter = el.filterType.value;
    let txns = monthTransactions();
    if (filter !== "all") txns = txns.filter((t) => t.type === filter);
    txns.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

    if (txns.length === 0) {
      el.txnList.innerHTML = '<li class="empty">No transactions yet.</li>';
      return;
    }

    el.txnList.innerHTML = txns
      .map((t) => {
        const sign = t.type === "income" ? "+" : "−";
        return `
          <li class="txn-item">
            <div class="txn-info">
              <span class="txn-desc">${escapeHtml(t.desc)}</span>
              <span class="txn-meta">${escapeHtml(t.category)} • ${t.date}</span>
            </div>
            <div class="txn-right">
              <span class="txn-amount ${t.type}">${sign}${money(t.amount)}</span>
              <button class="txn-delete" data-id="${t.id}" aria-label="Delete">×</button>
            </div>
          </li>`;
      })
      .join("");

    el.txnList.querySelectorAll(".txn-delete").forEach((btn) => {
      btn.addEventListener("click", () => deleteTransaction(btn.dataset.id));
    });
  }

  // ---- Actions --------------------------------------------------------------
  function addTransaction(e) {
    e.preventDefault();
    const txn = {
      id: uid(),
      type: el.type.value,
      desc: el.desc.value.trim(),
      category: el.category.value,
      amount: parseFloat(el.amount.value),
      date: el.date.value,
    };
    if (!txn.desc || !(txn.amount > 0) || !txn.date) return;

    state.transactions.push(txn);
    save();

    // Jump the view to the transaction's month so it's visible.
    viewMonth = txn.date.slice(0, 7);

    el.form.reset();
    el.date.value = todayStr();
    render();
  }

  function deleteTransaction(id) {
    state.transactions = state.transactions.filter((t) => t.id !== id);
    save();
    render();
  }

  function editBudget(name) {
    const budgets = getBudgets();
    const cat = budgets.find((c) => c.name === name);
    if (!cat) return;
    const input = prompt(`Monthly budget for ${name}:`, cat.budget || "");
    if (input === null) return;
    const value = parseFloat(input);
    cat.budget = isNaN(value) || value < 0 ? 0 : value;
    save();
    render();
  }

  function addBudgetCategory() {
    const name = prompt("New category name:");
    if (!name) return;
    const budgets = getBudgets();
    if (budgets.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      alert("That category already exists.");
      return;
    }
    const palette = ["#60a5fa", "#34d399", "#fbbf24", "#a78bfa", "#fb7185", "#22d3ee", "#f472b6"];
    budgets.push({
      name: name.trim(),
      color: palette[budgets.length % palette.length],
      budget: 0,
    });
    save();
    render();
  }

  function changeMonth(delta) {
    const [y, m] = viewMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    viewMonth = monthKey(d);
    render();
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "budget-buddy-data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data.transactions || !data.budgets) throw new Error("bad format");
        state = data;
        save();
        render();
        alert("Data imported successfully.");
      } catch (err) {
        alert("Could not import file: invalid format.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function resetMonth() {
    if (!confirm(`Delete all transactions for ${formatMonth(viewMonth)}?`)) return;
    state.transactions = state.transactions.filter(
      (t) => !t.date.startsWith(viewMonth)
    );
    save();
    render();
  }

  // ---- Utilities ------------------------------------------------------------
  function sum(txns) {
    return txns.reduce((acc, t) => acc + t.amount, 0);
  }

  function todayStr() {
    const d = new Date();
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  // ---- Wire up --------------------------------------------------------------
  el.form.addEventListener("submit", addTransaction);
  el.type.addEventListener("change", renderCategoryOptions);
  el.prevMonth.addEventListener("click", () => changeMonth(-1));
  el.nextMonth.addEventListener("click", () => changeMonth(1));
  el.addBudget.addEventListener("click", addBudgetCategory);
  el.filterType.addEventListener("change", renderTransactions);
  el.exportBtn.addEventListener("click", exportData);
  el.importInput.addEventListener("change", importData);
  el.resetBtn.addEventListener("click", resetMonth);

  el.date.value = todayStr();
  render();
})();

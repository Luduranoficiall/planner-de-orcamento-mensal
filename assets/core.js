(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PlannerOrcamento = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var CATEGORIES = [
    "Moradia", "Alimentação", "Transporte", "Contas e serviços", "Saúde",
    "Educação", "Lazer", "Compras", "Dívidas", "Reserva", "Outros"
  ];
  var MAX_CENTS = 10000000000; // R$ 100 milhões, teto de sanidade
  var STORAGE_KEY = "luduran.plannerOrcamentoMensal.v1";
  var PRICE = { brl: "a partir de R$ 67", usd: "a partir de US$ 14", eur: "a partir de € 12" };
  var WHATSAPP = "https://wa.me/5512996262600";

  function isMonth(value) {
    if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false;
    var year = Number(value.slice(0, 4));
    return year >= 2000 && year <= 2100;
  }

  function shiftMonth(month, delta) {
    if (!isMonth(month) || !Number.isInteger(delta)) return null;
    var total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + delta;
    var year = Math.floor(total / 12);
    var m = total - year * 12 + 1;
    var out = String(year).padStart(4, "0") + "-" + String(m).padStart(2, "0");
    return isMonth(out) ? out : null;
  }

  function isDateInMonth(date, month) {
    if (typeof date !== "string" || !isMonth(month) || date.slice(0, 7) !== month) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    var y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7)), d = Number(date.slice(8, 10));
    var dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  // Aceita 1234.56, 1234,56 e 1.234,56. Retorna centavos inteiros ou null.
  function parseMoney(value) {
    if (typeof value === "number") {
      if (!Number.isFinite(value)) return null;
      value = String(value);
    }
    if (typeof value !== "string") return null;
    var s = value.trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
    if (!s || /^-/.test(s)) return null;
    if (s.indexOf(",") !== -1) {
      if (!/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(s) && !/^\d+,\d{1,2}$/.test(s)) return null;
      s = s.replace(/\./g, "").replace(",", ".");
    } else if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    var parts = s.split(".");
    var cents = Number(parts[0]) * 100 + Number((parts[1] || "").padEnd(2, "0"));
    return Number.isSafeInteger(cents) && cents <= MAX_CENTS ? cents : null;
  }

  function formatMoney(cents) {
    var negative = cents < 0;
    var abs = Math.abs(Math.round(cents));
    var reais = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (negative ? "-R$ " : "R$ ") + reais + "," + String(abs % 100).padStart(2, "0");
  }

  function emptyMonth() { return { incomeCents: 0, limits: {}, entries: [] }; }
  function emptyState() { return { version: 1, months: {} }; }

  function getMonth(state, month) {
    if (!isMonth(month)) return emptyMonth();
    if (!state.months[month]) state.months[month] = emptyMonth();
    return state.months[month];
  }

  function validateEntry(input, month) {
    var errors = [];
    var description = typeof input.description === "string" ? input.description.trim().replace(/\s+/g, " ") : "";
    if (description.length < 2 || description.length > 80) errors.push("A descrição precisa ter de 2 a 80 caracteres.");
    if (CATEGORIES.indexOf(input.category) === -1) errors.push("Escolha uma categoria válida.");
    var cents = typeof input.amountCents === "number" ? input.amountCents : parseMoney(input.amount);
    if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_CENTS) errors.push("Informe um valor realizado maior que zero.");
    if (!isDateInMonth(input.date, month)) errors.push("A data precisa existir e ficar dentro do mês selecionado.");
    return { ok: errors.length === 0, errors: errors,
      entry: errors.length ? null : { description: description, category: input.category, amountCents: cents, date: input.date } };
  }

  function validateAmount(value, label) {
    var cents = typeof value === "number" && Number.isSafeInteger(value) ? value : parseMoney(value);
    if (cents === null || cents < 0 || cents > MAX_CENTS) {
      return { ok: false, errors: [label + " precisa ser um valor de zero em diante."], cents: null };
    }
    return { ok: true, errors: [], cents: cents };
  }

  function summarize(monthData) {
    var data = monthData || emptyMonth();
    var rows = CATEGORIES.map(function (category) {
      var planned = data.limits[category] || 0;
      var actual = data.entries.filter(function (e) { return e.category === category; })
        .reduce(function (sum, e) { return sum + e.amountCents; }, 0);
      var difference = planned - actual;
      var percent = planned > 0 ? Math.round(actual / planned * 1000) / 10 : (actual > 0 ? null : 0);
      var status = actual > planned && (planned > 0 || actual > 0) ? "estourado"
        : planned > 0 && actual >= planned * 0.8 && actual > 0 ? "atenção"
        : planned === 0 && actual === 0 ? "sem teto" : "dentro do teto";
      // Gasto sem teto definido também merece alerta, com nome próprio.
      if (planned === 0 && actual > 0) status = "sem teto com gasto";
      return { category: category, plannedCents: planned, actualCents: actual,
        differenceCents: difference, percent: percent, status: status,
        overCents: Math.max(0, actual - planned) };
    });
    var plannedTotal = rows.reduce(function (s, r) { return s + r.plannedCents; }, 0);
    var actualTotal = rows.reduce(function (s, r) { return s + r.actualCents; }, 0);
    var income = data.incomeCents || 0;
    return {
      rows: rows,
      incomeCents: income,
      plannedCents: plannedTotal,
      actualCents: actualTotal,
      plannedDifferenceCents: plannedTotal - actualTotal,
      balanceCents: income - actualTotal,
      plannedBalanceCents: income - plannedTotal,
      incomeUsedPercent: income > 0 ? Math.round(actualTotal / income * 1000) / 10 : null,
      overLimit: rows.filter(function (r) { return r.status === "estourado"; }),
      warnings: rows.filter(function (r) { return r.status === "atenção" || r.status === "sem teto com gasto"; }),
      planExceedsIncome: income > 0 && plannedTotal > income
    };
  }

  function copyPreviousPlan(state, month) {
    var previousKey = shiftMonth(month, -1);
    if (!previousKey || !state.months[previousKey]) return { ok: false, reason: "sem mês anterior" };
    var previous = state.months[previousKey];
    if (!previous.incomeCents && Object.keys(previous.limits).length === 0) {
      return { ok: false, reason: "mês anterior sem planejamento" };
    }
    var target = getMonth(state, month);
    target.incomeCents = previous.incomeCents;
    target.limits = Object.assign({}, previous.limits);
    return { ok: true, from: previousKey, keptEntries: target.entries.length };
  }

  function sanitizeState(raw) {
    var state = emptyState();
    if (!raw || typeof raw !== "object" || !raw.months || typeof raw.months !== "object") return state;
    Object.keys(raw.months).forEach(function (month) {
      if (!isMonth(month)) return;
      var source = raw.months[month];
      if (!source || typeof source !== "object") return;
      var clean = emptyMonth();
      if (Number.isSafeInteger(source.incomeCents) && source.incomeCents >= 0 && source.incomeCents <= MAX_CENTS) {
        clean.incomeCents = source.incomeCents;
      }
      if (source.limits && typeof source.limits === "object") {
        CATEGORIES.forEach(function (category) {
          var value = source.limits[category];
          if (Number.isSafeInteger(value) && value > 0 && value <= MAX_CENTS) clean.limits[category] = value;
        });
      }
      if (Array.isArray(source.entries)) {
        source.entries.slice(0, 5000).forEach(function (item, index) {
          if (!item || typeof item !== "object") return;
          var checked = validateEntry(item, month);
          if (!checked.ok) return;
          var id = typeof item.id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(item.id) ? item.id : "recuperado-" + month + "-" + index;
          clean.entries.push(Object.assign({ id: id }, checked.entry));
        });
      }
      state.months[month] = clean;
    });
    return state;
  }

  function loadState(storage) {
    try {
      var raw = storage.getItem(STORAGE_KEY);
      return raw ? sanitizeState(JSON.parse(raw)) : emptyState();
    } catch (error) { return emptyState(); }
  }

  function saveState(storage, state) {
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitizeState(state)));
  }

  function csvCell(value) {
    var s = String(value);
    // Protege planilhas contra fórmula escondida em texto digitado.
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function decimal(cents) {
    var sign = cents < 0 ? "-" : "";
    var abs = Math.abs(cents);
    return sign + Math.floor(abs / 100) + "," + String(abs % 100).padStart(2, "0");
  }

  function buildCsv(month, monthData) {
    var summary = summarize(monthData);
    var lines = [
      ["Planner de Orçamento Mensal", "Luduranoficiall", month].map(csvCell).join(";"),
      ["Renda do mês", decimal(summary.incomeCents)].map(csvCell).join(";"),
      ["Total planejado", decimal(summary.plannedCents)].map(csvCell).join(";"),
      ["Total realizado", decimal(summary.actualCents)].map(csvCell).join(";"),
      ["Sobra ou falta sobre a renda", decimal(summary.balanceCents)].map(csvCell).join(";"),
      "",
      ["Categoria", "Planejado", "Realizado", "Diferença", "Situação"].map(csvCell).join(";")
    ];
    summary.rows.forEach(function (r) {
      lines.push([r.category, decimal(r.plannedCents), decimal(r.actualCents), decimal(r.differenceCents), r.status].map(csvCell).join(";"));
    });
    lines.push("", ["Data", "Descrição", "Categoria", "Valor realizado"].map(csvCell).join(";"));
    (monthData.entries || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); })
      .forEach(function (e) {
        lines.push([e.date, e.description, e.category, decimal(e.amountCents)].map(csvCell).join(";"));
      });
    return lines.join("\r\n") + "\r\n";
  }

  return { CATEGORIES: CATEGORIES, STORAGE_KEY: STORAGE_KEY, PRICE: PRICE, WHATSAPP: WHATSAPP,
    MAX_CENTS: MAX_CENTS, isMonth: isMonth, shiftMonth: shiftMonth, isDateInMonth: isDateInMonth,
    parseMoney: parseMoney, formatMoney: formatMoney, emptyMonth: emptyMonth, emptyState: emptyState,
    getMonth: getMonth, validateEntry: validateEntry, validateAmount: validateAmount,
    summarize: summarize, copyPreviousPlan: copyPreviousPlan, sanitizeState: sanitizeState,
    loadState: loadState, saveState: saveState, buildCsv: buildCsv };
});

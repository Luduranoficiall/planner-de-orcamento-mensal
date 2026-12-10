(function () {
  "use strict";
  var C = window.PlannerOrcamento;
  var $ = function (id) { return document.getElementById(id); };
  var state = C.loadState(window.localStorage);
  var now = new Date();
  var current = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  var monthNames = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];

  function el(tag, text, className) {
    var node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function message(text, ok) {
    var box = $("message"); box.textContent = text; box.className = "message " + (ok ? "ok" : "error");
  }
  function persist() {
    try { C.saveState(window.localStorage, state); return true; }
    catch (error) { message("O navegador não deixou salvar. Libere espaço ou baixe o CSV antes de fechar.", false); return false; }
  }
  function data() { return C.getMonth(state, current); }
  function monthLabel(month) { return monthNames[Number(month.slice(5, 7)) - 1] + " de " + month.slice(0, 4); }
  function inputMoney(cents) { return cents ? (Math.floor(cents / 100) + "," + String(cents % 100).padStart(2, "0")) : ""; }
  function makeId() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return "gasto-" + Date.now() + "-" + Math.floor(Math.random() * 1000000);
  }

  C.CATEGORIES.forEach(function (category) {
    [$("limitCategory"), $("category")].forEach(function (select) {
      var option = el("option", category); option.value = category; select.appendChild(option);
    });
  });

  function resetEntry() {
    $("entryForm").reset(); $("entryId").value = ""; $("entryTitle").textContent = "Lançar gasto realizado";
    $("entrySubmit").textContent = "Adicionar gasto"; $("cancelEdit").hidden = true;
    $("date").value = current === (now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0"))
      ? current + "-" + String(now.getDate()).padStart(2, "0") : current + "-01";
  }

  function card(label, cents, detail, tone) {
    var box = el("article", undefined, "card");
    box.appendChild(el("span", label));
    box.appendChild(el("strong", C.formatMoney(cents), tone || ""));
    box.appendChild(el("small", detail));
    return box;
  }

  function render() {
    var monthData = data(), s = C.summarize(monthData);
    $("month").value = current; $("monthLabel").textContent = monthLabel(current);
    $("income").value = inputMoney(monthData.incomeCents);
    var cards = $("cards"); cards.replaceChildren(
      card("Renda do mês", s.incomeCents, "Valor informado por você"),
      card("Total planejado", s.plannedCents, "Soma dos tetos das categorias"),
      card("Total realizado", s.actualCents, s.incomeUsedPercent === null ? "Informe a renda para ver o percentual" : String(s.incomeUsedPercent).replace(".", ",") + "% da renda já usado"),
      card(s.balanceCents >= 0 ? "Sobra sobre a renda" : "Falta sobre a renda", s.balanceCents, "Renda menos gastos realizados", s.balanceCents >= 0 ? "positive" : "negative"),
      card("Folga do planejamento", s.plannedDifferenceCents, "Planejado menos realizado", s.plannedDifferenceCents >= 0 ? "positive" : "negative")
    );

    var alerts = $("alerts"); alerts.replaceChildren();
    if (s.planExceedsIncome) {
      var planAlert = el("div", undefined, "alert amber");
      planAlert.appendChild(el("strong", "O plano já passa da renda."));
      planAlert.appendChild(el("p", "Os tetos somam " + C.formatMoney(s.plannedCents - s.incomeCents) + " acima da renda informada. Reduza algum teto antes de o mês apertar."));
      alerts.appendChild(planAlert);
    }
    s.overLimit.forEach(function (r) {
      var box = el("div", undefined, "alert red");
      box.appendChild(el("strong", "Teto estourado em " + r.category + "."));
      box.appendChild(el("p", "Você planejou " + C.formatMoney(r.plannedCents) + ", já realizou " + C.formatMoney(r.actualCents) + " e passou " + C.formatMoney(r.overCents) + " do limite."));
      alerts.appendChild(box);
    });
    s.warnings.forEach(function (r) {
      var box = el("div", undefined, "alert amber");
      box.appendChild(el("strong", r.status === "atenção" ? "Atenção em " + r.category + "." : "Gasto sem teto em " + r.category + "."));
      box.appendChild(el("p", r.status === "atenção"
        ? "A categoria já usou " + String(r.percent).replace(".", ",") + "% do teto."
        : "Há " + C.formatMoney(r.actualCents) + " realizado e nenhum teto definido para comparar."));
      alerts.appendChild(box);
    });

    var body = $("categoryRows"); body.replaceChildren();
    s.rows.forEach(function (r) {
      var tr = document.createElement("tr");
      [r.category, C.formatMoney(r.plannedCents), C.formatMoney(r.actualCents), C.formatMoney(r.differenceCents)]
        .forEach(function (value, i) { tr.appendChild(el("td", value, i === 3 && r.differenceCents < 0 ? "negative" : "")); });
      var usage = document.createElement("td");
      var meter = el("div", undefined, "meter" + (r.status === "estourado" ? " over" : r.status === "atenção" ? " warn" : ""));
      meter.setAttribute("role", "progressbar"); meter.setAttribute("aria-label", "Uso do teto de " + r.category);
      meter.setAttribute("aria-valuemin", "0"); meter.setAttribute("aria-valuemax", "100");
      var shown = r.percent === null ? 100 : Math.min(100, r.percent);
      meter.setAttribute("aria-valuenow", String(shown));
      var fill = document.createElement("i"); fill.style.width = shown + "%"; meter.appendChild(fill);
      usage.appendChild(meter);
      usage.appendChild(el("small", r.percent === null ? "sem teto" : String(r.percent).replace(".", ",") + "%"));
      tr.appendChild(usage);
      var status = document.createElement("td");
      status.appendChild(el("span", r.status, "badge " + (r.status === "estourado" ? "red" : r.status === "atenção" || r.status === "sem teto com gasto" ? "amber" : "green")));
      tr.appendChild(status); body.appendChild(tr);
    });
    var foot = $("categoryTotal"); foot.replaceChildren();
    var totalRow = document.createElement("tr");
    ["Total", C.formatMoney(s.plannedCents), C.formatMoney(s.actualCents), C.formatMoney(s.plannedDifferenceCents), "", s.balanceCents >= 0 ? "sobra " + C.formatMoney(s.balanceCents) : "falta " + C.formatMoney(-s.balanceCents)]
      .forEach(function (value) { totalRow.appendChild(el("td", value)); });
    foot.appendChild(totalRow);

    var entries = $("entries"); entries.replaceChildren();
    if (!monthData.entries.length) {
      entries.appendChild(el("p", "Nenhum gasto lançado neste mês. Defina a renda e os tetos, depois registre o primeiro gasto realizado para eu comparar o plano com a vida real."));
      return;
    }
    monthData.entries.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).forEach(function (entry) {
      var row = el("article", undefined, "entry");
      var time = el("time", entry.date.slice(8, 10) + "/" + entry.date.slice(5, 7) + "/" + entry.date.slice(0, 4));
      time.dateTime = entry.date; row.appendChild(time);
      var text = document.createElement("div");
      text.appendChild(el("strong", entry.description)); text.appendChild(el("small", entry.category));
      row.appendChild(text); row.appendChild(el("strong", C.formatMoney(entry.amountCents)));
      var actions = el("div", undefined, "entry-actions no-print");
      var edit = el("button", "Editar"); edit.type = "button"; edit.setAttribute("aria-label", "Editar " + entry.description);
      edit.addEventListener("click", function () {
        $("entryId").value = entry.id; $("description").value = entry.description; $("category").value = entry.category;
        $("amount").value = inputMoney(entry.amountCents); $("date").value = entry.date;
        $("entryTitle").textContent = "Editar gasto realizado"; $("entrySubmit").textContent = "Salvar alteração";
        $("cancelEdit").hidden = false; $("description").focus();
      });
      var remove = el("button", "Excluir", "danger"); remove.type = "button"; remove.setAttribute("aria-label", "Excluir " + entry.description);
      remove.addEventListener("click", function () {
        if (!window.confirm("Excluir este lançamento? Esta ação não tem desfazer.")) return;
        monthData.entries = monthData.entries.filter(function (item) { return item.id !== entry.id; });
        if (persist()) message("Lançamento excluído e comparativo recalculado.", true);
        render();
      });
      actions.append(edit, remove); row.appendChild(actions); entries.appendChild(row);
    });
  }

  function setMonth(month) {
    if (!C.isMonth(month)) { message("Escolha um mês válido entre 2000 e 2100.", false); render(); return; }
    current = month; resetEntry(); message("Mês de " + monthLabel(current) + " aberto.", true); render();
  }
  $("month").addEventListener("change", function (e) { setMonth(e.target.value); });
  $("prevMonth").addEventListener("click", function () { setMonth(C.shiftMonth(current, -1)); });
  $("nextMonth").addEventListener("click", function () { setMonth(C.shiftMonth(current, 1)); });

  $("incomeForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var checked = C.validateAmount($("income").value, "A renda");
    if (!checked.ok) return message(checked.errors[0], false);
    data().incomeCents = checked.cents;
    if (persist()) message("Renda de " + monthLabel(current) + " salva.", true);
    render();
  });

  $("copyPrevious").addEventListener("click", function () {
    var monthData = data();
    if ((monthData.incomeCents || Object.keys(monthData.limits).length) &&
        !window.confirm("Substituir a renda e os tetos deste mês pelos do mês anterior? Os gastos lançados ficam.")) return;
    var result = C.copyPreviousPlan(state, current);
    if (!result.ok) return message("Não encontrei planejamento no mês anterior para copiar.", false);
    if (persist()) message("Renda e tetos copiados de " + monthLabel(result.from) + ". Os gastos deste mês foram mantidos.", true);
    render();
  });

  $("limitForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var category = $("limitCategory").value;
    var checked = C.validateAmount($("limitAmount").value, "O teto");
    if (C.CATEGORIES.indexOf(category) === -1 || !checked.ok) return message(checked.errors[0] || "Escolha uma categoria válida.", false);
    if (checked.cents === 0) delete data().limits[category]; else data().limits[category] = checked.cents;
    if (persist()) message(checked.cents ? "Teto de " + category + " salvo." : "Teto de " + category + " removido.", true);
    $("limitAmount").value = ""; render();
  });

  $("entryForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var checked = C.validateEntry({ description: $("description").value, category: $("category").value,
      amount: $("amount").value, date: $("date").value }, current);
    if (!checked.ok) return message(checked.errors.join(" "), false);
    var id = $("entryId").value, monthData = data();
    if (id) {
      var index = monthData.entries.findIndex(function (item) { return item.id === id; });
      if (index === -1) return message("Este lançamento não existe mais neste mês.", false);
      monthData.entries[index] = Object.assign({ id: id }, checked.entry);
    } else monthData.entries.push(Object.assign({ id: makeId() }, checked.entry));
    if (persist()) message(id ? "Gasto atualizado." : "Gasto lançado e tetos conferidos.", true);
    resetEntry(); render();
  });
  $("cancelEdit").addEventListener("click", resetEntry);

  $("downloadCsv").addEventListener("click", function () {
    var blob = new Blob(["\ufeff" + C.buildCsv(current, data())], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = "planner-orcamento-" + current + ".csv"; link.click();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    message("CSV de " + monthLabel(current) + " gerado no seu aparelho.", true);
  });
  $("printPdf").addEventListener("click", function () { window.print(); });

  resetEntry(); render();
})();

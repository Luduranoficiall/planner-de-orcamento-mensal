"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const C = require("../assets/core.js");
let passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok " + passed + " " + name); }
function sample() {
  return { incomeCents: 450000,
    limits: { "Moradia": 150000, "Alimentação": 90000, "Lazer": 30000 },
    entries: [
      { id: "a", description: "Aluguel", category: "Moradia", amountCents: 140000, date: "2026-12-05" },
      { id: "b", description: "Mercado", category: "Alimentação", amountCents: 65000, date: "2026-12-08" },
      { id: "c", description: "Feira", category: "Alimentação", amountCents: 10000, date: "2026-12-09" },
      { id: "d", description: "Show", category: "Lazer", amountCents: 38000, date: "2026-12-10" }
    ] };
}

test("dinheiro brasileiro vira centavos exatos", () => {
  assert.equal(C.parseMoney("1.234,56"), 123456); assert.equal(C.parseMoney("1234.56"), 123456);
  assert.equal(C.parseMoney("R$ 67"), 6700); assert.equal(C.parseMoney("0,1"), 10);
});
test("dinheiro inválido e negativo são recusados", () => {
  ["", "-10", "1,234", "abc", "1.2.3", "999999999999"].forEach(v => assert.equal(C.parseMoney(v), null, v));
});
test("formatação em reais com sinal", () => {
  assert.equal(C.formatMoney(123456), "R$ 1.234,56"); assert.equal(C.formatMoney(-500), "-R$ 5,00");
});
test("meses válidos e limites de ano", () => {
  assert.ok(C.isMonth("2026-12")); assert.ok(!C.isMonth("2026-13")); assert.ok(!C.isMonth("1999-12"));
});
test("virada de ano nos dois sentidos", () => {
  assert.equal(C.shiftMonth("2026-12", 1), "2027-01"); assert.equal(C.shiftMonth("2027-01", -1), "2026-12");
});
test("data real dentro do mês, incluindo bissexto", () => {
  assert.ok(C.isDateInMonth("2028-02-29", "2028-02")); assert.ok(!C.isDateInMonth("2027-02-29", "2027-02"));
  assert.ok(!C.isDateInMonth("2026-11-30", "2026-12"));
});
test("planejado e realizado por categoria", () => {
  const r = C.summarize(sample()).rows.find(x => x.category === "Alimentação");
  assert.deepEqual([r.plannedCents, r.actualCents, r.differenceCents], [90000, 75000, 15000]);
});
test("totais, sobra e percentual da renda", () => {
  const s = C.summarize(sample());
  assert.equal(s.plannedCents, 270000); assert.equal(s.actualCents, 253000);
  assert.equal(s.balanceCents, 197000); assert.equal(s.plannedBalanceCents, 180000);
  assert.equal(s.incomeUsedPercent, 56.2);
});
test("teto estourado gera alerta com excesso", () => {
  const s = C.summarize(sample());
  assert.equal(s.overLimit.length, 1); assert.equal(s.overLimit[0].category, "Lazer");
  assert.equal(s.overLimit[0].overCents, 8000);
});
test("atenção começa em 80 por cento", () => {
  const d = sample(); d.entries = [{ id: "x", description: "Mercado", category: "Alimentação", amountCents: 72000, date: "2026-12-01" }];
  assert.equal(C.summarize(d).warnings[0].status, "atenção");
});
test("gasto sem teto não passa escondido", () => {
  const d = sample(); d.entries.push({ id: "e", description: "Remédio", category: "Saúde", amountCents: 5000, date: "2026-12-11" });
  assert.ok(C.summarize(d).warnings.some(r => r.category === "Saúde" && r.status === "sem teto com gasto"));
});
test("falta quando realizado passa da renda", () => {
  const d = sample(); d.incomeCents = 200000; assert.equal(C.summarize(d).balanceCents, -53000);
});
test("plano acima da renda é sinalizado", () => {
  const d = sample(); d.incomeCents = 250000; assert.ok(C.summarize(d).planExceedsIncome);
});
test("mês vazio não inventa percentual", () => {
  const s = C.summarize(C.emptyMonth()); assert.equal(s.incomeUsedPercent, null); assert.equal(s.actualCents, 0);
});
test("copiar mês anterior mantém gastos do mês atual", () => {
  const state = C.emptyState(); state.months["2026-11"] = sample();
  state.months["2026-12"] = { incomeCents: 1, limits: {}, entries: [sample().entries[0]] };
  const result = C.copyPreviousPlan(state, "2026-12");
  assert.ok(result.ok); assert.equal(state.months["2026-12"].incomeCents, 450000);
  assert.equal(state.months["2026-12"].limits["Lazer"], 30000);
  assert.equal(state.months["2026-12"].entries.length, 1);
});
test("copiar sem anterior falha sem quebrar", () => {
  assert.equal(C.copyPreviousPlan(C.emptyState(), "2026-12").ok, false);
});
test("validação completa do lançamento", () => {
  assert.ok(C.validateEntry({ description: " Mercado  grande ", category: "Alimentação", amount: "250,00", date: "2026-12-10" }, "2026-12").ok);
  assert.ok(!C.validateEntry({ description: "x", category: "Nada", amount: "0", date: "2026-11-10" }, "2026-12").ok);
});
test("renda e teto aceitam zero e recusam negativo", () => {
  assert.equal(C.validateAmount("0", "O teto").cents, 0); assert.ok(!C.validateAmount("-1", "A renda").ok);
});
test("persistência ida e volta", () => {
  const memory = {}; const storage = { getItem: k => memory[k] || null, setItem: (k, v) => { memory[k] = v; } };
  const state = C.emptyState(); state.months["2026-12"] = sample(); C.saveState(storage, state);
  assert.equal(C.loadState(storage).months["2026-12"].entries.length, 4);
});
test("dado corrompido é saneado", () => {
  const state = C.sanitizeState({ months: { "2026-99": sample(), "2026-12": { incomeCents: -5,
    limits: { "Lazer": 1000, "Inventada": 999 }, entries: [sample().entries[0], { description: "x" }] } } });
  assert.ok(!state.months["2026-99"]); assert.equal(state.months["2026-12"].incomeCents, 0);
  assert.equal(state.months["2026-12"].entries.length, 1); assert.ok(!state.months["2026-12"].limits.Inventada);
});
test("CSV brasileiro com resumo, categorias e lançamentos", () => {
  const csv = C.buildCsv("2026-12", sample());
  assert.ok(csv.includes('"Alimentação";"900,00";"750,00";"150,00"'));
  assert.ok(csv.includes('"2026-12-05";"Aluguel";"Moradia";"1400,00"'));
  assert.ok(csv.endsWith("\r\n"));
});
test("CSV neutraliza fórmula e aspas", () => {
  const d = sample(); d.entries = [{ id: "x", description: '=SOMA("a")', category: "Outros", amountCents: 100, date: "2026-12-01" }];
  assert.ok(C.buildCsv("2026-12", d).includes("\"'=SOMA(\"\"a\"\")\""));
});
test("preços oficiais do produto nas três moedas", () => {
  assert.deepEqual(C.PRICE, { brl: "a partir de R$ 67", usd: "a partir de US$ 14", eur: "a partir de € 12" });
});

const root = path.join(__dirname, "..");
const files = ["index.html", "README.md", "docs/arquitetura.md", "assets/core.js", "assets/app.js", "assets/styles.css"];
const content = Object.fromEntries(files.map(f => [f, fs.readFileSync(path.join(root, f), "utf8")]));
test("WhatsApp oficial e CNPJ na página", () => {
  assert.ok(content["index.html"].includes("https://wa.me/5512996262600"));
  assert.ok(content["index.html"].includes("65.222.435/0001-26")); assert.equal(C.WHATSAPP, "https://wa.me/5512996262600");
});
test("preço visível e sempre a partir de", () => {
  ["a partir de R$ 67", "a partir de US$ 14", "a partir de € 12"].forEach(p => assert.ok(content["index.html"].includes(p)));
});
test("CSP fechada, sem rede e sem script solto", () => {
  assert.ok(content["index.html"].includes("connect-src 'none'"));
  assert.ok(content["index.html"].includes("script-src 'self'"));
  assert.ok(!content["index.html"].includes("<script>"));
});
test("acessibilidade e impressão presentes", () => {
  assert.ok(content["index.html"].includes('aria-live="polite"'));
  assert.ok(content["assets/app.js"].includes('setAttribute("role", "progressbar")'));
  assert.ok(content["assets/styles.css"].includes("@media print"));
  assert.ok(content["assets/styles.css"].includes(":focus-visible"));
});
test("sem falsa criptografia e sem HTML injetado", () => {
  assert.ok(content["index.html"].includes("sem criptografia prometida"));
  assert.ok(!content["assets/app.js"].includes("innerHTML"));
});
test("zero travessões em todo o produto", () => {
  Object.entries(content).forEach(([file, text]) => assert.ok(!/[\u2014\u2013]/.test(text), file));
});
test("voz em primeira pessoa e marca correta", () => {
  assert.ok(content["index.html"].includes("Eu sou Lucas Duran"));
  assert.ok(content["index.html"].includes("Luduranoficiall"));
  assert.ok(!/\bnossa agência\b/i.test(Object.values(content).join("\n")));
});
console.log("\n" + passed + "/" + passed + " testes aprovados");

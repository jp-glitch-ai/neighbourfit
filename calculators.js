// Toronto / Ontario home buying calculators. All maths is in window.NFCalc so it can be tested.
// RATES: update here when governments change them. Sources are listed at the bottom of calculators.html.
(() => {
  const RATES = {
    // [upper limit of bracket, rate]. Homes with one or two single family residences.
    ontarioLTT: [[55000, .005], [250000, .01], [400000, .015], [2000000, .02], [Infinity, .025]],
    // City of Toronto MLTT, rates as of April 1, 2026 (toronto.ca).
    torontoLTT: [[55000, .005], [250000, .01], [400000, .015], [2000000, .02], [3000000, .025], [4000000, .044],
      [5000000, .0545], [10000000, .065], [20000000, .0755], [Infinity, .086]],
    ftbOntario: 4000, ftbToronto: 4475,           // maximum first-time buyer rebates
    torontoPropertyTax: { city: .00605295, education: .00153, building: .00009016 }, // 2026 residential, total 0.767311%
    cmhc: [[.10, .04], [.15, .031], [.20, .028]], // [down payment below, premium on the mortgage]
    cmhc30yr: .002, cmhcMaxPrice: 1500000, pstOnCmhc: .08,
    stressFloor: 5.25, gds: .39, tds: .44
  };

  const bracketTax = (price, table) => {
    let tax = 0, prev = 0;
    for (const [cap, rate] of table) { if (price > prev) tax += (Math.min(price, cap) - prev) * rate; prev = cap; }
    return tax;
  };
  function ltt(price, toronto, firstTime) {
    const on = bracketTax(price, RATES.ontarioLTT), to = toronto ? bracketTax(price, RATES.torontoLTT) : 0;
    const onR = firstTime ? Math.min(on, RATES.ftbOntario) : 0, toR = firstTime ? Math.min(to, RATES.ftbToronto) : 0;
    return { ontario: on, toronto: to, rebate: onR + toR, total: on + to - onR - toR };
  }
  const minDown = (price) => price >= 1500000 ? price * .2 : Math.min(price, 500000) * .05 + Math.max(0, price - 500000) * .1;
  function cmhc(price, down, years) {
    if (!(price > 0) || !(down >= 0)) return 0;
    const pct = down / price;
    if (pct >= .2 || price >= RATES.cmhcMaxPrice || down < minDown(price) - .5) return 0;
    const row = RATES.cmhc.find(([lim]) => pct < lim);
    return row ? (price - down) * (row[1] + (years > 25 ? RATES.cmhc30yr : 0)) : 0;
  }
  // Canadian fixed mortgages compound twice a year.
  const monthlyRate = (annualPct) => Math.pow(1 + annualPct / 200, 1 / 6) - 1;
  function payment(principal, annualPct, years) {
    const r = monthlyRate(annualPct), n = years * 12;
    if (!(n > 0) || !(principal > 0)) return 0;
    return r === 0 ? principal / n : principal * r / (1 - Math.pow(1 + r, -n));
  }
  function balance(principal, annualPct, years, monthsPaid) {
    const r = monthlyRate(annualPct), p = payment(principal, annualPct, years);
    if (monthsPaid >= years * 12 || !(principal > 0)) return 0;
    return r === 0 ? principal - p * monthsPaid : principal * Math.pow(1 + r, monthsPaid) - p * (Math.pow(1 + r, monthsPaid) - 1) / r;
  }
  function mortgage(price, down, ratePct, years) {
    const ins = cmhc(price, down, years), principal = Math.max(0, price - down + ins);
    return { insurance: ins, principal, monthly: payment(principal, ratePct, years), minDown: minDown(price) };
  }
  const propTaxRate = () => { const t = RATES.torontoPropertyTax; return t.city + t.education + t.building; };
  function affordability(income, debts, down, ratePct, years, heat) {
    const stress = Math.max(ratePct + 2, RATES.stressFloor), perDollar = payment(1, stress, years);
    let price = down;
    for (let i = 0; i < 40; i++) {                                    // property tax depends on price, so iterate
      const tax = price * propTaxRate() / 12;
      const pay = Math.min(income / 12 * RATES.gds - tax - heat, income / 12 * RATES.tds - tax - heat - debts);
      const loan = Math.max(0, pay / perDollar);                      // includes any financed insurance premium
      const prem = price > down ? cmhc(price, down, years) / (price - down) : 0;
      price = Math.max(down, loan / (1 + prem) + down);
    }
    if (down < minDown(price)) {                                      // down payment is the limit, not income
      let lo = 0, hi = price;
      for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (minDown(mid) <= down) lo = mid; else hi = mid; }
      price = lo;
    }
    return { price, stress, monthly: mortgage(price, Math.min(down, price), ratePct, years).monthly };
  }
  function closing(price, down, toronto, firstTime, years, extras) {
    const l = ltt(price, toronto, firstTime), pst = cmhc(price, down, years) * RATES.pstOnCmhc;
    return { ltt: l.total, pst, extras, total: l.total + pst + extras };
  }
  function rentVsBuy(price, down, ratePct, rent, yrs, growthPct, rentUpPct, investPct, toronto) {
    const m = mortgage(price, down, ratePct, 25), upfront = down + ltt(price, toronto, false).total + 2500 + cmhc(price, down, 25) * RATES.pstOnCmhc;
    let portfolio = upfront, value = price, r = rent;
    const mi = Math.pow(1 + investPct / 100, 1 / 12) - 1;
    for (let y = 0; y < yrs; y++) {
      const own = (y < 25 ? m.monthly : 0) + value * propTaxRate() / 12 + value * .01 / 12;   // payment + tax + 1%/yr upkeep
      for (let k = 0; k < 12; k++) portfolio = portfolio * (1 + mi) + (own - r);
      value *= 1 + growthPct / 100; r *= 1 + rentUpPct / 100;
    }
    const buy = value * .95 - Math.max(0, balance(m.principal, ratePct, 25, yrs * 12));       // 5% cost to sell
    return { buy, rent: portfolio, value };
  }
  window.NFCalc = { RATES, ltt, minDown, cmhc, payment, balance, mortgage, affordability, closing, rentVsBuy, propTaxRate };
  if (!document.getElementById("tabs")) return;   // loaded for its maths only (plan.html): no calculator UI on this page

  // ---------- UI ----------
  const $ = (s, el) => (el || document).querySelector(s);
  const cad = (n) => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-CA");
  const F = {
    price: ["Purchase price", 1150000, "$"], down: ["Down payment", 230000, "$"], rate: ["Interest rate (%)", 4.5, "", 0, 25], years: ["Amortization (years, 5 to 30)", 25, "", 5, 30],
    toronto: ["Home is in the City of Toronto", true, "check"], first: ["I am a first-time buyer", false, "check"],
    income: ["Household income, per year", 180000, "$"], debts: ["Monthly debt payments (car, loans, cards)", 500, "$"], heat: ["Heating, per month", 150, "$"],
    extras: ["Legal, title insurance, inspection, appraisal", 3500, "$"], assessed: ["MPAC assessed value", 800000, "$"],
    rent: ["Monthly rent today", 3500, "$"], yrs: ["Years you will stay (1 to 40)", 7, "", 1, 40], growth: ["Home price growth (% per year)", 3, "", -20, 20],
    rentUp: ["Rent increase (% per year)", 2.5, "", -20, 20], invest: ["Investment return (% per year)", 5, "", -20, 20]
  };
  const NEED_PRICE = { cap: "Enter a purchase price", big: "$0", rows: [], note: "Type the price of the home to see the numbers." };
  const LOW_DOWN = (v) => ({ cap: "Down payment too low", big: cad(minDown(v.price)), rows: [], note: "This is the minimum down payment for this price. At $1.5M and over the minimum is 20%." });
  const CALCS = [
    { id: "ltt", name: "Land transfer tax", f: ["price", "toronto", "first"], run: (v) => {
      if (!(v.price > 0)) return NEED_PRICE;
      const r = ltt(v.price, v.toronto, v.first);
      return { cap: "Land transfer tax to pay", big: cad(r.total), rows: [["Ontario land transfer tax", cad(r.ontario)], ["Toronto land transfer tax", cad(r.toronto)], ["First-time buyer rebates", cad(-r.rebate)]],
        note: "Toronto buyers pay both taxes. It is due on closing day and cannot be added to the mortgage." }; } },
    { id: "mortgage", name: "Mortgage payment", f: ["price", "down", "rate", "years"], run: (v) => {
      const m = mortgage(v.price, v.down, v.rate, v.years);
      if (!(v.price > 0)) return NEED_PRICE;
      if (v.down >= v.price) return { cap: "No mortgage needed", big: "$0", rows: [], note: "Your down payment covers the full price." };
      if (v.down < m.minDown - .5) return { cap: "Down payment too low", big: cad(m.minDown), rows: [], note: "This is the minimum down payment for this price. At $1.5M and over the minimum is 20%." };
      return { cap: "Monthly payment", big: cad(m.monthly), rows: [["Down payment", (v.down / v.price * 100).toFixed(1) + "%"], ["Mortgage default insurance (CMHC)", cad(m.insurance)], ["Total mortgage", cad(m.principal)], ["Interest over the first 5 years", cad(m.monthly * 60 - (m.principal - balance(m.principal, v.rate, v.years, 60)))]],
        note: "Under 20% down, default insurance is added to the mortgage. Insured mortgages are limited to homes under $1.5M." }; } },
    { id: "afford", name: "Affordability", f: ["income", "debts", "down", "rate", "years", "heat"], run: (v) => {
      const a = affordability(v.income, v.debts, v.down, v.rate, v.years, v.heat);
      return { cap: "Maximum purchase price", big: cad(a.price), rows: [["Monthly payment at your rate", cad(a.monthly)], ["Stress test rate used", a.stress.toFixed(2) + "%"], ["Housing costs limit (GDS)", "39% of income"], ["All debts limit (TDS)", "44% of income"]],
        note: "Lenders test you at your rate plus 2%, or 5.25%, whichever is higher. Uses the Toronto property tax rate. Your lender's number can differ." }; } },
    { id: "closing", name: "Closing costs", f: ["price", "down", "toronto", "first", "extras"], run: (v) => {
      if (!(v.price > 0)) return NEED_PRICE;
      if (v.down < v.price && v.down < minDown(v.price) - .5) return LOW_DOWN(v);
      const c = closing(v.price, v.down, v.toronto, v.first, 25, v.extras);
      return { cap: "Cash needed on closing, plus down payment", big: cad(c.total), rows: [["Land transfer tax", cad(c.ltt)], ["PST on mortgage insurance", cad(c.pst)], ["Legal, title, inspection, appraisal", cad(c.extras)], ["Down payment", cad(v.down)], ["Total cash to close", cad(c.total + v.down)]],
        note: "Budget a little more for adjustments, such as prepaid property tax and utilities." }; } },
    { id: "ptax", name: "Property tax", f: ["assessed"], run: (v) => {
      const t = RATES.torontoPropertyTax, total = v.assessed * propTaxRate();
      return { cap: "Toronto property tax, 2026", big: cad(total) + " / yr", rows: [["City tax", cad(v.assessed * t.city)], ["Education tax", cad(v.assessed * t.education)], ["City Building Fund", cad(v.assessed * t.building)], ["Per month", cad(total / 12)]],
        note: "Use the MPAC assessed value, not the price. MPAC values are based on 2016 and are often far below today's price. Ask Jason for a listing's actual tax bill." }; } },
    { id: "rvb", name: "Rent vs buy", f: ["price", "down", "rate", "rent", "yrs", "growth", "rentUp", "invest", "toronto"], run: (v) => {
      if (!(v.price > 0)) return NEED_PRICE;
      if (v.down < v.price && v.down < minDown(v.price) - .5) return LOW_DOWN(v);
      const r = rentVsBuy(v.price, Math.min(v.down, v.price), v.rate, v.rent, Math.round(v.yrs), v.growth, v.rentUp, v.invest, v.toronto), d = r.buy - r.rent;
      return { cap: d >= 0 ? "Buying leaves you ahead by" : "Renting leaves you ahead by", big: cad(Math.abs(d)), rows: [["Net worth if you buy", cad(r.buy)], ["Net worth if you rent and invest", cad(r.rent)], ["Home value at the end", cad(r.value)]],
        note: "The renter invests the down payment, closing costs and any monthly savings. The owner pays a 25-year mortgage, property tax, 1% yearly upkeep and 5% to sell. Small changes to growth or rent change the answer a lot." }; } }
  ];

  const vals = Object.fromEntries(Object.entries(F).map(([k, d]) => [k, d[1]]));   // shared, so a price typed once carries over
  const tabs = $("#tabs"), host = $("#calcs");
  tabs.innerHTML = CALCS.map((c) => `<button type="button" role="tab" data-id="${c.id}">${c.name}</button>`).join("");
  host.innerHTML = CALCS.map((c) => `<div class="tl-calc" id="c-${c.id}"><div><h2>${c.name}</h2>${c.f.map((k) => F[k][2] === "check"
    ? `<label class="check"><input type="checkbox" data-k="${k}" /> ${F[k][0]}</label>`
    : `<label>${F[k][0]}<input type="text" inputmode="decimal" data-k="${k}" data-m="${F[k][2] || ""}" /></label>`).join("")}</div>
    <div class="tl-out" aria-live="polite"></div></div>`).join("");

  // Maths always uses a value inside the field's limits; the field shows that value once you leave it.
  const lim = (k, v) => typeof v !== "number" ? v : Math.min(F[k][4] != null ? F[k][4] : 1e11, Math.max(F[k][3] != null ? F[k][3] : 0, v));
  const parse = (k, txt) => {
    let t = String(txt).trim();
    if (F[k][2] !== "$" && /^-?\d+,\d{1,2}$/.test(t)) t = t.replace(",", ".");          // "4,5" typed as a decimal
    const n = parseFloat(t.replace(/[^0-9.\-]/g, "").replace(/(?!^)-/g, ""));
    return Number.isFinite(n) ? n : 0;
  };
  const fmt = (k) => F[k][2] === "$" ? Math.round(vals[k]).toLocaleString("en-CA") : String(vals[k]);
  function render(c) {
    const el = $("#c-" + c.id);
    el.querySelectorAll("[data-k]").forEach((i) => { if (i.type === "checkbox") i.checked = vals[i.dataset.k]; else if (document.activeElement !== i) i.value = fmt(i.dataset.k); });
    const o = c.run(Object.fromEntries(Object.keys(vals).map((k) => [k, lim(k, vals[k])])));
    $(".tl-out", el).innerHTML = `<div class="cap">${o.cap}</div><div class="big">${o.big}</div><table>${o.rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join("")}</table><p class="note">${o.note}</p>`;
  }
  function show(id) {
    const c = CALCS.find((x) => x.id === id) || CALCS[0];
    tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", b.dataset.id === c.id));
    host.querySelectorAll(".tl-calc").forEach((d) => d.classList.toggle("on", d.id === "c-" + c.id));
    render(c); history.replaceState(null, "", "#" + c.id);
  }
  tabs.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) show(b.dataset.id); });
  host.addEventListener("input", (e) => {
    const i = e.target, k = i.dataset.k; if (!k) return;
    vals[k] = i.type === "checkbox" ? i.checked : parse(k, i.value);
    render(CALCS.find((c) => "c-" + c.id === i.closest(".tl-calc").id));
  });
  host.addEventListener("focusout", (e) => {
    const i = e.target, k = i.dataset && i.dataset.k; if (!k || i.type === "checkbox") return;
    vals[k] = lim(k, vals[k]); i.value = fmt(k);
    render(CALCS.find((c) => "c-" + c.id === i.closest(".tl-calc").id));
  });
  show(location.hash.slice(1));
})();

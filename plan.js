// "Build my plan": a visitor picks where they are now, sets a few numbers and gets a personal path.
// All money maths comes from calculators.js (window.NFCalc). This file only adds, subtracts and divides.
// Console: NFPlan.build("firstbuyer", { price: 700000 }) returns { headline, stages } and is pure.
(() => {
  "use strict";
  const C = window.CONFIG || {}, H = window.NEIGHBOURHOODS || [], K = window.NFCalc;
  const STORE = "nf_plan_v1";
  const TRACK = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid"];
  // Same defaults the calculators page uses (calculators.js F.extras and F.heat, rentVsBuy 5% to sell, 1% upkeep).
  const EXTRAS = 3500, HEAT = 150, SELL = 0.05, UPKEEP = 0.01;

  // ---------- formatting (pure) ----------
  const cad = (n) => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-CA");
  const pct = (r) => +(r * 100).toFixed(6) + "%";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function duration(m) {
    if (!(m > 0)) return "Ready now";
    if (!Number.isFinite(m)) return "Add a monthly saving";
    const y = Math.floor(m / 12), r = m % 12;
    if (!y) return m + (m === 1 ? " month" : " months");
    return y + (y === 1 ? " year" : " years") + (r ? " " + r + (r === 1 ? " month" : " months") : "");
  }
  const monthsTo = (gap, perMonth) => gap <= 0 ? 0 : perMonth > 0 ? Math.ceil(gap / perMonth) : Infinity;

  // ---------- inputs ----------
  const RATE = { label: "Assumed mortgage rate (for illustration)", min: 1, max: 10, step: 0.05, def: 4.5, unit: "%", hint: "Pick any rate. It is not a quote or today's rate." };
  const FIELDS = {
    rent: { label: "Monthly rent", min: 1000, max: 6000, step: 50, def: 2400, unit: "$", hint: "What you pay now, or plan to pay." },
    monthly: { label: "Monthly saving", min: 0, max: 6000, step: 50, def: 800, unit: "$", hint: "What you can put aside each month." },
    income: { label: "Household income, per year", min: 30000, max: 500000, step: 5000, def: 110000, unit: "$", hint: "Before tax. Include everyone on the mortgage." },
    debts: { label: "Monthly debt payments", min: 0, max: 4000, step: 50, def: 300, unit: "$", hint: "Car, student loan, credit cards." },
    saved: { label: "Saved so far", min: 0, max: 500000, step: 1000, def: 40000, unit: "$", hint: "Cash you can use for the down payment and closing." },
    price: { label: "Home price you have in mind", min: 300000, max: 3000000, step: 10000, def: 700000, unit: "$", hint: "Move it to see how the numbers change." },
    value: { label: "What your home may be worth", min: 300000, max: 5000000, step: 10000, def: 1100000, unit: "$", hint: "Your own guess is fine. Get an estimate in the plan." },
    owed: { label: "Mortgage left to pay", min: 0, max: 3000000, step: 5000, def: 450000, unit: "$", hint: "Check your last mortgage statement." },
    next: { label: "Price of your next home", min: 300000, max: 5000000, step: 10000, def: 1600000, unit: "$", hint: "The home you want to move to." },
    smaller: { label: "Price of your next home", min: 200000, max: 4000000, step: 10000, def: 800000, unit: "$", hint: "The smaller home you have in mind." },
    rentIn: { label: "Monthly rent you could ask", min: 1000, max: 8000, step: 50, def: 2800, unit: "$", hint: "What similar units rent for. Check it in the plan." },
    fees: { label: "Condo fees and other costs, per month", min: 0, max: 2500, step: 25, def: 500, unit: "$", hint: "Condo fees, insurance, utilities you pay." },
    yearsLeft: { label: "Years left on the mortgage", min: 1, max: 30, step: 1, def: 20, unit: "yr", hint: "Remaining amortization." },
    reno: { label: "Renovation budget", min: 5000, max: 500000, step: 5000, def: 80000, unit: "$", hint: "Add a cushion for surprises." },
    renoSaved: { label: "Saved for the renovation", min: 0, max: 500000, step: 1000, def: 20000, unit: "$", hint: "Cash you have set aside for it." },
    rate: RATE
  };
  const CHOICES = {
    toronto: { label: "Where is the home?", opts: [[true, "City of Toronto"], [false, "Elsewhere in Ontario"]], def: true },
    years: { label: "Amortization", opts: [[25, "25 years"], [30, "30 years"]], def: 25 },
    downPct: { label: "Down payment target", opts: [["min", "The minimum"], [10, "10%"], [20, "20%"]], def: "min" },
    investDown: { label: "Down payment", opts: [[20, "20%"], [25, "25%"], [35, "35%"]], def: 20 },
    buyLater: { label: "Thinking about buying one day?", opts: [[true, "Yes"], [false, "Not now"]], def: true },
    nextMove: { label: "After you sell, you want to", opts: [["buy", "Buy"], ["rent", "Rent"], ["unsure", "Not sure yet"]], def: "buy" }
  };
  const FACTOR_LABELS = { schools: "Schools", safety: "Safety", transit: "Transit", parks: "Parks", walk: "Walkable shops", nightlife: "Restaurants", quiet: "Quiet streets", family: "Family friendly" };

  // ---------- icons (inline SVG line icons) ----------
  const svg = (d) => `<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const ICONS = {
    sell: svg('<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1.2"/>'),
    firstbuyer: svg('<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r="1.2"/>'),
    moveup: svg('<path d="M3 21V11.5a1.5 1.5 0 0 1 .55-1.16l5.5-4.5a1.5 1.5 0 0 1 1.9 0l5.5 4.5A1.5 1.5 0 0 1 17 11.5V21z"/><path d="M8 21v-5h4v5"/><path d="M21 12V3"/><path d="m18 6 3-3 3 3" transform="translate(-1.5 0)"/>'),
    downsize: svg('<path d="M2 21V11.2a1.5 1.5 0 0 1 .56-1.17l5-4a1.5 1.5 0 0 1 1.88 0l5 4A1.5 1.5 0 0 1 15 11.2V21z" stroke-dasharray="2.4 2.6"/><path d="M11 21v-5.6a1 1 0 0 1 .4-.8l3.5-2.7a1 1 0 0 1 1.2 0l3.5 2.7a1 1 0 0 1 .4.8V21z"/><path d="M14.5 21v-3h2v3"/>'),
    invest: svg('<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 16.5 11 12l3 3 6-7"/><path d="M15.5 8H20v4.5"/>'),
    renovate: svg('<path d="m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9"/><path d="m18 15 4-4"/><path d="m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5"/>'),
    landlord: svg('<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>'),
    tenant: svg('<path d="M11 20H2"/><path d="M11 4.562v16.157a1 1 0 0 0 1.242.97L19 20V5.562a2 2 0 0 0-1.515-1.94l-4-1A2 2 0 0 0 11 4.561z"/><path d="M11 4H8a2 2 0 0 0-2 2v14"/><path d="M14 12h.01"/><path d="M22 20h-3"/>'),
    check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12 5 5L19 7"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>'
  };

  // ---------- personas ----------
  const PERSONAS = [
    { id: "tenant", card: "I'm looking to rent.", who: "You are looking for a place to rent.", goal: "A better place to live", fields: ["rent", "monthly", "rate"], choices: ["buyLater"] },
    { id: "firstbuyer", card: "I want to buy my first home.", who: "You rent and want to buy your first home.", goal: "Keys to your first home", fields: ["income", "debts", "saved", "monthly", "price", "rate"], choices: ["downPct", "years", "toronto"], defs: { monthly: 1200 } },
    { id: "moveup", card: "I own. I want to move up.", who: "You own and want a bigger home.", goal: "Your next home", fields: ["value", "owed", "next", "rate"], choices: ["years", "toronto"] },
    { id: "downsize", card: "I own. I want to downsize.", who: "You own and want a smaller home.", goal: "A home that fits your life now", fields: ["value", "owed", "smaller", "rate"], choices: ["toronto"] },
    { id: "sell", card: "I want to sell my property.", who: "You want to sell your home.", goal: "Sold, and on to your next move", fields: ["value", "owed"], choices: ["nextMove"] },
    { id: "landlord", card: "I have a place to rent out.", who: "You have a place to rent out.", goal: "A tenant in place", fields: ["value", "rentIn", "owed", "yearsLeft", "fees", "rate"], choices: [], defs: { value: 750000, owed: 400000, rentIn: 2900, fees: 550 } },
    { id: "invest", card: "I want to invest.", who: "You want to buy a rental property.", goal: "Your rental property", fields: ["price", "rentIn", "fees", "rate"], choices: ["investDown", "years", "toronto"], defs: { price: 750000, rentIn: 3000, fees: 550 } },
    { id: "renovate", card: "I want to renovate.", who: "You want to renovate your home.", goal: "Your home, renovated", fields: ["value", "owed", "reno", "renoSaved", "monthly", "rate"], choices: [], defs: { monthly: 1000 } }
  ];
  const byId = (id) => PERSONAS.find((p) => p.id === id);

  // Clamp every number to its slider range and every choice to its options. Pure.
  function sanitize(p, raw) {
    const v = {};
    p.fields.forEach((k) => {
      const f = FIELDS[k], n = Number(raw && raw[k]), def = p.defs && p.defs[k] != null ? p.defs[k] : f.def;
      v[k] = Number.isFinite(n) && raw[k] !== "" && raw[k] !== null && raw[k] !== undefined ? Math.min(f.max, Math.max(f.min, n)) : def;
    });
    p.choices.forEach((k) => {
      const c = CHOICES[k], x = raw && raw[k];
      v[k] = c.opts.some((o) => o[0] === x) ? x : c.def;
    });
    return v;
  }
  function defaults(p) { return sanitize(p, {}); }

  // ---------- links ("goodies") ----------
  const GOV = {
    fhsa: ["https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/first-home-savings-account.html", "First Home Savings Account, on canada.ca"],
    hbp: ["https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/rrsps-related-plans/what-home-buyers-plan.html", "Home Buyers' Plan, on canada.ca"],
    lttRefund: ["https://www.ontario.ca/document/land-transfer-tax/land-transfer-tax-refunds-first-time-homebuyers", "Land transfer tax refunds, on ontario.ca"],
    renting: ["https://www.ontario.ca/page/renting-ontario-your-rights", "Renting in Ontario: your rights, on ontario.ca"],
    lease: ["https://www.ontario.ca/page/guide-ontarios-standard-lease", "Guide to the standard lease, on ontario.ca"],
    permits: ["https://www.toronto.ca/services-payments/building-construction/", "Building permits, on toronto.ca"]
  };
  function linkKit(ctx) {
    const site = String(ctx.site || "https://homeistoronto.ca").replace(/\/+$/, "");
    const pri = (ctx.priorities || []).slice(0, 3), hood = ctx.hood;
    const q = new URLSearchParams();
    if (pri.length) q.set("priorities", pri.join(","));
    if (hood) q.set("hood", String(hood.id));
    const qs = q.toString() ? "?" + q.toString() : "";
    return {
      quiz: { label: "Take the neighbourhood quiz", href: "./" + qs },
      map: { label: "Open the neighbourhood map", href: "explore.html" + qs },
      listings: { label: "Get new MLS® listings by email", href: "listings.html" + (hood ? "?area=" + encodeURIComponent(hood.name) : "") },
      calc: (id, label) => ({ label, href: "calculators.html#" + id }),
      site: (path, label) => ({ label, href: site + path, top: true }),
      gov: (key) => ({ label: GOV[key][1], href: GOV[key][0], ext: true })
    };
  }
  const st = (id, title, text, link) => ({ id, title, text, link });

  // ---------- the plan for each persona (pure) ----------
  const PLANS = {
    tenant(v, L) {
      const carry = v.rent / K.payment(1, v.rate, 25);
      return {
        headline: [
          { id: "rentYear", label: "Rent per year", value: v.rent * 12, text: cad(v.rent * 12), note: "Your monthly rent times 12." },
          { id: "saved12", label: "Saved in 12 months", value: v.monthly * 12, text: cad(v.monthly * 12), note: "At " + cad(v.monthly) + " a month. Before any interest." },
          { id: "carry", label: "Mortgage your rent could pay off", value: carry, text: cad(carry), note: "A loan whose payment equals your rent, over 25 years at " + v.rate + "%. Before property tax and upkeep. For illustration." }
        ],
        stages: [
          st("rights", "Know your rights", "Learn the rules on rent, deposits and repairs before you sign.", L.gov("renting")),
          st("areas", "Pick your neighbourhoods", "Choose two or three areas that fit your commute and your life.", L.quiz),
          st("map", "Compare areas on the map", "See transit, parks and shops near each area.", L.map),
          st("search", "Start your search", "See rentals and ask Jason to help you find one.", L.site("/rent/", "See rentals with Jason")),
          st("lease", "Read the standard lease", "Most Ontario homes use the standard lease form, so read it before you sign.", L.gov("lease"))
        ].concat(v.buyLater ? [st("rvb", "Plan for buying one day", "See how renting and buying compare over the years.", L.calc("rvb", "Compare renting and buying"))] : [])
          .concat([st("move", "Move in", "Walk through the unit and take photos on day one.", L.site("/blog/", "Read moving tips on the blog"))])
      };
    },
    firstbuyer(v, L) {
      const price = v.price, minD = K.minDown(price);
      const down = v.downPct === "min" ? minD : Math.max(minD, price * v.downPct / 100);
      const c = K.closing(price, down, v.toronto, true, v.years, EXTRAS);
      const need = down + c.total, gap = Math.max(0, need - v.saved), months = monthsTo(gap, v.monthly);
      const m = K.mortgage(price, down, v.rate, v.years), a = K.affordability(v.income, v.debts, down, v.rate, v.years, HEAT);
      return {
        headline: [
          { id: "timeToDown", label: "Time to your down payment", value: months, text: duration(months),
            note: "Goal " + cad(need) + ": down payment " + cad(down) + " plus closing costs " + cad(c.total) + ". You have " + cad(v.saved) + " and save " + cad(v.monthly) + " a month." },
          { id: "cashToClose", label: "Cash needed to buy", value: need, text: cad(need), note: "Down payment, land transfer tax after first-time buyer rebates, PST on mortgage insurance, and " + cad(EXTRAS) + " for legal and inspection." },
          { id: "monthly", label: "Monthly mortgage payment", value: m.monthly, text: cad(m.monthly),
            note: "At " + v.rate + "% over " + v.years + " years, with " + cad(m.insurance) + " mortgage insurance added. On this income and down payment, lenders may approve up to about " + cad(a.price) + "." }
        ],
        stages: [
          st("rent", "Rent smart now", "Keep your rent steady so more of your pay goes to savings.", L.site("/rent/", "See rentals with Jason")),
          st("save", "Save your down payment", "A First Home Savings Account can help your savings grow tax-free.", L.gov("fhsa")),
          st("preapproval", "Get a pre-approval", "A lender checks your income and debts and tells you what you can borrow.", L.calc("afford", "Check what you can afford")),
          st("areas", "Pick your neighbourhoods", "Choose two or three areas that fit your life and your budget.", L.quiz),
          st("watch", "Watch new listings", "Get new homes that match, by email, as they come on the market.", L.listings),
          st("offer", "Make an offer", "Know your closing costs before you sign an offer.", L.calc("closing", "Estimate your closing costs")),
          st("closing", "Closing day", "First-time buyers may get some land transfer tax back, so check the rules.", L.gov("lttRefund"))
        ]
      };
    },
    moveup(v, L) {
      const equity = v.value * (1 - SELL) - v.owed, price = v.next;
      const lt = K.ltt(price, v.toronto, false).total;
      const down0 = Math.min(price, Math.max(0, equity - lt - EXTRAS));
      const c = K.closing(price, down0, v.toronto, false, v.years, EXTRAS);
      const down = Math.min(price, Math.max(0, equity - c.total)), m = K.mortgage(price, down, v.rate, v.years);
      const short = down < m.minDown - 0.5;
      return {
        headline: [
          { id: "equity", label: "Equity after you sell", value: equity, text: cad(equity), note: "Home value minus 5% selling costs, minus the mortgage left." },
          { id: "closing", label: "Closing costs on the next home", value: c.total, text: cad(c.total), note: "Land transfer tax, PST on any mortgage insurance, and " + cad(EXTRAS) + " for legal and inspection." },
          short
            ? { id: "monthly", label: "Monthly payment on the next home", value: null, text: "More down needed", note: "The minimum down payment at this price is " + cad(m.minDown) + ". Your equity after closing costs is " + cad(down) + "." }
            : { id: "monthly", label: "Monthly payment on the next home", value: m.monthly, text: cad(m.monthly), note: "With " + cad(down) + " down from your equity, at " + v.rate + "% over " + v.years + " years." }
        ],
        stages: [
          st("value", "Know your home's value", "Get a value estimate for the home you own now.", L.site("/home-value/", "Get a home value estimate")),
          st("market", "Check the market", "See what homes like yours sell for right now.", L.site("/market/", "See the Toronto market")),
          st("areas", "Pick your next neighbourhood", "Choose the areas that fit the next stage of your life.", L.quiz),
          st("schools", "Look at schools", "See the schools near each area you like.", L.site("/schools/", "Explore Toronto schools")),
          st("timing", "Plan your buy and sell dates", "Decide to buy first, sell first, or line up both dates.", L.site("/contact/", "Talk timing with Jason")),
          st("watch", "Watch new listings", "Get new homes that match, by email, as they come on the market.", L.listings),
          st("closing", "Closing day", "Know your land transfer tax and closing costs ahead of time.", L.calc("closing", "Estimate your closing costs"))
        ]
      };
    },
    downsize(v, L) {
      const equity = v.value * (1 - SELL) - v.owed, price = v.smaller;
      const lt = K.ltt(price, v.toronto, false).total;
      const down0 = Math.min(price, Math.max(0, equity - lt - EXTRAS));
      const c = K.closing(price, down0, v.toronto, false, 25, EXTRAS);
      const left = equity - c.total - price, down = Math.min(price, Math.max(0, equity - c.total));
      const m = K.mortgage(price, down, v.rate, 25), short = left < 0 && down < m.minDown - 0.5;
      return {
        headline: [
          { id: "equity", label: "Equity after you sell", value: equity, text: cad(equity), note: "Home value minus 5% selling costs, minus the mortgage left." },
          { id: "closing", label: "Closing costs on the next home", value: c.total, text: cad(c.total), note: "Land transfer tax, PST on any mortgage insurance, and " + cad(EXTRAS) + " for legal and inspection." },
          left >= 0
            ? { id: "left", label: "Cash left after you buy", value: left, text: cad(left), note: "Equity minus the next price and closing costs. Before moving costs." }
            : short
              ? { id: "left", label: "Mortgage on the next home", value: null, text: "More down needed", note: "The minimum down payment at this price is " + cad(m.minDown) + ". Your equity after closing costs is " + cad(down) + "." }
              : { id: "left", label: "Mortgage on the next home", value: m.principal, text: cad(m.principal), note: "About " + cad(m.monthly) + " a month at " + v.rate + "% over 25 years." }
        ],
        stages: [
          st("value", "Know your home's value", "Get a value estimate for the home you own now.", L.site("/home-value/", "Get a home value estimate")),
          st("areas", "Pick a neighbourhood that fits", "Choose an area with what you use every day close by.", L.quiz),
          st("map", "Compare areas on the map", "See transit, parks and shops near each area.", L.map),
          st("prep", "Get your home ready to sell", "Small repairs and a clear-out help buyers picture the home.", L.site("/blog/", "Read selling tips on the blog")),
          st("offmarket", "Ask about homes not yet listed", "Some sellers want a quiet sale before they list.", L.site("/off-market-deals/", "See off-market homes")),
          st("watch", "Watch new listings", "Get new homes that match, by email, as they come on the market.", L.listings),
          st("closing", "Closing day", "Know your land transfer tax ahead of time.", L.calc("ltt", "Estimate land transfer tax"))
        ]
      };
    },
    sell(v, L) {
      const costs = v.value * SELL, equity = v.value - costs - v.owed;
      const nextStage = v.nextMove === "buy" ? st("next", "Plan your next home", "Pick the areas you want to move to next.", L.quiz)
        : v.nextMove === "rent" ? st("next", "Plan your next home", "Line up a rental so your move is smooth.", L.site("/rent/", "See rentals with Jason"))
          : st("next", "Plan your next home", "See how renting and buying compare for you.", L.calc("rvb", "Compare renting and buying"));
      return {
        headline: [
          { id: "equity", label: "Equity after you sell", value: equity, text: cad(equity), note: "Home value minus selling costs, minus the mortgage left." },
          { id: "costs", label: "Selling costs", value: costs, text: cad(costs), note: "Assumed at 5% of the price, the same figure the rent vs buy calculator uses. Your costs can differ." },
          { id: "owed", label: "Mortgage to pay off", value: v.owed, text: cad(v.owed), note: "Ask your lender about any penalty for paying it off early." }
        ],
        stages: [
          st("value", "Know your home's value", "Get a value estimate for your home.", L.site("/home-value/", "Get a home value estimate")),
          st("market", "Check the market", "See what homes like yours sell for right now.", L.site("/market/", "See the Toronto market")),
          st("prep", "Get your home ready", "Small repairs and a deep clean help buyers see the home.", L.site("/blog/", "Read selling tips on the blog")),
          nextStage,
          st("list", "Pick your listing date", "Choose a date and a price plan with your agent.", L.site("/contact/", "Talk to Jason")),
          st("offers", "Review offers", "Compare price, conditions and closing dates side by side.", L.site("/blog/", "Read about offers on the blog")),
          st("closing", "Closing day", "Your lawyer pays off the mortgage and sends you the rest.", L.calc("ltt", "See the land transfer tax your buyer pays"))
        ]
      };
    },
    landlord(v, L) {
      const pay = K.payment(v.owed, v.rate, v.yearsLeft), tax = v.value * K.propTaxRate() / 12, upkeep = v.value * UPKEEP / 12;
      const flow = v.rentIn - pay - tax - v.fees - upkeep;
      return {
        headline: [
          { id: "flow", label: "Monthly cash flow", value: flow, text: cad(flow), note: "Rent minus mortgage, property tax, fees and upkeep of 1% of the value a year. Before income tax and empty months." },
          { id: "payment", label: "Monthly mortgage payment", value: pay, text: cad(pay), note: cad(v.owed) + " left over " + v.yearsLeft + " years at " + v.rate + "%." },
          { id: "tax", label: "Property tax per month", value: tax, text: cad(tax), note: "Toronto 2026 rate on the value you entered. Your real bill uses the MPAC assessed value." }
        ],
        stages: [
          st("rules", "Know the rules", "Learn what Ontario asks of landlords before you list.", L.gov("renting")),
          st("rent", "Set the rent", "Check what similar units rent for right now.", L.site("/rent/", "See Toronto rentals")),
          st("tax", "Check your property tax", "Use your MPAC value to see the real tax.", L.calc("ptax", "Open the property tax calculator")),
          st("prep", "Get the unit ready", "Clean, fix and take good photos of the unit.", L.site("/blog/", "Read landlord tips on the blog")),
          st("screen", "Find a tenant", "Check income and references, with the tenant's written consent.", L.site("/contact/", "Ask Jason to help find a tenant")),
          st("lease", "Sign the standard lease", "Most Ontario homes use the standard lease form.", L.gov("lease"))
        ]
      };
    },
    invest(v, L) {
      const down = v.price * v.investDown / 100, c = K.closing(v.price, down, v.toronto, false, v.years, EXTRAS);
      const m = K.mortgage(v.price, down, v.rate, v.years), tax = v.price * K.propTaxRate() / 12, upkeep = v.price * UPKEEP / 12;
      const flow = v.rentIn - m.monthly - tax - v.fees - upkeep;
      return {
        headline: [
          { id: "cashToClose", label: "Cash needed to buy", value: down + c.total, text: cad(down + c.total), note: "Down payment of " + cad(down) + " plus land transfer tax and " + cad(EXTRAS) + " for legal and inspection." },
          { id: "monthly", label: "Monthly mortgage payment", value: m.monthly, text: cad(m.monthly), note: "At " + v.rate + "% over " + v.years + " years." },
          { id: "flow", label: "Monthly cash flow", value: flow, text: cad(flow), note: "Rent minus mortgage, property tax, fees and upkeep of 1% of the price a year. Before income tax and empty months." }
        ],
        stages: [
          st("budget", "Set your budget", "Test a few prices and rates to find your range.", L.calc("mortgage", "Open the mortgage calculator")),
          st("preapproval", "Get a pre-approval", "A lender tells you what you can borrow for a rental.", L.calc("afford", "Check what you can afford")),
          st("areas", "Compare areas", "Look at transit, shops and parks, which tenants ask about.", L.map),
          st("numbers", "Run the numbers on each home", "Check rent, costs and cash flow before you offer.", L.site("/invest/", "See investing with Jason")),
          st("deals", "Ask about homes not yet listed", "Some sellers want a quiet sale before they list.", L.site("/off-market-deals/", "See off-market homes")),
          st("rules", "Know landlord rules", "Learn what Ontario asks of landlords.", L.gov("renting")),
          st("closing", "Closing day", "Know your land transfer tax and closing costs ahead of time.", L.calc("closing", "Estimate your closing costs"))
        ]
      };
    },
    renovate(v, L) {
      const gap = Math.max(0, v.reno - v.renoSaved), months = monthsTo(gap, v.monthly), pay = K.payment(gap, v.rate, 25), equity = v.value - v.owed;
      return {
        headline: [
          { id: "timeToSave", label: "Time to save for it", value: months, text: duration(months), note: cad(gap) + " still to save, at " + cad(v.monthly) + " a month. Before any interest." },
          { id: "borrow", label: "Payment if you borrow the rest", value: pay, text: cad(pay), note: cad(gap) + " over 25 years at " + v.rate + "%. For illustration." },
          { id: "equity", label: "Equity in your home today", value: equity, text: cad(equity), note: "Home value minus the mortgage left. Before selling costs." }
        ],
        stages: [
          st("value", "Know your home's value", "Start with what your home is worth today.", L.site("/home-value/", "Get a home value estimate")),
          st("market", "See what buyers pay for", "Check which updates homes like yours sell with.", L.site("/market/", "See the Toronto market")),
          st("permits", "Check permits", "Many projects need a City permit, so check first.", L.gov("permits")),
          st("money", "Plan the money", "Compare saving first with adding it to your mortgage.", L.calc("mortgage", "Open the mortgage calculator")),
          st("trades", "Find your trades", "Get two or three written quotes for the work.", L.site("/contact/", "Ask Jason for local names")),
          st("work", "Do the work", "Keep receipts and permits for the day you sell.", L.site("/blog/", "Read renovation tips on the blog"))
        ]
      };
    }
  };

  // build(persona, inputs, ctx?) -> { persona, goal, inputs, headline, stages }. Pure: no DOM, no storage.
  function build(pid, inputs, ctx) {
    const p = byId(pid);
    if (!p || !K) return { persona: pid, goal: "", inputs: {}, headline: [], stages: [] };
    const v = sanitize(p, inputs || {}), out = PLANS[p.id](v, linkKit(Object.assign({ site: C.agentSite, priorities: [], hood: null }, ctx || {})));
    return { persona: p.id, goal: p.goal, inputs: v, headline: out.headline, stages: out.stages };
  }

  // ---------- assumptions (read from calculators.js) ----------
  function assumptions() {
    if (!K) return [];
    const R = K.RATES, br = (t) => t.map(([cap, r], i) => cap === Infinity ? pct(r) + " above " + cad(t[i - 1][0]) : pct(r) + " up to " + cad(cap)).join(", ");
    const cm = R.cmhc.map(([lim, r]) => pct(r) + " under " + pct(lim) + " down").join(", ");
    const t = R.torontoPropertyTax;
    return [
      "The mortgage rate is a number you choose. It is for illustration only. It is not a quote and not today's rate.",
      "Payments use Canadian fixed-rate maths: interest compounds twice a year and you pay monthly.",
      "Minimum down payment: 5% of the first $500,000 and 10% of the rest. At " + cad(R.cmhcMaxPrice) + " and over, the minimum is 20%.",
      "Mortgage default insurance under 20% down, as a share of the mortgage: " + cm + ". Add " + pct(R.cmhc30yr) + " for amortizations over 25 years. Not available at " + cad(R.cmhcMaxPrice) + " and over. Ontario charges " + pct(R.pstOnCmhc) + " PST on the premium, paid at closing.",
      "Ontario land transfer tax: " + br(R.ontarioLTT) + ".",
      "Toronto land transfer tax, rates as of April 1, 2026: " + br(R.torontoLTT) + ". Homes in the City of Toronto pay both taxes.",
      "First-time buyer rebates: up to " + cad(R.ftbOntario) + " from Ontario and up to " + cad(R.ftbToronto) + " from Toronto. Used in the first-time buyer plan only.",
      "Legal, title insurance, inspection and appraisal: " + cad(EXTRAS) + ", the same default as the calculators page.",
      "Lender check: your rate plus 2%, or " + R.stressFloor + "%, whichever is greater. Housing costs up to " + pct(R.gds) + " of income, all debts up to " + pct(R.tds) + ". Heating set at " + cad(HEAT) + " a month.",
      "Property tax: Toronto 2026 residential rate of " + pct(t.city + t.education + t.building) + ", applied to the value you enter. Real bills use the MPAC assessed value.",
      "Selling costs: 5% of the price. Upkeep: 1% of the value each year. These match the rent vs buy calculator.",
      "Time to your down payment = (target down payment + closing costs - saved so far) / monthly saving. No interest or growth on savings is assumed.",
      "Cash flow is before income tax, insurance you did not enter, empty months and major repairs.",
      "Prices and rents are the numbers you enter. This page does not use live market data."
    ];
  }

  window.NFPlan = { personas: PERSONAS, fields: FIELDS, choices: CHOICES, build, assumptions, state: null };

  // ======================= UI =======================
  const $ = (s, el) => (el || document).querySelector(s);
  if (!$("#plan-app")) return;
  const q = new URLSearchParams(location.search);
  const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const validPri = (arr) => arr.filter((k, i) => k in FACTOR_LABELS && arr.indexOf(k) === i).slice(0, 3);

  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORE) || "null"); return s && s.v === 1 ? s : null; } catch (x) { return null; }
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (x) { /* storage blocked: plan still works */ } }
  const fresh = () => ({ v: 1, persona: null, inputs: {}, done: {}, priorities: [], hood: null, mapPicks: false });

  const saved = load();
  let state = Object.assign(fresh(), saved || {});
  const urlPri = validPri((q.get("priorities") || "").split(",").map((s) => s.trim()));
  const urlHood = H.find((h) => h.id === Number(q.get("hood")));
  if (urlPri.length) { state.priorities = urlPri; state.mapPicks = true; }
  if (urlHood) { state.hood = urlHood.id; state.mapPicks = true; }
  state.priorities = validPri(Array.isArray(state.priorities) ? state.priorities : []);
  const QT = ["hot", "warm", "cool"].includes(q.get("tier")) ? q.get("tier") : "";
  const urlPersona = q.get("persona");
  if (urlPersona && byId(urlPersona)) state.persona = urlPersona;
  if (state.persona && !byId(state.persona)) state.persona = null;
  window.NFPlan.state = state;

  const hoodObj = () => { const h = H.find((x) => x.id === state.hood); return h ? { id: h.id, name: h.name } : null; };
  const ctx = () => ({ site: C.agentSite, priorities: state.priorities, hood: hoodObj() });
  const utm = Object.fromEntries(TRACK.filter((k) => q.get(k)).map((k) => [k, q.get(k).slice(0, 120)]));
  const withUtm = (href) => {
    try {
      const u = new URL(href, location.href);
      if (u.origin !== location.origin) return href;
      Object.keys(utm).forEach((k) => u.searchParams.set(k, utm[k]));
      return u.toString();
    } catch (x) { return href; }
  };

  if (saved && saved.persona) { const w = $("#welcome"); w.hidden = false; }

  // ---------- step 1: cards ----------
  const cards = $("#personas");
  // Card order (Jason, Dec 10): sell first, buy second, the two rental cards last.
  const CARD_ORDER = ["sell", "firstbuyer", "moveup", "downsize", "invest", "renovate", "landlord", "tenant"];
  cards.innerHTML = CARD_ORDER.map(byId).filter(Boolean).map((p) => `<button type="button" class="pl-card" data-p="${p.id}" aria-pressed="false"><i class="pl-ico">${ICONS[p.id]}</i><span>${esc(p.card)}</span></button>`).join("");
  cards.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-p]"); if (!b) return;
    const first = !state.persona;
    state.persona = b.dataset.p;
    renderInputs(); update();
    const s2 = $("#step-numbers");
    s2.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
    $("h2", s2).focus({ preventScroll: true });
    if (first) track("plan_persona", { persona: state.persona });
  });

  // ---------- step 2: inputs ----------
  const fmtVal = (k, n) => { const f = FIELDS[k]; return f.unit === "$" ? cad(n) : f.unit === "%" ? n.toFixed(2) + "%" : n + (n === 1 ? " year" : " years"); };
  function curInputs() {
    const p = byId(state.persona);
    state.inputs[p.id] = sanitize(p, state.inputs[p.id] || {});
    return state.inputs[p.id];
  }
  function renderInputs() {
    const p = byId(state.persona), v = curInputs();
    cards.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.p === p.id)));
    $("#who").textContent = p.who;
    $("#fields").innerHTML = p.fields.map((k) => {
      const f = FIELDS[k];
      return `<div class="pl-field"><div class="pl-row"><label for="f-${k}">${esc(f.label)}</label><output id="o-${k}" for="f-${k}">${fmtVal(k, v[k])}</output></div>
        <input type="range" id="f-${k}" data-k="${k}" min="${f.min}" max="${f.max}" step="${f.step}" value="${v[k]}" aria-describedby="h-${k}" aria-valuetext="${fmtVal(k, v[k])}" />
        <p class="pl-hint" id="h-${k}">${esc(f.hint)}</p></div>`;
    }).join("") + p.choices.map((k) => {
      const c = CHOICES[k];
      return `<div class="pl-field"><p class="pl-legend" id="l-${k}">${esc(c.label)}</p><div class="pl-chips" role="group" aria-labelledby="l-${k}">${c.opts.map((o, i) =>
        `<button type="button" data-c="${k}" data-i="${i}" aria-pressed="${o[0] === v[k]}">${esc(o[1])}</button>`).join("")}</div></div>`;
    }).join("");
    renderPriorities();
    document.body.classList.add("has-persona");
  }
  function renderPriorities() {
    $("#priorities").innerHTML = Object.keys(FACTOR_LABELS).map((k) =>
      `<button type="button" data-f="${k}" aria-pressed="${state.priorities.includes(k)}">${FACTOR_LABELS[k]}</button>`).join("");
  }
  let raf = 0;
  $("#fields").addEventListener("input", (e) => {
    const i = e.target, k = i.dataset.k; if (!k) return;
    curInputs()[k] = Number(i.value);
    const t = fmtVal(k, Number(i.value)); $("#o-" + k).textContent = t; i.setAttribute("aria-valuetext", t);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(update);
  });
  $("#fields").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-c]"); if (!b) return;
    const k = b.dataset.c, opt = CHOICES[k].opts[+b.dataset.i];
    curInputs()[k] = opt[0];
    b.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    update();
  });
  $("#priorities").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-f]"); if (!b) return;
    const k = b.dataset.f, on = state.priorities.includes(k), msg = $("#pri-msg");
    msg.textContent = "";
    if (on) state.priorities = state.priorities.filter((x) => x !== k);
    else if (state.priorities.length >= 3) { msg.textContent = "Pick up to 3. Unpick one first."; return; }
    else state.priorities = state.priorities.concat(k);
    state.mapPicks = false;                              // now the visitor's own picks, not the map's
    b.setAttribute("aria-pressed", String(!on));
    update();
  });

  // ---------- step 3: plan ----------
  let pathKey = "";
  function update() {
    if (!state.persona) return;
    const r = build(state.persona, curInputs(), ctx());
    state.inputs[state.persona] = r.inputs;
    $("#headline").innerHTML = r.headline.map((h) => `<div class="pl-num"><p class="pl-numlabel">${esc(h.label)}</p><p class="pl-numval">${esc(h.text)}</p><p class="pl-numnote">${esc(h.note)}</p></div>`).join("");
    renderPicks();
    const key = state.persona + "|" + r.stages.map((s) => s.id + s.link.href).join("|");
    if (key !== pathKey) { pathKey = key; renderPath(r); }
    renderProgress(r);
    save();
    lastResult = r;
  }
  let lastResult = null;
  function renderPicks() {
    const el = $("#picks"), h = hoodObj(), labels = state.priorities.map((k) => FACTOR_LABELS[k]);
    if (!labels.length && !h) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = ICONS.pin + "<div>" + (labels.length ? `<p><b>${state.mapPicks ? "Your map picks" : "What matters to you"}:</b> ${esc(labels.join(", "))}</p>` : "") +
      (h ? `<p><b>Neighbourhood:</b> ${esc(h.name)}</p>` : "") + "</div>";
  }
  function linkHtml(l) {
    if (l.top) return `<a href="${esc(l.href)}" target="_top">${esc(l.label)}</a>`;
    if (l.ext) return `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}<span class="pl-sr"> (opens in a new tab)</span></a>`;
    return `<a href="${esc(withUtm(l.href))}">${esc(l.label)}</a>`;
  }
  function renderPath(r) {
    const p = byId(r.persona), done = state.done[p.id] || [];
    $("#path").innerHTML =
      `<li class="pl-stop pl-here"><span class="pl-dot" aria-hidden="true"></span><div><p class="pl-stoptitle">You are here</p><p class="pl-stoptext">${esc(p.who)}</p></div></li>` +
      r.stages.map((s) => {
        const on = done.includes(s.id);
        return `<li class="pl-stop${on ? " is-done" : ""}" data-s="${s.id}"><span class="pl-dot" aria-hidden="true">${ICONS.check}</span><div>
          <label class="pl-tick"><input type="checkbox" data-s="${s.id}"${on ? " checked" : ""} /><span class="pl-stoptitle">${esc(s.title)}</span></label>
          <p class="pl-stoptext">${esc(s.text)}</p><p class="pl-goodie">${linkHtml(s.link)}</p></div></li>`;
      }).join("") +
      `<li class="pl-stop pl-goal"><span class="pl-dot" aria-hidden="true"></span><div><p class="pl-stoptitle">${esc(r.goal)}</p><p class="pl-stoptext">Your goal.</p></div></li>`;
  }
  function renderProgress(r) {
    const ids = r.stages.map((s) => s.id), done = (state.done[r.persona] || []).filter((id) => ids.includes(id));
    const n = done.length, m = ids.length, bar = $("#progress");
    bar.setAttribute("aria-valuenow", String(n)); bar.setAttribute("aria-valuemax", String(m));
    bar.setAttribute("aria-valuetext", n + " of " + m + " steps done");
    $("i", bar).style.width = (m ? n / m * 100 : 0) + "%";
    $("#progress-text").textContent = n === m && m ? "All " + m + " steps done. Well done." : n + " of " + m + " steps done";
  }
  $("#path").addEventListener("change", (e) => {
    const i = e.target; if (!i.matches("input[data-s]")) return;
    const p = state.persona, id = i.dataset.s, list = (state.done[p] || []).filter((x) => x !== id);
    if (i.checked) list.push(id);
    state.done[p] = list;
    const li = i.closest(".pl-stop");
    li.classList.toggle("is-done", i.checked);
    if (i.checked && !reduced()) { li.classList.remove("pop"); void li.offsetWidth; li.classList.add("pop"); }
    renderProgress(lastResult); save();
  });

  // ---------- assumptions ----------
  $("#assumptions").innerHTML = assumptions().map((a) => `<li>${esc(a)}</li>`).join("");

  // ---------- start over / print ----------
  const SUBMIT_LABEL = $("#pf button[type=submit]").textContent;
  $("#restart").addEventListener("click", () => {
    try { localStorage.removeItem(STORE); } catch (x) { /* ignore */ }
    const keepPri = urlPri, keepHood = urlHood ? urlHood.id : null;
    state = Object.assign(fresh(), { priorities: keepPri, hood: keepHood, mapPicks: !!(keepPri.length || keepHood) });
    window.NFPlan.state = state; pathKey = ""; lastResult = null;
    document.body.classList.remove("has-persona");
    cards.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
    $("#welcome").hidden = true;
    // A new plan can be emailed again: bring the form back and never carry the old consent over.
    const pf = $("#pf"), sb = pf.querySelector("button[type=submit]");
    pf.hidden = false; $("#done").hidden = true; busy = false;
    sb.disabled = false; sb.textContent = SUBMIT_LABEL; $("#consent").checked = false; $("#err").textContent = "";
    $("#step-who").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
    $("#step-who h2").focus({ preventScroll: true });
  });
  const det = $("#how");
  let wasOpen = false;
  window.addEventListener("beforeprint", () => { wasOpen = det.open; det.open = true; });
  window.addEventListener("afterprint", () => { det.open = wasOpen; });
  $("#print").addEventListener("click", () => { det.open = true; window.print(); });

  // ---------- step 4: email my plan ----------
  const form = $("#pf"), CONSENT = $("#consent").closest("label").textContent.trim();
  let busy = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const err = $("#err"), val = (id) => $(id).value.trim();
    err.textContent = "";
    if (!state.persona || !lastResult) return (err.textContent = "Pick where you are now first, in step 1.");
    if (!val("#name")) return (err.textContent = "Enter your first name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val("#email"))) return (err.textContent = "Enter a valid email.");
    if (!$("#consent").checked) return (err.textContent = "Tick the box so Jason can email you your plan.");
    busy = true;
    const btn = form.querySelector("button[type=submit]"), label = btn.textContent;
    btn.disabled = true; btn.textContent = "Sending…";

    const r = lastResult, p = byId(r.persona), h = hoodObj(), now = new Date().toISOString();
    const summary = r.headline.map((x) => x.label + ": " + x.text).join("; ");
    const lead = {
      type: "plan", source: "plan",
      createdAt: now, timestamp: now,
      tier: QT === "hot" || (QT !== "cool" && val("#phone")) ? "HOT" : QT === "cool" ? "COOL" : "WARM",
      score: QT === "hot" ? 90 : QT === "cool" ? 40 : val("#phone") ? 80 : 60,
      name: val("#name"), email: val("#email"), phone: val("#phone"),
      stage: "PLAN: " + p.who, timeline: q.get("when") || "", preapproved: q.get("ready") || "",
      quinn: QT ? "Quinn Questions: " + QT : "",
      persona: p.id, inputs: r.inputs,
      budget: summary,
      results: { headline: r.headline.map((x) => ({ label: x.label, value: x.text })), stages: r.stages.map((s) => ({ title: s.title, done: (state.done[p.id] || []).includes(s.id) })) },
      summary,
      priorities: state.priorities.map((k) => FACTOR_LABELS[k]).join(", "),
      hood: h ? h.name : "", area: h ? h.name : "", topMatches: h ? h.name : "",
      utm, referrer: document.referrer || "direct",
      campaign: [utm.utm_campaign, utm.utm_medium, utm.utm_source && "src:" + utm.utm_source, utm.gclid && "gclid:" + utm.gclid, "plan"].filter(Boolean).join(" "),
      consent: true, consentText: CONSENT, consentAt: now, consentPage: location.origin + location.pathname,
      website: $("#website").value
    };

    // Send first, exactly like listings.js. The browser copy is only a backup.
    let sent = !C.leadEndpoint || !!window.NF_TEST;
    if (!sent) {
      try {
        const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
        await fetch(C.leadEndpoint, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(lead), signal: ctl.signal });
        clearTimeout(timer); sent = true;
      } catch (x) { console.warn("Lead send failed", x); }
    }
    try {
      const list = JSON.parse(localStorage.getItem("nf_leads") || "[]");
      list.push(Object.assign({ sent }, lead)); localStorage.setItem("nf_leads", JSON.stringify(list));
    } catch (x) { /* storage blocked or full: ignore */ }
    if (!sent) {
      busy = false; btn.disabled = false; btn.textContent = label;
      err.textContent = "We could not send this. Check your connection and try again, or call Jason at 647 270 2157.";
      return;
    }
    track("lead", { tier: lead.tier, kind: "plan" });
    $("#d-name").textContent = lead.name;
    form.hidden = true; const done = $("#done"); done.hidden = false;
    done.focus({ preventScroll: true });
    done.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
  });

  function track(event, params) {
    if (!window.gtag) return;
    window.gtag("event", event, params);
    if (event === "lead" && C.googleAdsId && C.googleAdsLeadLabel) window.gtag("event", "conversion", { send_to: `${C.googleAdsId}/${C.googleAdsLeadLabel}`, value: params.tier === "HOT" ? 50 : 20, currency: "CAD" });
  }

  // ---------- page links keep utm_ params ----------
  document.querySelectorAll('a[href$=".html"], a[href="./"]').forEach((a) => { a.href = withUtm(a.getAttribute("href")); });

  // ---------- iframe: report height, open main-site links in the top window ----------
  if (window.self !== window.top) {
    document.documentElement.classList.add("in-frame");
    let last = 0;
    const post = () => {
      // body.ti has height:auto, so its box is the content height and can shrink
      // (documentElement.scrollHeight never drops below the iframe viewport).
      const b = document.body, cs = getComputedStyle(b);
      const height = Math.ceil(b.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0));
      if (height !== last) { last = height; window.parent.postMessage({ type: "nf-height", height }, "*"); }
    };
    window.addEventListener("load", post);
    window.addEventListener("resize", post);
    if (window.ResizeObserver) new ResizeObserver(post).observe(document.body);
    post();
  }

  // ---------- restore ----------
  if (state.persona) { renderInputs(); update(); } else renderPicks();
})();

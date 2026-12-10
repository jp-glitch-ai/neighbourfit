// Press kit: every number, finding and chart is worked out from data/neighbourhoods.js via index-core.js,
// so it never goes stale. Charts are drawn on canvas and download as PNG (1200x675 or 1080x1080).
(() => {
  const X = window.NFIndex, R = X.ranked, N = R.length, $ = (s) => document.querySelector(s);
  const val = (h, k) => Math.round(h[k] * 10);
  const M = window.DATA_META || {};
  const NAVY = "#0f1b2d", BLUE = "#2357d6", GOLD = "#b58e43", SKY = "#9cc0ff";
  const BROKER = "Jason Pittelli, Realtor®, Bosley Real Estate Ltd., Brokerage";
  document.querySelectorAll(".js-n").forEach((e) => (e.textContent = N));
  $("#k-no1").textContent = R[0].name;
  const built = X.built ? new Date(X.built + "T12:00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) : "2026";
  $("#k-built").textContent = built; $("#k-built2").textContent = built;

  // ---------- helpers ----------
  const median = (a) => { a = a.slice().sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const by = (f, dir = -1) => R.slice().sort((a, b) => dir * (f(a) - f(b)) || a.rank - b.rank);
  const avg = (a, f) => a.reduce((s, h) => s + f(h), 0) / (a.length || 1);
  const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  const num = (n) => Math.round(n).toLocaleString("en-CA");
  const B = (s) => `<b>${X.esc(s)}</b>`;
  // "Top half" on a category = fewer than half of all neighbourhoods score higher.
  const topHalf = (h, k) => R.filter((o) => o[k] > h[k]).length < N / 2;
  const halves = R.map((h) => X.keys.filter((k) => topHalf(h, k)).length);

  const SRC = {
    index: `The NeighbourhoodFit Index 2026, built ${built}`,
    census: `Statistics Canada ${M.census || 2021} Census, median owner-estimated home value`,
    eqao: `Ontario Ministry of Education, EQAO and OSSLT results ${M.eqao || ""}`.trim(),
    crime: `Toronto Police Service open data, ${M.crimeYears || "3-year"} average, for information only`,
    green: "City of Toronto Open Data, Green Spaces",
    ttc: "City of Toronto Open Data, TTC Routes and Schedules (GTFS)",
  };

  // ---------- findings (each: headline, detail, source, chart) ----------
  const F = [];
  const top = R.slice(0, 10);

  { // 1. Number 1
    const h = R[0], s = X.strengths(h).map((x) => x.label.toLowerCase());
    F.push({
      id: "top-10", head: `${h.name} is Toronto's number 1 neighbourhood, with an Index of ${h.index}`,
      text: `It scores highest on ${list(s)}. ${X.esc(R[1].name)} (${R[1].index}) and ${X.esc(R[2].name)} (${R[2].index}) follow. All ${X.keys.length} categories count the same.`,
      src: SRC.index, chartTitle: "The 10 best neighbourhoods in Toronto",
      rows: top.map((x, i) => ({ label: `${i + 1}. ${x.name}`, v: x.index, hi: i === 0 })), fmt: (v) => v + "",
    });
  }
  { // 2. Nobody is good at everything
    const all = halves.filter((c) => c === X.keys.length).length, most = Math.max(...halves);
    const best = R.filter((h, i) => halves[i] === most);
    const dist = []; for (let c = X.keys.length; c >= 0; c--) dist.push({ label: `Top half on ${c} of ${X.keys.length}`, v: halves.filter((x) => x === c).length, hi: c === X.keys.length });
    F.push({
      id: "trade-offs",
      head: all ? `Only ${all} of ${N} Toronto neighbourhoods ${all === 1 ? "is" : "are"} in the top half on all ${X.keys.length} categories`
        : `No Toronto neighbourhood is in the top half on all ${X.keys.length} categories`,
      text: all ? `${list(R.filter((h, i) => halves[i] === X.keys.length).slice(0, 5).map((h) => B(h.name)))} ${all === 1 ? "does" : "do"} it. Every other neighbourhood trades one thing for another.`
        : `Every neighbourhood trades one thing for another. The closest ${best.length === 1 ? "is" : "are"} ${list(best.slice(0, 4).map((h) => B(h.name)))}, in the top half on ${most} of ${X.keys.length}.`,
      src: SRC.index, chartTitle: `How many of the ${X.keys.length} categories is each neighbourhood strong on?`,
      rows: dist, fmt: (v) => `${v} neighbourhood${v === 1 ? "" : "s"}`,
    });
  }
  { // 3. Subway
    const sub = R.filter((h) => h.facts && h.facts.subway), no = R.filter((h) => !(h.facts && h.facts.subway));
    const nTop = top.filter((h) => h.facts && h.facts.subway).length;
    if (sub.length && no.length) F.push({
      id: "subway", head: `${nTop} of the top 10 neighbourhoods have a subway or LRT station within 800 metres`,
      text: `Neighbourhoods near a station average an Index of ${avg(sub, (h) => h.index).toFixed(1)}, against ${avg(no, (h) => h.index).toFixed(1)} for the rest. The best-ranked area without one is ${B(no[0].name)}, at number ${no[0].rank}.`,
      src: SRC.ttc, chartTitle: "Average Index: near a subway or LRT station, or not",
      rows: [{ label: `Station within 800 m (${sub.length})`, v: +avg(sub, (h) => h.index).toFixed(1), hi: true }, { label: `No station (${no.length})`, v: +avg(no, (h) => h.index).toFixed(1) }],
      fmt: (v) => v.toFixed(1),
    });
  }
  { // 4. Price is not rank
    const p = by((h) => h.price), maxP = p[0].price, priciest = p.filter((h) => h.price === maxP);
    const medP = median(R.map((h) => h.price)), cheapTop = top.filter((h) => h.price < medP).sort((a, b) => a.rank - b.rank);
    const rows = top.slice(0, 3).concat(p.slice(0, 5).filter((h) => h.rank > 3)).map((h) => ({ label: `${h.name} (${X.money(h.price)})`, v: h.index, hi: h.rank <= 3 }));
    F.push({
      id: "price", head: `Toronto's priciest neighbourhood${priciest.length > 1 ? "s rank" : " ranks"} number ${list(priciest.map((h) => h.rank))} of ${N}`,
      text: `${list(priciest.map((h) => B(h.name)))} ${priciest.length > 1 ? "have" : "has"} the highest median home value (${X.money(maxP)}). ` +
        (cheapTop.length ? `${B(cheapTop[0].name)}, number ${cheapTop[0].rank} overall, has a median value of ${X.money(cheapTop[0].price)}, below the city median of ${X.money(medP)}. ` : "") +
        "No home prices are used in the scores.",
      src: SRC.census, chartTitle: "Index score: the top 3 overall against the 5 priciest neighbourhoods",
      rows, fmt: (v) => v + "",
    });
  }
  const fact = (id, f, dir, unit, mk) => { // shared shape for the three "facts" findings
    const have = R.filter((h) => h.facts && h.facts[f] != null);
    if (!have.length) return;
    const s = have.slice().sort((a, b) => dir * (a.facts[f] - b.facts[f]) || a.rank - b.rank), med = median(have.map((h) => h.facts[f]));
    const o = mk(s, med);
    F.push(Object.assign({ id, fmt: (v) => num(v) + unit,
      rows: s.slice(0, 8).map((h, i) => ({ label: h.name, v: h.facts[f], hi: i === 0 })).concat([{ label: "Toronto median", v: med, gold: true }]) }, o));
  };
  fact("schools", "eqao", -1, "%", (s, med) => ({
    head: `${s[0].name} has Toronto's best school test results: ${s[0].facts.eqao}% meet the provincial standard`,
    text: `The median across Toronto's ${N} neighbourhoods is ${num(med)}%. ${list(s.slice(1, 4).map((h) => `${X.esc(h.name)} (${h.facts.eqao}%)`))} follow. Results cover schools inside or within 1 km of each neighbourhood.`,
    src: SRC.eqao, chartTitle: "Students meeting the provincial standard at nearby schools",
  }));
  fact("safety", "crimePer100k", 1, "", (s, med) => ({
    head: `${s[0].name} has Toronto's lowest crime rate: ${num(s[0].facts.crimePer100k)} per 100,000 residents`,
    text: `That is ${Math.round(s[0].facts.crimePer100k / med * 100)}% of the city median of ${num(med)}. ${list(s.slice(1, 4).map((h) => X.esc(h.name)))} follow. Rates are police-reported, per resident. Areas with many visitors and few residents show higher rates.`,
    src: SRC.crime, chartTitle: "Lowest police-reported crime rates per 100,000 residents",
  }));
  fact("parks", "greenPct", -1, "%", (s, med) => ({
    head: `${s[0].name} is ${s[0].facts.greenPct}% green space, the most in Toronto, and ranks number ${s[0].rank} overall`,
    text: `The city median is ${num(med)}%. ${list(s.slice(1, 4).map((h) => `${X.esc(h.name)} (${h.facts.greenPct}%)`))} follow. Parks are one of ${X.keys.length} categories, so green space alone does not decide the rank.`,
    src: SRC.green, chartTitle: "Share of the neighbourhood that is green space",
  }));

  $("#findings").innerHTML = F.map((f) =>
    `<li><b>${X.esc(f.head)}.</b> ${f.text} <span class="pk-src">(${X.esc(f.src)})</span> <a href="#chart-${f.id}">Chart</a></li>`).join("");
  $("#top10").innerHTML = top.map((h) =>
    `<li><a href="toronto-index.html#hood-${h.id}">${X.esc(h.name)}</a>: ${h.index}. Strongest on ${X.strengths(h).map((s) => s.label.toLowerCase()).join(", ")}.</li>`).join("");

  // ---------- charts ----------
  const FONT = "Poppins, system-ui, sans-serif";
  function wrap(ctx, text, maxW) {
    const out = []; let line = "";
    text.split(" ").forEach((w) => { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; });
    if (line) out.push(line); return out;
  }
  function fit(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + "…").width > maxW) text = text.slice(0, -1);
    return text.trimEnd() + "…";
  }
  function draw(cv, f, W, H) {
    cv.width = W; cv.height = H;
    const c = cv.getContext("2d"), pad = Math.round(W * 0.05), sq = H >= W;
    c.fillStyle = NAVY; c.fillRect(0, 0, W, H);
    c.fillStyle = GOLD; c.fillRect(pad, pad, 56, 5);
    c.textBaseline = "alphabetic"; c.textAlign = "left";
    c.fillStyle = SKY; c.font = `500 18px ${FONT}`;
    c.fillText("THE NEIGHBOURHOODFIT INDEX 2026  ·  TORONTO", pad, pad + 40);
    const tSize = sq ? 44 : 38; c.fillStyle = "#fff"; c.font = `600 ${tSize}px ${FONT}`;
    let y = pad + 40 + tSize + 14;
    wrap(c, f.chartTitle, W - pad * 2).forEach((l) => { c.fillText(l, pad, y); y += tSize * 1.25; });
    // footer
    c.font = `400 16px ${FONT}`; c.fillStyle = "#c9d3e0";
    const foot = wrap(c, `Source: ${f.src}.`, W - pad * 2);
    let fy = H - pad - 26 - (foot.length - 1) * 22;
    const footTop = fy - 22;
    foot.forEach((l) => { c.fillText(l, pad, fy); fy += 22; });
    c.fillStyle = "#fff"; c.font = `500 16px ${FONT}`;
    c.fillText(fit(c, `NeighbourhoodFit  ·  ${BROKER}`, W - pad * 2), pad, H - pad);
    // bars
    const top0 = y - tSize * 0.6, avail = footTop - 16 - top0, n = f.rows.length;
    const rh = Math.min(sq ? 78 : 60, avail / n), bh = Math.min(34, rh * 0.62), y0 = top0 + (avail - rh * n) / 2;
    const lSize = Math.max(15, Math.min(22, rh * 0.42));
    c.font = `600 ${lSize}px ${FONT}`;
    const labW = Math.min(W * 0.44, Math.max(...f.rows.map((r) => c.measureText(r.label).width)) + 18);
    c.font = `600 ${lSize}px ${FONT}`;
    const valW = Math.max(...f.rows.map((r) => c.measureText(f.fmt(r.v)).width)) + 14;
    const x0 = pad + labW, barMax = W - pad - x0 - valW, max = Math.max(...f.rows.map((r) => r.v), 1);
    f.rows.forEach((r, i) => {
      const cy = y0 + rh * i + rh / 2;
      c.textBaseline = "middle";
      c.fillStyle = r.hi || r.gold ? "#fff" : "#c9d3e0"; c.font = `${r.hi || r.gold ? 600 : 400} ${lSize}px ${FONT}`;
      c.fillText(fit(c, r.label, labW - 14), pad, cy);
      const bw = Math.max(r.v > 0 ? 4 : 0, barMax * r.v / max);
      c.fillStyle = r.gold ? GOLD : r.hi ? "#4f86ff" : BLUE;
      c.beginPath(); (c.roundRect ? c.roundRect(x0, cy - bh / 2, bw, bh, 6) : c.rect(x0, cy - bh / 2, bw, bh)); c.fill();
      c.fillStyle = "#fff"; c.font = `600 ${lSize}px ${FONT}`;
      c.fillText(f.fmt(r.v), x0 + bw + 10, cy);
    });
  }
  function save(cv, name) {
    cv.toBlob((b) => {
      const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, "image/png");
  }
  $("#charts").innerHTML = F.map((f) => `
    <figure class="pk-chart" id="chart-${f.id}">
      <canvas data-id="${f.id}" role="img" aria-label="${X.esc("Chart: " + f.chartTitle)}"></canvas>
      <figcaption>${X.esc(f.chartTitle)}
        <span><button class="pk-dl" type="button" data-id="${f.id}" data-w="1200" data-h="675">PNG 1200 by 675</button>
        <button class="pk-dl" type="button" data-id="${f.id}" data-w="1080" data-h="1080">Square 1080</button></span>
      </figcaption>
    </figure>`).join("");
  const paint = () => document.querySelectorAll("#charts canvas").forEach((cv) => draw(cv, F.find((f) => f.id === cv.dataset.id), 1200, 675));
  paint();
  // Redraw once Poppins has loaded, so downloads use the brand font.
  if (document.fonts && document.fonts.load) Promise.all(["400", "500", "600"].map((w) => document.fonts.load(`${w} 20px Poppins`))).then(paint, () => {});
  $("#charts").addEventListener("click", (e) => {
    const b = e.target.closest(".pk-dl"); if (!b) return;
    const cv = document.createElement("canvas"), w = +b.dataset.w, h = +b.dataset.h;
    draw(cv, F.find((f) => f.id === b.dataset.id), w, h);
    save(cv, `neighbourhoodfit-index-2026-${b.dataset.id}-${w === h ? "square" : "wide"}.png`);
  });

  // ---------- logos ----------
  function logo(bg, fg) {
    const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 360;
    const c = cv.getContext("2d");
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, 1200, 360); }
    c.textBaseline = "middle"; c.font = `400 104px ${FONT}`;
    const a = "Neighbourhood", wa = c.measureText(a).width;
    c.font = `600 104px ${FONT}`; const wb = c.measureText("Fit").width, x = (1200 - wa - wb) / 2;
    c.font = `400 104px ${FONT}`; c.fillStyle = fg; c.fillText(a, x, 160);
    c.font = `600 104px ${FONT}`; c.fillStyle = fg === "#fff" ? "#6f9bff" : BLUE; c.fillText("Fit", x + wa, 160);
    c.font = `400 30px ${FONT}`; c.fillStyle = fg === "#fff" ? "#c9d3e0" : "#5f6b78"; c.textAlign = "center";
    c.fillText("An educated approach to where you live", 600, 262);
    return cv;
  }
  document.querySelectorAll("[data-logo]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.logo;
    save(k === "dark" ? logo(NAVY, "#fff") : k === "white" ? logo("#fff", NAVY) : logo(null, "#fff"), `neighbourhoodfit-logo-${k}.png`);
  }));

  // ---------- copy + CSV ----------
  const copy = async (btn, text, field) => {
    try { await navigator.clipboard.writeText(text); } catch { if (field) { field.select(); document.execCommand("copy"); } }
    const t = btn.textContent; btn.textContent = "Copied ✓"; setTimeout(() => (btn.textContent = t), 2000);
  };
  const cite = `Source: The NeighbourhoodFit Index 2026 (${X.SITE}toronto-index.html) by ${BROKER}, built ${built} from open public data.`;
  $("#cite").value = cite;
  $("#copy-cite").addEventListener("click", (e) => copy(e.currentTarget, cite, $("#cite")));
  $("#copy-about").addEventListener("click", (e) => copy(e.currentTarget, $("#about").textContent.replace(/\s+/g, " ").trim()));

  const csv = () => {
    const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [["rank", "neighbourhood", "overall", ...X.keys].join(",")]
      .concat(R.map((h) => [h.rank, h.name, h.index, ...X.keys.map((k) => val(h, k))].map(cell).join(",")));
    lines.push("", cell(cite));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "neighbourhoodfit-index-2026-toronto.csv";
    document.body.appendChild(a); a.click(); a.remove();
  };
  document.querySelectorAll(".js-csv").forEach((b) => b.addEventListener("click", csv));
})();

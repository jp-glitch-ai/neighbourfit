// Renders the NeighbourhoodFit Index page (toronto-index.html): stats, findings, map, top lists,
// the full table and CSV. Every number is worked out from data/neighbourhoods.js when the page loads,
// so the page stays right when the data is rebuilt.
(() => {
  const X = window.NFIndex, $ = (s) => document.querySelector(s);
  if (!X || !X.ranked.length) {
    $("#findings").innerHTML = '<p class="small">The Index could not load. Please refresh, or <a href="explore.html">open the map</a>.</p>';
    return;
  }
  const R = X.ranked, N = R.length, K = X.keys, esc = X.esc;
  // Leads that start here show utm_source=index unless the visitor arrived with their own tags.
  const DEF = { utm_source: "index", utm_campaign: "index2026" };
  const val = (h, c) => (c === "overall" ? h.index : Math.round(h[c] * 10));
  const med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const pct = (x) => `${x}%`;
  const DESC = {
    schools: "Share of students meeting the provincial standard at schools in or within 1 km (EQAO 2024–25).",
    safety: "Police-reported crime per resident, 3-year average 2023 to 2025.",
    transit: "Scheduled TTC stop visits per km², plus a subway station within 800 m.",
    parks: "Share of the area that is green space.",
    walk: "Shops, groceries, pharmacies, cafés and restaurants per km².",
    nightlife: "Restaurants and bars per km².",
    quiet: "Lower population density and fewer bars and restaurants.",
    family: "Share of children under 15, plus safety, schools and parks."
  };

  document.querySelectorAll(".js-n").forEach((e) => (e.textContent = N));
  $("#no1").textContent = R[0].name;
  if (X.built) $("#built").textContent = new Date(X.built + "T12:00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });

  // ---------- Findings (all computed) ----------
  const half = Object.fromEntries(K.map((k) => [k, med(R.map((h) => h[k]))]));
  const topHalfCount = (h) => K.filter((k) => h[k] >= half[k]).length;
  const all8 = R.filter((h) => topHalfCount(h) === 8);
  const best7 = R.filter((h) => topHalfCount(h) >= 7);
  const top10 = R.slice(0, 10);
  const subwayAll = R.filter((h) => h.facts && h.facts.subway).length;
  const subwayTop = top10.filter((h) => h.facts && h.facts.subway);
  const safe = R.filter((h) => h.facts && h.facts.crimePer100k != null).sort((a, b) => a.facts.crimePer100k - b.facts.crimePer100k).slice(0, 10);
  const eqMed = med(R.map((h) => h.facts && h.facts.eqao));
  const eq = R.filter((h) => h.facts && h.facts.eqao != null).sort((a, b) => b.facts.eqao - a.facts.eqao || a.rank - b.rank).slice(0, 10);
  const eq80 = R.filter((h) => h.facts && h.facts.eqao >= 80).length;
  const rich = R.filter((h) => h.price).sort((a, b) => b.price - a.price || a.rank - b.rank).slice(0, 8);
  const priceMed = med(R.map((h) => h.price));

  $("#stats").innerHTML = [
    [N, "areas ranked"], [K.length, "categories"], [esc(R[0].name), "number 1 overall"],
    [`${subwayTop.length} of 10`, "top 10 near the subway"]
  ].map(([b, s]) => `<div class="ti-stat"><b>${b}</b><span>${s}</span></div>`).join("");

  // A horizontal bar chart: rows = [label, sub, value, display]
  const chart = (rows, max, unit) => `<div class="ti-chart">${rows.map(([l, sub, v, d]) =>
    `<div class="ti-crow"><div class="ti-cl"><b>${esc(l)}</b><small>${esc(sub)}</small></div><div class="ti-cb"><i style="width:${Math.max(4, Math.round((v / max) * 100))}%"></i></div><div class="ti-cv">${esc(d)}</div></div>`).join("")}</div>`;
  const F = [];
  const noSub = top10.filter((h) => !(h.facts && h.facts.subway));
  F.push({
    t: `${subwayTop.length} of the top 10 are within a walk of a subway station`,
    p: `Only ${subwayAll} of Toronto's ${N} neighbourhoods have a subway station within 800 m, but ${subwayTop.length} of the 10 best all-rounders do.${noSub.length ? ` The exception${noSub.length > 1 ? "s" : ""}: ${noSub.map((h) => h.name).join(", ")}.` : ""}`,
    c: chart(top10.map((h) => [h.name, h.facts && h.facts.subway ? "Subway within 800 m" : "No subway within 800 m", h.index, String(h.index)]), 100),
    s: "Overall Index score. Subway: station within 800 m, TTC schedules (GTFS)."
  });
  const s0 = safe[0];
  F.push({
    t: `${s0.name} has the lowest crime rate in Toronto, yet ranks #${s0.rank} overall`,
    p: `Safety is one of eight categories. ${safe.filter((h) => h.rank <= 10).length} of the 10 lowest-crime neighbourhoods also make the overall top 10; the rest trade safety for transit, walkability or schools.`,
    c: chart(safe.map((h) => [h.name, `#${h.rank} overall`, safe[0].facts.crimePer100k / h.facts.crimePer100k * 100, h.facts.crimePer100k.toLocaleString("en-CA")]), 100),
    s: "Police-reported crime per 100,000 residents, 3-year average 2023 to 2025 (lower is safer). Toronto Police Service."
  });
  F.push({
    t: `${eq80} neighbourhoods have nearby schools where 80% or more of students meet the standard`,
    p: `The Toronto median is ${eqMed}%. ${eq[0].name} leads at ${eq[0].facts.eqao}%.`,
    c: chart(eq.map((h) => [h.name, `#${h.rank} overall`, h.facts.eqao, pct(h.facts.eqao)]), 100) + `<p class="ti-cnote">Toronto median: ${eqMed}%</p>`,
    s: "Students meeting the provincial standard at schools in or within 1 km, EQAO 2024–25, Ontario Ministry of Education."
  });
  F.push({
    t: `The priciest neighbourhood, ${rich[0].name}, ranks #${rich[0].rank} overall`,
    p: `Price isn't in the scores, and it doesn't buy the ranking: of the ${rich.length} neighbourhoods with the highest home values, ${rich.filter((h) => h.rank <= 10).length} make the top 10. The Toronto median is ${X.money(priceMed)}.`,
    c: chart(rich.map((h) => [h.name, `#${h.rank} overall`, h.price, X.money(h.price)]), rich[0].price),
    s: "Median owner-estimated home value, 2021 Census (all owned homes, including condos)."
  });
  F.push(all8.length ? {
    t: `Only ${all8.length} of ${N} neighbourhoods are in the top half on all eight categories`,
    p: "Most neighbourhoods trade one thing for another.",
    c: chart(all8.slice(0, 10).map((h) => [h.name, `#${h.rank} overall`, h.index, String(h.index)]), 100),
    s: "The NeighbourhoodFit Index 2026."
  } : {
    t: `No neighbourhood is in the top half on all eight categories. ${best7.length} come within one.`,
    p: "Busy, walkable streets and peace and quiet pull in opposite directions, so every area trades something. These are in the top half on seven of eight.",
    c: chart(best7.slice(0, 10).map((h) => [h.name, `#${h.rank} overall · misses on ${X.short[K.find((k) => h[k] < half[k])]}`, h.index, String(h.index)]), 100),
    s: "Top half = at or above Toronto's median score on that category. The NeighbourhoodFit Index 2026."
  });
  $("#findings").innerHTML = F.map((f, i) => `<article class="ti-find"><span class="ti-fn">${i + 1}</span><h3>${esc(f.t)}</h3><p>${esc(f.p)}</p>${f.c}<p class="ti-src">Source: ${esc(f.s)}</p></article>`).join("");

  // ---------- Map ----------
  const reportUrl = (h, cat) => X.link("./", { priorities: cat === "overall" ? "" : cat, hood: h.id }, DEF);
  const M = window.NFMap && window.NFMap({
    mapEl: $("#m-map"), tabsEl: $("#m-tabs"), districtBtnEl: $("#m-dbtn"), infoEl: $("#m-info"), resetEl: $("#m-reset"),
    legendTitleEl: $("#m-leg"), rampEl: $("#m-ramp"), reportUrl
  });
  if (!M) $("#m-map").innerHTML = '<p class="small ti-mapfail">The map could not load. <a href="explore.html">Open the Explore map</a>.</p>';
  const showOnMap = (id) => { if (!M) return; $("#the-map").scrollIntoView({ behavior: "smooth" }); M.select(Number(id)); };

  // ---------- Lists ----------
  $("#list").innerHTML = top10.map((h) => {
    const st = X.strengths(h);
    return `<li class="ti-item" id="hood-${h.id}">
      <span class="ti-rank">${h.rank}</span>
      <div class="ti-body">
        <h3>${esc(h.name)}</h3>
        <p class="ti-meta">${h.price ? "Median home value ≈ " + X.money(h.price) + " (2021 Census)" : ""}</p>
        <div class="ti-chips">${st.map((s) => `<span>${esc(s.label)} ${Math.round(s.v * 10)}</span>`).join("")}</div>
        <a class="ti-link js-map" href="#the-map" data-id="${h.id}">See it on the map →</a>
      </div>
      <div class="ti-score"><b>${h.index}</b><small>/100</small></div>
    </li>`;
  }).join("");
  const mini = (rows, f) => rows.map((h, i) => `<li><span class="r">${i + 1}</span><a class="n js-map" href="#the-map" data-id="${h.id}">${esc(h.name)}</a><span class="s">${f(h)}</span></li>`).join("");
  const q1 = R[Math.floor(N / 4) - 1].index;
  const value = R.filter((h) => h.rank > 10 && h.index >= q1 && h.price && h.price < priceMed).slice(0, 10);
  $("#value").innerHTML = mini(value, (h) => `${h.index} · ${X.money(h.price)}`);
  const kids = R.filter((h) => h.rank <= N / 2 && h.facts && h.facts.kidsPct != null).sort((a, b) => b.facts.kidsPct - a.facts.kidsPct || a.rank - b.rank).slice(0, 5);
  $("#kids").innerHTML = mini(kids, (h) => `${h.facts.kidsPct}% kids`);
  $("#cats").innerHTML = K.map((k) => {
    const top = [...R].sort((a, b) => b[k] - a[k] || a.rank - b.rank).slice(0, 10);
    return `<div class="ti-cat"><h3>${esc(X.label[k])}</h3><p class="ti-note">${esc(DESC[k] || "")}</p><ol class="ti-mini">${mini(top, (h) => val(h, k))}</ol></div>`;
  }).join("");

  // ---------- Table ----------
  const HD = window.HOOD_DISTRICT || {};
  const dOf = (h) => (HD[String(h.id)] || {}).d || "";
  const COLS = [["rank", "#"], ["name", "Area"], ["district", "District"], ["overall", "Overall"], ...K.map((k) => [k, X.short[k]]), ["price", "Home value"]];
  let sortK = "rank", sortDir = 1, showAll = false;
  const cell = (h, c) => (c === "rank" ? h.rank : c === "name" ? h.name : c === "district" ? dOf(h) : c === "price" ? h.price || 0 : val(h, c));
  function table() {
    const q = $("#q").value.trim().toLowerCase();
    const qd = q.toUpperCase();
    $("#table thead").innerHTML = `<tr>${COLS.map(([c, t]) => `<th scope="col"><button type="button" data-c="${c}" aria-sort="${sortK === c ? (sortDir > 0 ? "ascending" : "descending") : "none"}">${t}${sortK === c ? (sortDir > 0 ? " ↑" : " ↓") : ""}</button></th>`).join("")}</tr>`;
    let rows = R.filter((h) => !q || h.name.toLowerCase().includes(q) || dOf(h) === qd);
    rows.sort((a, b) => { const x = cell(a, sortK), y = cell(b, sortK); return (typeof x === "string" ? x.localeCompare(y) : x - y) * sortDir || a.rank - b.rank; });
    const many = !q && !showAll && rows.length > 25;
    if (many) rows = rows.slice(0, 25);
    $("#more").hidden = !many;
    $("#table tbody").innerHTML = rows.map((h) => `<tr><td>${h.rank}</td><th scope="row"><a class="js-map" href="#the-map" data-id="${h.id}">${esc(h.name)}</a></th><td class="d">${dOf(h) || "–"}</td><td class="o">${h.index}</td>${K.map((k) => `<td>${val(h, k)}</td>`).join("")}<td>${h.price ? X.money(h.price) : "–"}</td></tr>`).join("") ||
      `<tr><td colspan="${COLS.length}">No neighbourhood matches “${esc(q)}”.</td></tr>`;
    $("#table thead").querySelectorAll("button").forEach((b) => (b.onclick = () => {
      const c = b.dataset.c; if (sortK === c) sortDir = -sortDir; else { sortK = c; sortDir = c === "rank" || c === "name" || c === "district" ? 1 : -1; } table();
    }));
  }
  $("#q").addEventListener("input", table);
  $("#more").addEventListener("click", () => { showAll = true; table(); });
  table();

  document.addEventListener("click", (e) => {
    const a = e.target.closest(".js-map"); if (!a || !M) return;
    e.preventDefault(); showOnMap(a.dataset.id);
  });

  // ---------- CSV ----------
  function csv() {
    const safeCell = (v) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const head = ["rank", "neighbourhood", "trreb_district", "trreb_community", "overall", ...K, "eqao_pct", "crime_per_100k", "green_space_pct", "subway_within_800m", "kids_under_15_pct", "median_home_value_2021_k"];
    const lines = [head.join(",")].concat(R.map((h) => [h.rank, h.name, dOf(h), (HD[String(h.id)] || {}).c || "", h.index, ...K.map((k) => val(h, k)),
      h.facts && h.facts.eqao, h.facts && h.facts.crimePer100k, h.facts && h.facts.greenPct, h.facts && h.facts.subway ? "yes" : "no", h.facts && h.facts.kidsPct, h.price].map(safeCell).join(",")));
    lines.push("", safeCell("Source: The NeighbourhoodFit Index 2026 (" + X.SITE + "toronto-index.html), Jason Pittelli, Realtor®, Bosley Real Estate Ltd., Brokerage. Scores 10-100 = rank among Toronto's " + N + " neighbourhoods."));
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "neighbourhoodfit-index-2026-toronto.csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  $("#csv").addEventListener("click", csv);
  $("#csv-top").addEventListener("click", csv);

  // ---------- Links, embed, citation ----------
  $("#cta-quiz").href = X.link("./", {}, DEF);
  $("#nav-quiz").href = X.link("./", {}, DEF);
  $("#cta-listings").href = X.link("listings.html", {}, DEF);
  const credit = X.SITE + "toronto-index.html?utm_source=embed&amp;utm_medium=backlink&amp;utm_campaign=index2026";
  const code = `<iframe src="${X.SITE}embed/toronto-top10.html" title="The NeighbourhoodFit Index 2026: top 10 Toronto neighbourhoods" width="100%" height="660" style="border:0;max-width:560px" loading="lazy"></iframe>\n<p>Source: <a href="${credit}">The NeighbourhoodFit Index 2026</a> by Jason Pittelli, Realtor®, Bosley Real Estate Ltd., Brokerage</p>`;
  const cite = `Source: The NeighbourhoodFit Index 2026 (${X.SITE}toronto-index.html) by Jason Pittelli, Realtor®, Bosley Real Estate Ltd., Brokerage, built ${$("#built").textContent} from open public data.`;
  $("#embed-code").value = code; $("#cite").value = cite;
  const copier = (btn, ta, text, label) => $(btn).addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(text); } catch { $(ta).select(); document.execCommand("copy"); }
    $(btn).textContent = "Copied ✓"; setTimeout(() => ($(btn).textContent = label), 2000);
  });
  copier("#copy", "#embed-code", code, "Copy embed code");
  copier("#copy-cite", "#cite", cite, "Copy citation");

  // Structured data, so search engines can read the list.
  const s = document.createElement("script");
  s.type = "application/ld+json";
  s.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: "The NeighbourhoodFit Index 2026: top 10 Toronto neighbourhoods", itemListOrder: "https://schema.org/ItemListOrderDescending",
    itemListElement: top10.map((h) => ({ "@type": "ListItem", position: h.rank, name: h.name, url: X.SITE + "toronto-index.html#hood-" + h.id })) });
  document.head.appendChild(s);

  // Links like toronto-index.html#hood-99 (from the widget) jump to that neighbourhood. Anything else is ignored.
  const m = /^#(hood-\d+)$/.exec(location.hash);
  const target = m && document.getElementById(m[1]);
  if (target) target.scrollIntoView();
})();

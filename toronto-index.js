// Renders the NeighbourhoodFit Index page (toronto-index.html): stats, map, findings, the A to Z table.
// Every number is worked out from data/neighbourhoods.js when the page loads.
// Nothing here puts areas in order by score: the table is A to Z and factor buttons only filter it.
(() => {
  const X = window.NFIndex, $ = (s) => document.querySelector(s);
  if (!X || !X.areas.length) {
    $("#findings").innerHTML = '<p class="small">The Index could not load. Please refresh, or <a href="explore.html">open the map</a>.</p>';
    return;
  }
  const A = X.areas, N = A.length, K = X.keys, esc = X.esc;
  // Leads that start here show utm_source=index unless the visitor arrived with their own tags.
  const DEF = { utm_source: "index", utm_campaign: "index2026" };
  const HD = window.HOOD_DISTRICT || {};
  const dOf = (h) => (HD[String(h.id)] || {}).d || "";

  document.querySelectorAll(".js-n").forEach((e) => (e.textContent = N));
  $("#built").textContent = X.builtText;

  // ---------- Stats and findings ----------
  const F = X.findings();
  const sub = A.filter((h) => h.facts && h.facts.subway).length;
  $("#stats").innerHTML = [[N, "neighbourhoods"], [K.length, "factors"], [sub, "with a subway station within 800 m"], [new Set(A.map(dOf).filter(Boolean)).size || "–", "TRREB districts"]]
    .map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join("");
  $("#findings").innerHTML = F.map((f) => {
    const max = Math.max(...f.rows.map((r) => r.v), 1);
    return `<article class="ng-find"><h3>${esc(f.head)}.</h3><p>${esc(f.text)}</p>
      <div class="ng-chart" role="img" aria-label="${esc(f.chartTitle + ": " + f.rows.map((r) => r.label + ", " + f.fmt(r.v)).join("; "))}">${f.rows.map((r) =>
        `<div class="ng-crow"><span>${esc(r.label)}</span><i><b style="width:${Math.max(2, Math.round((r.v / max) * 100))}%"></b></i><em>${r.v}</em></div>`).join("")}</div>
      <p class="ti-src">Number of neighbourhoods. Source: ${esc(f.src)}.</p></article>`;
  }).join("");

  // ---------- Map ----------
  const reportUrl = (h, cat) => X.link("./", { priorities: cat === "overall" ? "" : cat, hood: h.id }, DEF);
  let filter = null, ready = false;
  const M = window.NFMap && window.NFMap({
    mapEl: $("#m-map"), tabsEl: $("#m-tabs"), districtBtnEl: $("#m-dbtn"), infoEl: $("#m-info"), resetEl: $("#m-reset"),
    legendTextEl: $("#m-leg"), swatchEl: $("#m-swatch"), reportUrl,
    base: "#e3e9f2", lit: "#f5b648", edge: "#ffffff", pick: "#0f1b2d", districtColor: "#0f1b2d",
    onChange: ({ cat }) => { if (cat !== filter) { filter = cat; if (ready) table(); } }
  });
  if (!M) { $("#m-map").innerHTML = '<p class="small ti-mapfail">The map could not load. <a href="explore.html">Open the Explore map</a>.</p>'; $("#m-tabs").hidden = true; }
  const showOnMap = (id) => { if (!M) return; $("#the-map").scrollIntoView({ behavior: "smooth" }); M.select(Number(id)); };

  // ---------- Table: A to Z, factor filter, search ----------
  const COLS = [["name", "Area", true], ["district", "District", true], ["stands", "Stands out for"], ["green", "Green space"], ["subway", "Subway within 800 m"], ["schools", "Schools within 1 km"], ["eqao", "EQAO"], ["kids", "Under 15"]];
  let sortK = "name", sortDir = 1, showAll = false;
  const dash = (v, u = "") => (v == null ? "–" : v + u);
  function setFilter(k) { filter = k; if (M) M.setCat(k); table(); }
  function table() {
    const q = $("#q").value.trim().toLowerCase(), qd = q.toUpperCase();
    $("#filters").innerHTML = `<button type="button" class="ng-chip" data-k="" aria-pressed="${filter ? "false" : "true"}">All</button>` +
      K.map((k) => `<button type="button" class="ng-chip" data-k="${k}" aria-pressed="${filter === k ? "true" : "false"}">${X.icon(k)}<span>${esc(X.short[k])}</span></button>`).join("");
    $("#filters").querySelectorAll("button").forEach((b) => (b.onclick = () => setFilter(b.dataset.k === filter ? null : b.dataset.k || null)));
    $("#table thead").innerHTML = `<tr>${COLS.map(([c, t, s]) => `<th scope="col"${s ? ` aria-sort="${sortK === c ? (sortDir > 0 ? "ascending" : "descending") : "none"}"` : ""}>${s ? `<button type="button" data-c="${c}">${t}${sortK === c ? (sortDir > 0 ? " A–Z" : " Z–A") : ""}</button>` : t}</th>`).join("")}</tr>`;
    let rows = A.filter((h) => (!filter || h.stands.includes(filter)) && (!q || h.name.toLowerCase().includes(q) || dOf(h) === qd));
    const key = (h) => (sortK === "district" ? dOf(h) || "~" : h.name);
    rows.sort((a, b) => key(a).localeCompare(key(b)) * sortDir || a.name.localeCompare(b.name));
    const total = rows.length, many = !q && !showAll && total > 25;
    if (many) rows = rows.slice(0, 25);
    $("#more").hidden = !many;
    $("#more").textContent = `Show all ${total} areas`;
    $("#count").textContent = total ? `Showing ${rows.length} of ${total} ${total === 1 ? "area" : "areas"}${filter ? ` that stand out for ${X.short[filter]}` : ""}.` : "";
    $("#table tbody").innerHTML = rows.map((h) => {
      const x = h.facts || {};
      return `<tr><th scope="row"><a class="js-map" href="#the-map" data-id="${h.id}">${esc(h.name)}</a></th><td class="d">${dOf(h) || "–"}</td>` +
        `<td class="st">${h.stands.map((k) => `<span${k === filter ? ' class="on"' : ""}>${esc(X.short[k])}</span>`).join("")}</td>` +
        `<td>${dash(x.greenPct, "%")}</td><td>${x.subway == null ? "–" : x.subway ? "Yes" : "No"}</td><td>${dash(x.schoolsNearby)}</td><td>${dash(x.eqao, "%")}</td><td>${dash(x.kidsPct, "%")}</td></tr>`;
    }).join("") || `<tr><td colspan="${COLS.length}">No neighbourhood matches “${esc(q)}”.</td></tr>`;
    $("#table thead").querySelectorAll("button").forEach((b) => (b.onclick = () => {
      const c = b.dataset.c; if (sortK === c) sortDir = -sortDir; else { sortK = c; sortDir = 1; } table();
    }));
  }
  $("#q").addEventListener("input", table);
  $("#more").addEventListener("click", () => { showAll = true; table(); });
  // Deep link: toronto-index.html?stands=parks#all
  const pre = new URLSearchParams(location.search).get("stands");
  ready = true;
  if (K.includes(pre)) setFilter(pre); else table();

  document.addEventListener("click", (e) => {
    const a = e.target.closest(".js-map"); if (!a || !M) return;
    e.preventDefault(); showOnMap(a.dataset.id);
  });

  // ---------- CSV ----------
  $("#csv").addEventListener("click", X.csv);
  $("#csv-top").addEventListener("click", X.csv);

  // ---------- Links, embed, citation ----------
  ["#cta-quiz", "#nav-quiz", "#hero-quiz"].forEach((s) => ($(s).href = X.link("./", {}, DEF)));
  $("#cta-listings").href = X.link("listings.html", {}, DEF);
  const credit = X.SITE + "toronto-index.html?utm_source=embed&amp;utm_medium=backlink&amp;utm_campaign=index2026";
  const code = `<iframe src="${X.SITE}embed/toronto-top10.html" title="The NeighbourhoodFit Index 2026: find your fit in Toronto" width="100%" height="660" style="border:0;max-width:560px" loading="lazy"></iframe>\n<p>Source: <a href="${credit}">The NeighbourhoodFit Index 2026</a> by ${X.BROKER}</p>`;
  $("#embed-code").value = code; $("#cite").value = X.cite;
  const copier = (btn, ta, text, label) => $(btn).addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(text); } catch { $(ta).select(); document.execCommand("copy"); }
    $(btn).textContent = "Copied"; setTimeout(() => ($(btn).textContent = label), 2000);
  });
  copier("#copy", "#embed-code", code, "Copy embed code");
  copier("#copy-cite", "#cite", X.cite, "Copy citation");

  // Structured data: a dataset, not an ordered list.
  const s = document.createElement("script");
  s.type = "application/ld+json";
  s.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Dataset", name: "The NeighbourhoodFit Index 2026: Toronto neighbourhoods, A to Z",
    description: `What each of Toronto's ${N} neighbourhoods stands out for, with plain facts from open public data.`, url: X.SITE + "toronto-index.html",
    isAccessibleForFree: true, spatialCoverage: "Toronto, Ontario, Canada", dateModified: X.built || undefined,
    creator: { "@type": "Person", name: "Jason Pittelli", jobTitle: "Realtor®", worksFor: { "@type": "Organization", name: "Bosley Real Estate Ltd., Brokerage" } } });
  document.head.appendChild(s);

  // Old links like toronto-index.html#hood-99 (from the earlier widget and press kit) open that area on the map.
  const m = /^#hood-(\d+)$/.exec(location.hash);
  if (m) showOnMap(m[1]);
})();

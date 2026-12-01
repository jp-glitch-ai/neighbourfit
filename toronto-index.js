// Renders the NeighbourhoodFit Index page (toronto-index.html) from index-core.js.
(() => {
  const X = window.NFIndex, $ = (s) => document.querySelector(s);
  if (!X || !X.ranked.length) {
    $("#list").innerHTML = '<li class="small">The Index could not load. Please refresh, or <a href="explore.html">open the map</a>.</li>';
    return;
  }
  // Leads that start here show utm_source=index unless the visitor arrived with their own tags.
  const DEF = { utm_source: "index", utm_campaign: "index2026" };
  $("#n-count").textContent = X.ranked.length;
  if (X.built) $("#built").textContent = new Date(X.built + "T12:00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });

  const top = X.ranked.slice(0, 10);
  $("#list").innerHTML = top.map((h) => {
    const st = X.strengths(h);
    const mapUrl = X.link("explore.html", { hood: h.id }, DEF);
    return `<li class="ti-item" id="hood-${h.id}">
      <span class="ti-rank">${h.rank}</span>
      <div class="ti-body">
        <h3>${X.esc(h.name)}</h3>
        <p class="ti-meta">${h.price ? "Median home value ≈ " + X.money(h.price) + " (2021 Census)" : ""}</p>
        <div class="ti-chips">${st.map((s) => `<span>${X.esc(s.label)} ${s.v.toFixed(1)}</span>`).join("")}</div>
        <a class="ti-link" href="${X.esc(mapUrl)}">See it on the map →</a>
      </div>
      <div class="ti-score"><b>${h.index}</b><small>/100</small></div>
    </li>`;
  }).join("");
  $("#cta-quiz").href = X.link("./", {}, DEF);
  $("#cta-map").href = X.link("explore.html", {}, DEF);
  $("#nav-map").href = X.link("explore.html", {}, DEF);
  $("#nav-quiz").href = X.link("./", {}, DEF);

  // Embed code for other sites: the widget plus a credit line linking back here.
  const credit = X.SITE + "toronto-index.html?utm_source=embed&amp;utm_medium=backlink&amp;utm_campaign=index2026";
  const code = `<iframe src="${X.SITE}embed/toronto-top10.html" title="The NeighbourhoodFit Index 2026: top 10 Toronto neighbourhoods" width="100%" height="660" style="border:0;max-width:560px" loading="lazy"></iframe>\n<p>Source: <a href="${credit}">The NeighbourhoodFit Index 2026</a> by Jason Pittelli, Realtor®, Bosley Real Estate Ltd., Brokerage</p>`;
  $("#embed-code").value = code;
  $("#copy").addEventListener("click", async () => {
    const b = $("#copy");
    try { await navigator.clipboard.writeText(code); }
    catch { $("#embed-code").select(); document.execCommand("copy"); }
    b.textContent = "Copied ✓";
    setTimeout(() => (b.textContent = "Copy embed code"), 2000);
  });

  // Structured data, so search engines can read the list.
  const ld = {
    "@context": "https://schema.org", "@type": "ItemList",
    name: "The NeighbourhoodFit Index 2026: top 10 Toronto neighbourhoods",
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    itemListElement: top.map((h) => ({ "@type": "ListItem", position: h.rank, name: h.name, url: X.SITE + "toronto-index.html#hood-" + h.id }))
  };
  const s = document.createElement("script");
  s.type = "application/ld+json"; s.textContent = JSON.stringify(ld);
  document.head.appendChild(s);

  // Links like toronto-index.html#hood-99 (from the widget) jump to that neighbourhood. Anything else is ignored.
  const m = /^#(hood-\d+)$/.exec(location.hash);
  const target = m && document.getElementById(m[1]);
  if (target) target.scrollIntoView();
})();

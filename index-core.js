// The NeighbourhoodFit Index: all 158 neighbourhoods ranked on the 8 factors in data/neighbourhoods.js,
// every factor weighted the same. Shared by toronto-index.html and embed/toronto-top10.html.
(() => {
  const H = window.NEIGHBOURHOODS || [], F = window.FACTORS || [];
  const keys = F.map((f) => f.key);
  const label = Object.fromEntries(F.map((f) => [f.key, f.label]));
  const SHORT = { schools: "Schools", safety: "Safety", transit: "Transit", parks: "Parks", walk: "Walkability", nightlife: "Restaurants", quiet: "Quiet", family: "Families" };
  const avg = (h) => keys.reduce((a, k) => a + h[k], 0) / keys.length; // 1-10
  const ranked = H.map((h) => ({ h, s: avg(h) }))
    .sort((a, b) => b.s - a.s || a.h.name.localeCompare(b.h.name))
    .map((x, i) => Object.assign({}, x.h, { index: Math.round(x.s * 10), rank: i + 1 }));
  const strengths = (h, n = 3) => keys.map((k) => ({ k, label: SHORT[k] || label[k], v: h[k] }))
    .sort((a, b) => b.v - a.v || a.k.localeCompare(b.k)).slice(0, n);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (k) => (k >= 1000 ? `$${(k / 1000).toFixed(2)}M` : `$${k}K`);
  const SITE = "https://jp-glitch-ai.github.io/neighbourfit/";

  // Every link into the quiz or the map keeps where the visitor came from (UTM tags, gclid),
  // so a lead's source and campaign columns in the Leads Sheet show it. `defaults` fill gaps only.
  function link(path, params, defaults) {
    const u = new URL(path, document.baseURI), q = new URLSearchParams(location.search);
    Object.entries(params || {}).forEach(([k, v]) => v != null && v !== "" && u.searchParams.set(k, v));
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "gclid"].forEach((k) => {
      const v = q.get(k) || (defaults || {})[k];
      if (v) u.searchParams.set(k, v);
    });
    return u.toString();
  }

  window.NFIndex = { ranked, strengths, label, esc, money, link, SITE, keys, short: SHORT, built: (window.DATA_META || {}).built };
})();

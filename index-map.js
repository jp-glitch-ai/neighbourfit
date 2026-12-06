// Category map shared by toronto-index.html and embed/hero-map.html.
// All 158 neighbourhoods shaded by one category at a time (Overall or one of the 8 factors).
// Needs Leaflet, data/neighbourhoods.js, data/boundaries.js and index-core.js loaded first.
// Returns null if anything is missing, so the page can show its own fallback.
window.NFMap = function (o) {
  const X = window.NFIndex, B = window.BOUNDARIES, L = window.L;
  if (!X || !X.ranked.length || !B || !L || !o.mapEl) return null;
  const CATS = [["overall", "Overall"], ...X.keys.map((k) => [k, X.short[k]])];
  const NAME = Object.fromEntries(CATS);
  const val = (h, c) => (c === "overall" ? h.index : Math.round(h[c] * 10));
  const RAMP = ["#e8eef9", "#c3d3f1", "#8fadea", "#5582de", "#2357d6", "#173d9e", "#0f1b2d"];
  const order = {};
  CATS.forEach(([c]) => { order[c] = [...X.ranked].sort((a, b) => val(b, c) - val(a, c) || a.rank - b.rank); });
  const byId = Object.fromEntries(X.ranked.map((h) => [h.id, h]));
  let cat = NAME[o.cat] ? o.cat : "overall", sel = null, userMoved = false, fitting = false;

  const map = L.map(o.mapEl, { preferCanvas: true, zoomControl: false, scrollWheelZoom: false, zoomSnap: 0.25, minZoom: 9, maxZoom: 16 });
  L.control.zoom({ position: "topright" }).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> · City of Toronto · TTC · Toronto Police Service', maxZoom: 19 }).addTo(map);
  const layers = new Map();
  X.ranked.forEach((h) => {
    const g = B[String(h.id)]; if (!g) return;
    const l = L.geoJSON({ type: "MultiPolygon", coordinates: g }, { style: { color: "#fff", weight: 1, fillOpacity: 0.82 } })
      .bindTooltip(() => `${X.esc(h.name)} · ${NAME[cat]} ${val(h, cat)}`, { sticky: true })
      .on("click", () => select(h, true)).addTo(map);
    layers.set(h.id, l);
  });
  const all = L.featureGroup([...layers.values()]);
  map.on("dragstart zoomstart", () => { if (!fitting) userMoved = true; });
  function fit(force) {
    map.invalidateSize(); const s = map.getSize(); if (!s.x || !s.y) return;
    if (!force && (userMoved || sel)) return;
    fitting = true;
    map.fitBounds(all.getBounds(), { paddingTopLeft: o.padTL ? o.padTL(s) : [10, 10], paddingBottomRight: o.padBR ? o.padBR(s) : [10, 10], animate: false });
    fitting = false;
  }
  map.setView([43.72, -79.38], 10);
  if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(o.mapEl);
  window.addEventListener("load", () => fit()); requestAnimationFrame(() => fit());
  if (o.resetEl) o.resetEl.onclick = () => { sel = null; userMoved = false; map.closePopup(); fit(true); paint(); };
  if (o.rampEl) o.rampEl.innerHTML = RAMP.map((c) => `<i style="background:${c}"></i>`).join("");

  function tabs() {
    if (!o.tabsEl) return;
    o.tabsEl.innerHTML = "";
    CATS.forEach(([c, t]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "nfm-tab"; b.textContent = t; b.setAttribute("aria-pressed", c === cat ? "true" : "false");
      b.onclick = () => { cat = c; paint(); };
      o.tabsEl.appendChild(b);
    });
  }
  function info() {
    if (!o.infoEl) return;
    if (!sel) { o.infoEl.innerHTML = `<p class="nfm-hint">${o.hint || "Tap an area to see its scores."}</p>`; return; }
    const h = sel;
    o.infoEl.innerHTML = `<div class="nfm-head"><b>${X.esc(h.name)}</b><span>#${h.rank} of ${X.ranked.length} overall</span></div>` +
      `<div class="nfm-bars">${CATS.map(([c, t]) => `<div class="nfm-bar${c === cat ? " on" : ""}"><span>${t}</span><i><em style="width:${val(h, c)}%"></em></i><b>${val(h, c)}</b></div>`).join("")}</div>` +
      (h.price ? `<p class="nfm-price">Median home value ≈ ${X.money(h.price)} (2021 Census)</p>` : "") +
      (o.reportUrl ? `<a class="nfm-cta" href="${X.esc(o.reportUrl(h, cat))}" target="${o.target || "_self"}">Get my free report on ${X.esc(h.name)} →</a>` : "");
  }
  function paint() {
    tabs();
    const n = order[cat].length;
    order[cat].forEach((h, i) => {
      const l = layers.get(h.id); if (!l) return;
      const on = sel && sel.id === h.id;
      l.setStyle({ fillColor: RAMP[Math.min(RAMP.length - 1, Math.floor((1 - i / n) * RAMP.length))], weight: on ? 3 : 1, color: on ? "#b58e43" : "#fff" });
    });
    if (sel && layers.get(sel.id)) layers.get(sel.id).bringToFront();
    if (o.legendTitleEl) o.legendTitleEl.textContent = NAME[cat];
    if (o.listEl) {
      o.listEl.innerHTML = order[cat].slice(0, o.listN || 5).map((h, i) => `<li><button type="button" class="nfm-row${sel && sel.id === h.id ? " sel" : ""}" data-id="${h.id}"><span class="r">${i + 1}</span><span class="n">${X.esc(h.name)}</span><span class="s">${val(h, cat)}</span></button></li>`).join("");
      o.listEl.querySelectorAll("button").forEach((b) => { b.onclick = () => select(byId[b.dataset.id], true); });
    }
    info();
    if (o.onChange) o.onChange({ cat, sel });
  }
  function select(h, fly) {
    sel = h; userMoved = true;
    const l = layers.get(h.id);
    if (fly && l) map.flyToBounds(l.getBounds(), { padding: [40, 40], maxZoom: 13, duration: 0.6 });
    paint();
  }
  paint();
  return { select: (id) => byId[id] && select(byId[id], true), setCat: (c) => { if (NAME[c]) { cat = c; paint(); } }, state: () => ({ cat, sel }), map, CATS, val };
};

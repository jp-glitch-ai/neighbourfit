// Category map shared by toronto-index.html and embed/hero-map.html.
// A clean map card: only the 158 neighbourhood shapes (no street map behind them), shaded by one
// category at a time (Overall or one of the 8 factors), in homeistoronto.ca's navy and blues.
// Needs Leaflet, data/neighbourhoods.js, data/boundaries.js and index-core.js loaded first.
// Returns null if anything is missing, so the page can show its own fallback.
window.NFMap = function (o) {
  const X = window.NFIndex, B = window.BOUNDARIES, L = window.L;
  if (!X || !X.ranked.length || !B || !L || !o.mapEl) return null;
  const CATS = [["overall", "Overall"], ...X.keys.map((k) => [k, X.short[k]])];
  const NAME = Object.fromEntries(CATS);
  const val = (h, c) => (c === "overall" ? h.index : Math.round(h[c] * 10));
  // homeistoronto.ca brand: navy #0f1b2d to brand blue #2357d6 to light blue #9cc0ff.
  const RAMP = o.ramp || ["#1d2b40", "#1f3a68", "#204a94", "#2357d6", "#4f7fe6", "#7ba3f1", "#9cc0ff"];
  // TRREB-style districts (data/districts.js), optional.
  const HD = window.HOOD_DISTRICT || {}, DB = window.DISTRICTS, DL = window.DISTRICT_LABELS || {};
  const dist = (h) => HD[String(h.id)] || null;
  const EDGE = o.edge || "#0f1b2d", PICK = o.pick || "#ffffff";
  const order = {};
  CATS.forEach(([c]) => { order[c] = [...X.ranked].sort((a, b) => val(b, c) - val(a, c) || a.rank - b.rank); });
  const byId = Object.fromEntries(X.ranked.map((h) => [h.id, h]));
  let cat = NAME[o.cat] ? o.cat : "overall", sel = null, userMoved = false, fitting = false;

  const map = L.map(o.mapEl, { preferCanvas: true, zoomControl: false, attributionControl: false, scrollWheelZoom: false, zoomSnap: 0.25, minZoom: 9, maxZoom: 15 });
  if (o.zoomButtons !== false) L.control.zoom({ position: o.zoomPos || "bottomright" }).addTo(map);
  if (o.tiles) L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(map);
  const layers = new Map();
  const colorOf = {};
  X.ranked.forEach((h) => {
    const g = B[String(h.id)]; if (!g) return;
    const l = L.geoJSON({ type: "MultiPolygon", coordinates: g }, { style: { color: EDGE, weight: 0.8, fillOpacity: 1 } })
      .bindTooltip(() => `<b>${X.esc(h.name)}</b>${dist(h) ? ` <span class="nfm-d">${dist(h).d}</span>` : ""}<br>${NAME[cat]} ${val(h, cat)} · #${rankIn(h, cat)} of ${X.ranked.length}`, { sticky: true, className: "nfm-tip" })
      .on("click", () => select(h, true))
      .on("mouseover", () => { if (!(sel && sel.id === h.id)) l.setStyle({ weight: 2, color: PICK }); l.bringToFront(); if (sel && layers.get(sel.id)) layers.get(sel.id).bringToFront(); })
      .on("mouseout", () => { if (!(sel && sel.id === h.id)) l.setStyle({ weight: 0.8, color: EDGE }); })
      .addTo(map);
    layers.set(h.id, l);
  });
  const rankIn = (h, c) => order[c].indexOf(h) + 1;
  const all = L.featureGroup([...layers.values()]);

  // District layer: outlines and codes (E01, C08, W02...) drawn over the neighbourhoods. Off until switched on.
  let dLayer = null, dOn = !!o.districtsOn;
  if (DB && o.districtBtnEl) {
    dLayer = L.layerGroup();
    Object.entries(DB).forEach(([d, g]) => {
      L.geoJSON({ type: "MultiPolygon", coordinates: g }, { interactive: false, style: { fill: false, color: "#ffffff", weight: 2.2, opacity: 0.95 } }).addTo(dLayer);
      if (DL[d]) L.marker(DL[d], { interactive: false, keyboard: false, icon: L.divIcon({ className: "nfm-dlabel", html: d, iconSize: [40, 18], iconAnchor: [20, 9] }) }).addTo(dLayer);
    });
    const setD = (on) => { dOn = on; if (on) dLayer.addTo(map); else dLayer.remove(); o.districtBtnEl.setAttribute("aria-pressed", on ? "true" : "false"); };
    o.districtBtnEl.hidden = false;
    o.districtBtnEl.onclick = () => setD(!dOn);
    setD(dOn);
  } else if (o.districtBtnEl) o.districtBtnEl.hidden = true;
  map.on("dragstart zoomstart", () => { if (!fitting) userMoved = true; });
  function fit(force) {
    map.invalidateSize(); const s = map.getSize(); if (!s.x || !s.y) return;
    if (!force && (userMoved || sel)) return;
    fitting = true;
    map.fitBounds(all.getBounds(), { paddingTopLeft: o.padTL ? o.padTL(s) : [12, 12], paddingBottomRight: o.padBR ? o.padBR(s) : [12, 12], animate: false });
    fitting = false;
  }
  fitting = true; map.setView([43.72, -79.38], 10); fitting = false;
  if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(o.mapEl);
  window.addEventListener("load", () => fit()); requestAnimationFrame(() => fit());
  if (o.resetEl) o.resetEl.onclick = () => { sel = null; userMoved = false; fit(true); paint(); };
  if (o.rampEl) o.rampEl.style.background = `linear-gradient(90deg, ${RAMP.join(", ")})`;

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
    const dd = dist(h);
    o.infoEl.innerHTML = `<div class="nfm-head"><b>${X.esc(h.name)}</b><span>#${h.rank} of ${X.ranked.length} overall</span></div>` +
      (dd ? `<p class="nfm-dist">TRREB district <b>${dd.d}</b> · ${X.esc(dd.c)}</p>` : "") +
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
      colorOf[h.id] = RAMP[Math.min(RAMP.length - 1, Math.floor((1 - i / n) * RAMP.length))];
      l.setStyle({ fillColor: colorOf[h.id], weight: on ? 3 : 0.8, color: on ? PICK : EDGE });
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
    if (fly && l) map.flyToBounds(l.getBounds(), { padding: [60, 60], maxZoom: 13, duration: 0.6 });
    paint();
  }
  paint();
  return { dist, select: (id) => byId[id] && select(byId[id], true), setCat: (c) => { if (NAME[c]) { cat = c; paint(); } }, state: () => ({ cat, sel }), map, CATS, val };
};

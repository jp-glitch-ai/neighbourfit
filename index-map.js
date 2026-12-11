// Map engine for toronto-index.html (the old embed/hero-map.html also still calls it).
// A clean map card: only the 158 neighbourhood shapes, no street map behind them.
// Press a factor button: the areas that have that factor among their own three strongest light up.
// All other areas stay one calm colour. No numbers, no order, no "more / less" colour scale (Jason, Dec 10, 2026).
// Needs Leaflet, data/neighbourhoods.js, data/boundaries.js and index-core.js loaded first.
// Returns null if anything is missing, so the page can show its own fallback.
window.NFMap = function (o) {
  const X = window.NFIndex, B = window.BOUNDARIES, L = window.L;
  if (!X || !X.areas || !X.areas.length || !B || !L || !o.mapEl) return null;
  const CATS = X.keys.map((k) => [k, X.short[k]]);
  const NAME = Object.fromEntries(CATS);
  // TRREB-style districts (data/districts.js), optional.
  const HD = window.HOOD_DISTRICT || {}, DB = window.DISTRICTS, DL = window.DISTRICT_LABELS || {};
  const dist = (h) => HD[String(h.id)] || null;
  // Colours: defaults suit a dark card. toronto-index.html passes a light set.
  const BASE = o.base || "#1d2b40", LIT = o.lit || "#f5b648", EDGE = o.edge || "#0f1b2d", PICK = o.pick || "#ffffff", DCOL = o.districtColor || "#ffffff";
  const byId = Object.fromEntries(X.areas.map((h) => [h.id, h]));
  const stands = (h) => h.stands.map((k) => NAME[k]).join(" · ");
  const isLit = (h) => !!cat && h.stands.includes(cat);
  let cat = NAME[o.cat] ? o.cat : null, sel = null, userMoved = false, fitting = false;

  const map = L.map(o.mapEl, { preferCanvas: true, zoomControl: false, attributionControl: false, scrollWheelZoom: false, zoomSnap: 0.25, minZoom: 9, maxZoom: 15 });
  if (o.zoomButtons !== false) L.control.zoom({ position: o.zoomPos || "bottomright" }).addTo(map);
  if (o.tiles) L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(map);
  const layers = new Map();
  X.areas.forEach((h) => {
    const g = B[String(h.id)]; if (!g) return;
    const l = L.geoJSON({ type: "MultiPolygon", coordinates: g }, { style: { color: EDGE, weight: 0.8, fillColor: BASE, fillOpacity: 1 } })
      .bindTooltip(() => `<b>${X.esc(h.name)}</b>${dist(h) ? ` <span class="nfm-d">${X.esc(dist(h).d)}</span>` : ""}<br>Stands out for: ${X.esc(stands(h))}`, { sticky: true, className: "nfm-tip" })
      .on("click", () => select(h, true))
      .on("mouseover", () => { if (!(sel && sel.id === h.id)) l.setStyle({ weight: 2, color: PICK }); l.bringToFront(); if (sel && layers.get(sel.id)) layers.get(sel.id).bringToFront(); })
      .on("mouseout", () => { if (!(sel && sel.id === h.id)) l.setStyle({ weight: 0.8, color: EDGE }); })
      .addTo(map);
    layers.set(h.id, l);
  });
  if (!layers.size) { map.remove(); return null; }
  const all = L.featureGroup([...layers.values()]);

  // District layer: outlines and codes (E01, C08, W02...) drawn over the neighbourhoods. Off until switched on.
  let dLayer = null, dOn = !!o.districtsOn;
  if (DB && o.districtBtnEl) {
    dLayer = L.layerGroup();
    Object.entries(DB).forEach(([d, g]) => {
      L.geoJSON({ type: "MultiPolygon", coordinates: g }, { interactive: false, style: { fill: false, color: DCOL, weight: 2.2, opacity: 0.95 } }).addTo(dLayer);
      if (DL[d]) L.marker(DL[d], { interactive: false, keyboard: false, icon: L.divIcon({ className: "nfm-dlabel", html: X.esc(d), iconSize: [40, 18], iconAnchor: [20, 9] }) }).addTo(dLayer);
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
  if (o.rampEl) o.rampEl.style.background = LIT;

  function tabs() {
    if (!o.tabsEl) return;
    o.tabsEl.innerHTML = "";
    CATS.forEach(([c, t]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "nfm-tab"; b.innerHTML = X.icon(c) + `<span>${X.esc(t)}</span>`; b.setAttribute("aria-pressed", c === cat ? "true" : "false");
      b.onclick = () => { cat = c === cat ? null : c; paint(); };
      o.tabsEl.appendChild(b);
    });
  }
  function info() {
    if (!o.infoEl) return;
    if (!sel) { o.infoEl.innerHTML = `<p class="nfm-hint">${o.hint || "Tap an area to see what it stands out for."}</p>`; return; }
    const h = sel, dd = dist(h);
    o.infoEl.innerHTML = `<div class="nfm-head"><b>${X.esc(h.name)}</b></div>` +
      (dd ? `<p class="nfm-dist">TRREB district <b>${X.esc(dd.d)}</b> · ${X.esc(dd.c)}</p>` : "") +
      `<p class="nfm-stand"><span>Stands out for</span> ${h.stands.map((k) => `<em>${X.icon(k)}${X.esc(NAME[k])}</em>`).join("")}</p>` +
      `<ul class="nfm-facts">${X.facts(h, true).map((f) => `<li>${X.esc(f.text)}</li>`).join("")}</ul>` +
      (o.reportUrl ? `<a class="nfm-cta" href="${X.esc(o.reportUrl(h, cat || "overall"))}" target="${o.target || "_self"}">Get my free report on ${X.esc(h.name)}</a>` : "");
  }
  function paint() {
    tabs();
    X.areas.forEach((h) => {
      const l = layers.get(h.id); if (!l) return;
      const on = sel && sel.id === h.id;
      l.setStyle({ fillColor: isLit(h) ? LIT : BASE, weight: on ? 3 : 0.8, color: on ? PICK : EDGE });
    });
    if (sel && layers.get(sel.id)) layers.get(sel.id).bringToFront();
    const text = cat ? `Lit up: areas that stand out for ${NAME[cat]}.` : (o.idleText || "Press a button to light up the map.");
    if (o.legendTextEl) o.legendTextEl.textContent = text;
    if (o.legendTitleEl) o.legendTitleEl.textContent = cat ? NAME[cat] : "";
    if (o.swatchEl) o.swatchEl.hidden = !cat;
    if (o.listEl) {
      // Optional short list of lit areas, A to Z, with no numbers.
      const rows = cat ? X.areas.filter(isLit).slice(0, o.listN || 5) : [];
      o.listEl.innerHTML = rows.map((h) => `<li><button type="button" class="nfm-row${sel && sel.id === h.id ? " sel" : ""}" data-id="${h.id}"><span class="n">${X.esc(h.name)}</span></button></li>`).join("");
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
  return {
    dist, map, CATS,
    select: (id) => byId[id] && select(byId[id], true),
    setCat: (c) => { const next = NAME[c] ? c : null; if (next !== cat) { cat = next; paint(); } },
    state: () => ({ cat, sel })
  };
};

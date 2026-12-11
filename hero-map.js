// Homepage hero map for homeistoronto.ca (embed/hero-map.html, shown in an iframe at the top of the homepage).
// The whole box is a map of Toronto. Push-button keys light up areas that stand out for up to 3 factors
// (same idea as match() in explore.js: the average of the picked factor scores). No numbers or ordinals are
// shown anywhere: lit areas are roughly the top third, in one brand blue; all other Toronto areas stay white.
// Everything outside Toronto sits under a white veil, so the city reads first.
// One call to action: "Build my plan" (config planUrl, else ../plan.html) with the picks and the area preset.
// Needs (all optional, the page degrades): Leaflet, config.js, data/neighbourhoods.js, data/boundaries.js,
// data/districts.js, index-core.js. Test from the console: NFHero.press("parks"), NFHero.select(66), NFHero.ctaHref().
(() => {
  "use strict";
  const W = window, D = document, $ = (s) => D.querySelector(s);
  const TAGS = [["utm_source", "homeistoronto"], ["utm_medium", "hero-map"], ["utm_campaign", "homepage"]];
  const RM = !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n) => Number(n).toLocaleString("en-CA");

  // ---------- icons: inline SVG line icons, stroke = currentColor ----------
  const svg = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const ICON = {
    parks: svg('<path d="M12 21v-6"/><path d="M12 3 6.5 11H9l-3.5 4.5h13L15 11h2.5z"/>'),
    safety: svg('<path d="M12 3 5 6v5.5c0 4.3 2.9 7.9 7 9.5 4.1-1.6 7-5.2 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>'),
    schools: svg('<path d="m2.5 9 9.5-4.5L21.5 9 12 13.5z"/><path d="M6.5 11v4.5c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3V11"/><path d="M21.5 9v5"/>'),
    transit: svg('<rect x="5.5" y="3" width="13" height="14" rx="3"/><path d="M5.5 10.5h13"/><path d="M9 14h.01M15 14h.01"/><path d="m8.5 20.5 1.5-3.5M15.5 20.5 14 17"/>'),
    walk: svg('<circle cx="13" cy="4.5" r="1.8"/><path d="m10.5 21 2-6 2.5 2.5V21"/><path d="m12.5 15-1-5.5"/><path d="M7.5 12.5 9 9l2.5-.5 2.5 2.5 3 1"/>'),
    nightlife: svg('<path d="M6.5 3v6a2 2 0 0 0 4 0V3"/><path d="M8.5 11v10"/><path d="M17.5 21V3c-2 1.2-3 3.6-3 6.5V13h3"/>'),
    quiet: svg('<path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z"/>'),
    family: svg('<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M12 17.2s-2.8-1.6-2.8-3.4a1.4 1.4 0 0 1 2.8-.6 1.4 1.4 0 0 1 2.8.6c0 1.8-2.8 3.4-2.8 3.4z"/>'),
    subway: svg('<path d="M3 12h18"/><circle cx="7.5" cy="12" r="2.2"/><circle cx="16.5" cy="12" r="2.2"/>'),
    "school-dots": svg('<circle cx="6" cy="7" r="1.6"/><circle cx="14" cy="5.5" r="1.6"/><circle cx="18" cy="13" r="1.6"/><circle cx="9" cy="14.5" r="1.6"/><circle cx="13.5" cy="19" r="1.6"/>'),
    districts: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="2" stroke-dasharray="3 2.6"/><path d="M12 3.5v17M3.5 12H12"/>'),
    reset: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>')
  };

  // ---------- keys ----------
  const FACTOR_KEYS = [
    ["parks", "Parks"], ["safety", "Safety"], ["schools", "Schools"], ["transit", "Transit"],
    ["walk", "Walkable"], ["nightlife", "Food and nightlife"], ["quiet", "Quiet"], ["family", "Families"]
  ];
  const OVERLAY_KEYS = [["subway", "Subway"], ["school-dots", "School dots"], ["districts", "TRREB districts"]];
  const LABEL = Object.fromEntries(FACTOR_KEYS);
  const isFactor = (k) => Object.prototype.hasOwnProperty.call(LABEL, k);
  const isOverlay = (k) => OVERLAY_KEYS.some(([o]) => o === k);

  // Live state (also exposed as NFHero.state for testers).
  const state = { picks: [], overlays: { subway: false, "school-dots": false, districts: false }, selected: null, mapReady: false };

  // ---------- analytics: only if a helper exists on this page; never throws ----------
  function track(name, params) {
    try {
      if (typeof W.track === "function") W.track(name, params);
      else if (typeof W.gtag === "function") W.gtag("event", name, params);
      else if (Array.isArray(W.dataLayer)) W.dataLayer.push(Object.assign({ event: name }, params));
    } catch (e) { /* analytics must never break the map */ }
  }
  function buzz() {
    // Only after a real tap: browsers block (and log) vibrate() before the visitor touches the page.
    try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(10); } catch (e) { /* not supported */ }
  }

  // ---------- call to action ----------
  function planBase() {
    const C = W.CONFIG || {};
    const p = typeof C.planUrl === "string" ? C.planUrl.trim() : "";
    try {
      // A relative planUrl in config.js is relative to the site root (this page lives in /embed/).
      return p ? new URL(p, new URL("../", location.href)) : new URL("../plan.html", location.href);
    } catch (e) { return null; }
  }
  function ctaHref() {
    const parts = [];
    if (state.picks.length) parts.push("priorities=" + state.picks.map(encodeURIComponent).join(","));
    if (state.selected != null) parts.push("hood=" + encodeURIComponent(state.selected));
    TAGS.forEach(([k, v]) => parts.push(k + "=" + encodeURIComponent(v)));
    const q = parts.join("&");
    const u = planBase();
    if (!u) return "../plan.html?" + q;
    u.search = (u.search && u.search.length > 1 ? u.search.slice(1) + "&" : "") + q;
    return u.toString();
  }
  const pickText = () => state.picks.map((k) => LABEL[k]).join(" + ");

  // ---------- data ----------
  const H = Array.isArray(W.NEIGHBOURHOODS) ? W.NEIGHBOURHOODS : [];
  const byId = new Map(H.map((h) => [h.id, h]));
  const HD = W.HOOD_DISTRICT || {};
  const META = W.DATA_META || {};
  const CRIME_YEARS = String(META.crimeYears || "2023-2025").replace(/\s*-\s*/, " to ");
  const nameOf = (id) => (byId.get(id) || {}).name || "";

  function strongest(h) {
    const X = W.NFIndex;
    let keys = null;
    try { if (X && typeof X.strengths === "function") keys = X.strengths(h, 3).map((s) => s.k); } catch (e) { keys = null; }
    if (!keys || keys.length !== 3) {
      keys = FACTOR_KEYS.map(([k]) => k).filter((k) => typeof h[k] === "number")
        .sort((a, b) => h[b] - h[a] || a.localeCompare(b)).slice(0, 3);
    }
    return keys.map((k) => LABEL[k] || k);
  }
  function facts(h) {
    const x = h.facts || {}, out = [];
    state.picks.forEach((k) => {
      if (k === "parks" && x.greenPct != null) out.push(`${x.greenPct}% green space`);
      if (k === "transit" && x.subway != null) out.push(`Subway station within 800 m: ${x.subway ? "yes" : "no"}`);
      if (k === "schools") {
        if (x.schoolsNearby != null) out.push(`${fmt(x.schoolsNearby)} ${x.schoolsNearby === 1 ? "school" : "schools"} within 1 km`);
        if (x.eqao != null) out.push(`EQAO: ${x.eqao}% met the provincial standard`);
      }
      if (k === "family" && x.kidsPct != null) out.push(`${x.kidsPct}% of residents are under 15`);
      if (k === "safety" && x.crimePer100k != null) out.push(`Reported crime: ${fmt(x.crimePer100k)} per 100,000 people a year (Toronto Police, ${CRIME_YEARS})`);
    });
    return out;
  }

  // ---------- DOM ----------
  const rail = $("#hm-rail"), keysEl = $("#hm-keys"), ovlEl = $("#hm-ovl"), legend = $("#hm-legend-text"), swatch = $("#hm-swatch");
  const cta = $("#hm-cta"), card = $("#hm-card"), fineD = $("#hm-fine-d");
  const keyBtn = {};
  function makeKey(parent, k, text, small) {
    const b = D.createElement("button");
    b.type = "button";
    b.className = "hm-key" + (small ? " sm" : "") + (k === "reset" ? " reset" : "");
    b.dataset.key = k;
    b.innerHTML = ICON[k] + `<span>${esc(text)}</span>`;
    if (k !== "reset") b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      buzz();
      if (k === "reset") { reset(); track("hero_map_key", { key: "reset" }); return; }
      press(k);
      track("hero_map_key", { key: k, pressed: k in state.overlays ? state.overlays[k] : state.picks.includes(k) });
    });
    parent.appendChild(b);
    keyBtn[k] = b;
  }
  if (keysEl) FACTOR_KEYS.forEach(([k, t]) => makeKey(keysEl, k, t, false));
  if (ovlEl) { OVERLAY_KEYS.forEach(([k, t]) => makeKey(ovlEl, k, t, true)); makeKey(ovlEl, "reset", "Reset", true); }
  // Keyboard and screen reader route to an area (map shapes cannot take focus). Shown only when focused.
  const picker = $("#hm-pick-select");
  if (picker) {
    if (!H.length) { const w = $("#hm-pick"); if (w) w.hidden = true; }
    H.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach((h) => {
      const o = D.createElement("option");
      o.value = String(h.id);
      o.textContent = h.name;
      picker.appendChild(o);
    });
    picker.addEventListener("change", () => select(picker.value || null));
  }
  if (cta) cta.addEventListener("click", () => track("hero_map_cta", { priorities: state.picks.join(","), hood: state.selected == null ? "" : String(state.selected) }));

  // ---------- map ----------
  const L = W.L, B = W.BOUNDARIES;
  const NEUTRAL = { fillColor: "#ffffff", fillOpacity: 0.5, color: "#0f1b2d", opacity: 0.5, weight: 0.8 };
  const LIT = { c: "#2357d6", o: 0.74 };   // one colour, one strength: lit or not lit (same blue as a pressed button)
  let map = null, all = null, layers = new Map(), overlayLayer = {}, userMoved = false, fitting = false;

  function fail() {
    if (map) { try { map.remove(); } catch (e) { /* ignore */ } map = null; }
    all = null; layers = new Map(); overlayLayer = {};
    state.mapReady = false;
    D.body.classList.add("hm-failed");
    const m = $("#map");
    if (m) m.innerHTML = '<p class="hm-fail">The map could not load right now.</p>';
    if (ovlEl) ovlEl.hidden = true;
  }

  function padding() {
    // Keep the city clear of the floating controls: measure them instead of guessing.
    const s = map.getSize(), r = (el) => (el && el.getBoundingClientRect()) || null;
    const ph = W.innerWidth <= 760;
    if (ph) {
      const top = r($("#hm-top")), dock = r(rail);
      return { tl: [8, Math.min(s.y * 0.35, (top ? top.bottom : 0) + 6)], br: [8, Math.min(s.y * 0.45, dock ? s.y - dock.top + 6 : 8)] };
    }
    const rr = r(rail), go = r($("#hm-go"));
    return { tl: [Math.min(s.x * 0.4, (rr ? rr.right : 0) + 4), 44], br: [8, Math.min(s.y * 0.4, go ? s.y - go.top : 12)] };
  }
  function fitCity(force) {
    if (!map || !all) return;
    map.invalidateSize();
    const s = map.getSize();
    if (!s.x || !s.y) return;
    if (!force && userMoved) return;
    const p = padding();
    fitting = true;
    map.fitBounds(all.getBounds(), { paddingTopLeft: p.tl, paddingBottomRight: p.br, animate: false });
    fitting = false;
  }

  function buildOverlay(k) {
    if (overlayLayer[k]) return overlayLayer[k];
    let g = null;
    if (k === "subway") {
      // Line colours as explore.js.
      const LINE = { 1: "#d5a400", 2: "#00923f", 4: "#a21a68", 5: "#f37021", 6: "#7a7f87" };
      const rend = L.svg({ pane: "hm-dots" });
      g = L.layerGroup((W.TTC_STATIONS || []).map((s) =>
        L.circleMarker([s.lat, s.lng], { renderer: rend, pane: "hm-dots", radius: 5, color: "#fff", weight: 1.5, fillColor: LINE[s.l[0]] || "#2357d6", fillOpacity: 1 })
          .bindTooltip(`${esc(s.n)} station · Line ${s.l.map(esc).join(", ")}`, { className: "hm-tip" })));
    } else if (k === "school-dots") {
      const rend = L.canvas({ pane: "hm-dots", padding: 0.3 });
      g = L.layerGroup((W.SCHOOL_POINTS || []).map((s) =>
        L.circleMarker([s[0], s[1]], { renderer: rend, pane: "hm-dots", radius: 3.2, color: "#ffffff", weight: 1, fillColor: "#2357d6", fillOpacity: 0.95 })
          .bindTooltip(`${esc(s[2])} · ${esc(s[3])}`, { className: "hm-tip" })));
    } else if (k === "districts") {
      // As index-map.js: district outlines plus their codes, drawn over the neighbourhoods.
      const DB = W.DISTRICTS || {}, DL = W.DISTRICT_LABELS || {};
      g = L.layerGroup();
      Object.entries(DB).forEach(([d, shape]) => {
        L.geoJSON({ type: "MultiPolygon", coordinates: shape }, { pane: "hm-lines", interactive: false, style: { fill: false, color: "#2357d6", weight: 2.2, opacity: 0.95 } }).addTo(g);
        if (DL[d]) L.marker(DL[d], { pane: "hm-lines", interactive: false, keyboard: false, icon: L.divIcon({ className: "hm-dlabel", html: esc(d), iconSize: [40, 18], iconAnchor: [20, 9] }) }).addTo(g);
      });
    }
    overlayLayer[k] = g;
    return g;
  }

  function initMap() {
    if (!L || !B || !H.length || !$("#map")) return false;
    map = L.map("map", {
      zoomControl: false, attributionControl: false, scrollWheelZoom: false, zoomSnap: 0.25, minZoom: 9, maxZoom: 16,
      zoomAnimation: !RM, fadeAnimation: !RM, markerZoomAnimation: !RM
    });
    L.control.zoom({ position: "topright" }).addTo(map);
    // Same tile provider as explore.js (OpenStreetMap standard). Credit is in the small print.
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(map);
    // White veil over everything outside Toronto: a big rectangle with every neighbourhood cut out (even-odd fill).
    const veil = map.createPane("hm-veil"); veil.style.zIndex = 405; veil.style.pointerEvents = "none";
    try {
      const holes = [];
      H.forEach((h) => (B[String(h.id)] || []).forEach((poly) => { if (poly && poly[0] && poly[0].length > 2) holes.push(poly[0].map((p) => [p[1], p[0]])); }));
      if (holes.length) L.polygon([[[30, -100], [30, -60], [55, -60], [55, -100]]].concat(holes),
        { pane: "hm-veil", renderer: L.svg({ pane: "hm-veil", padding: 1 }), stroke: false, fillColor: "#ffffff", fillOpacity: 0.82, fillRule: "evenodd", interactive: false }).addTo(map);
    } catch (e) { /* the veil is decoration: the map works without it */ }
    map.createPane("hm-hoods").style.zIndex = 410;
    map.createPane("hm-lines").style.zIndex = 450;
    map.createPane("hm-dots").style.zIndex = 470;
    const rend = L.svg({ pane: "hm-hoods" });
    H.forEach((h) => {
      const g = B[String(h.id)];
      if (!g) return;
      const l = L.geoJSON({ type: "MultiPolygon", coordinates: g }, { pane: "hm-hoods", renderer: rend, style: Object.assign({ className: "hm-hood" }, NEUTRAL) })
        .bindTooltip(esc(h.name), { sticky: true, className: "hm-tip", direction: "top", offset: [0, -8] })
        .on("click", () => select(h.id))
        .on("mouseover", () => { if (state.selected !== h.id) l.setStyle({ weight: 2, opacity: 0.9 }); })
        .on("mouseout", () => { if (state.selected !== h.id) l.setStyle({ weight: NEUTRAL.weight, opacity: NEUTRAL.opacity }); })
        .addTo(map);
      layers.set(h.id, l);
    });
    if (!layers.size) return false;
    all = L.featureGroup([...layers.values()]);
    map.setView([43.72, -79.38], 10);
    map.setMaxBounds(all.getBounds().pad(0.3));
    map.on("dragstart zoomstart", () => { if (!fitting) userMoved = true; });
    if (W.ResizeObserver) new ResizeObserver(() => fitCity(false)).observe($("#map"));
    W.addEventListener("load", () => fitCity(false));
    requestAnimationFrame(() => fitCity(true));
    // Missing overlay data: hide that key instead of showing a dead button.
    if (!(W.TTC_STATIONS || []).length && keyBtn.subway) keyBtn.subway.hidden = true;
    if (!(W.SCHOOL_POINTS || []).length && keyBtn["school-dots"]) keyBtn["school-dots"].hidden = true;
    if (!W.DISTRICTS && keyBtn.districts) keyBtn.districts.hidden = true;
    return true;
  }

  // ---------- spotlight ----------
  function paint() {
    if (!state.mapReady) return;
    const band = new Set();
    if (state.picks.length) {
      const fit = (h) => state.picks.reduce((a, k) => a + (Number(h[k]) || 0), 0) / state.picks.length;
      const list = H.filter((h) => layers.has(h.id)).sort((a, b) => fit(b) - fit(a) || a.name.localeCompare(b.name));
      const lit = Math.round(list.length / 3);
      list.slice(0, lit).forEach((h) => band.add(h.id));
    }
    layers.forEach((l, id) => {
      const t = band.has(id), on = state.selected === id;
      l.setStyle({
        fillColor: t ? LIT.c : NEUTRAL.fillColor,
        fillOpacity: t ? LIT.o : NEUTRAL.fillOpacity,
        color: NEUTRAL.color, weight: on ? 3 : NEUTRAL.weight, opacity: on ? 1 : NEUTRAL.opacity
      });
    });
    if (state.selected != null && layers.get(state.selected)) layers.get(state.selected).bringToFront();
  }

  function renderCard() {
    if (!card) return;
    const h = state.selected != null ? byId.get(state.selected) : null;
    if (!h) { card.hidden = true; card.innerHTML = ""; delete card.dataset.id; return; }
    const f = facts(h);
    const li = f.map((x) => `<li>${esc(x)}</li>`).join("");
    const ul = card.dataset.id === String(h.id) ? card.querySelector(".hm-facts") : null;
    if (ul) {
      // Same area: update only the fact lines, so screen readers hear just the change.
      ul.innerHTML = li;
      ul.hidden = !f.length;
      return;
    }
    const d = HD[String(h.id)];
    card.dataset.id = String(h.id);
    card.innerHTML =
      `<div class="hm-card-head"><h2 id="hm-card-title">${esc(h.name)}</h2>` +
      `<button class="hm-x" type="button" aria-label="Close area details">${ICON.close}</button></div>` +
      (d ? `<p class="hm-dist">TRREB district <b>${esc(d.d)}</b> · ${esc(d.c)}</p>` : "") +
      `<p class="hm-stand"><span>Stands out for:</span> ${strongest(h).map(esc).join(" · ")}</p>` +
      `<ul class="hm-facts" aria-live="polite"${f.length ? "" : " hidden"}>${li}</ul>`;
    card.hidden = false;
    card.querySelector(".hm-x").addEventListener("click", () => { select(null); if (cta) cta.focus(); });
  }

  function render() {
    FACTOR_KEYS.forEach(([k]) => keyBtn[k] && keyBtn[k].setAttribute("aria-pressed", state.picks.includes(k) ? "true" : "false"));
    OVERLAY_KEYS.forEach(([k]) => keyBtn[k] && keyBtn[k].setAttribute("aria-pressed", state.overlays[k] ? "true" : "false"));
    if (legend) {
      legend.textContent = !state.mapReady ? "The map could not load right now."
        : state.picks.length ? `Blue areas stand out for ${pickText()}.` : "Find the Toronto neighbourhood that fits your life: pick up to 3 things that matter to you.";
    }
    if (swatch) swatch.hidden = !state.mapReady || !state.picks.length;
    if (picker) picker.value = state.selected == null ? "" : String(state.selected);
    if (fineD) fineD.hidden = !state.overlays.districts;
    if (cta) {
      const name = state.selected != null ? nameOf(state.selected) : "";
      cta.textContent = name ? `Start finding my home in ${name} →` : state.picks.length ? `Start finding a home with ${pickText()} →` : "Start finding your perfect home →";
      cta.href = ctaHref();
    }
    paint();
    renderCard();
  }

  // ---------- actions (also the test API) ----------
  function setOverlay(k, on) {
    state.overlays[k] = !!on;
    if (!state.mapReady) return;
    const g = on ? buildOverlay(k) : overlayLayer[k];
    if (!g) return;
    if (on) g.addTo(map); else g.remove();
  }
  function press(k) {
    if (k === "reset") { reset(); return state; }
    if (isFactor(k)) {
      if (state.picks.includes(k)) state.picks = state.picks.filter((x) => x !== k);
      else { state.picks = state.picks.concat(k); if (state.picks.length > 3) state.picks = state.picks.slice(-3); }
    } else if (isOverlay(k)) {
      setOverlay(k, !state.overlays[k]);
    } else return state;
    render();
    return state;
  }
  function select(id) {
    const n = id == null || id === "" ? null : Number(id);
    state.selected = n != null && byId.has(n) ? n : null;
    render(); // draw the card first, so its real size is known before the pan
    if (state.selected != null && map && layers.get(state.selected)) {
      // Bring the area into view without zooming in, so the next tap is still easy.
      try {
        const s = map.getSize();
        let tl = [80, 80], br = [80, 80];
        if (W.innerWidth <= 760) {
          // Phone: keep the area clear of the top bar and of the card + button strip at the bottom.
          const top = $("#hm-top"), cr = card && !card.hidden ? card.getBoundingClientRect() : null, rr = rail ? rail.getBoundingClientRect() : null;
          const edge = cr ? cr.top : rr ? rr.top : s.y;
          tl = [8, Math.min(s.y * 0.3, (top ? top.getBoundingClientRect().bottom : 0) + 8)];
          br = [8, Math.max(8, Math.min(s.y - tl[1] - 40, s.y - edge + 8))];
        }
        map.panInside(layers.get(state.selected).getBounds().getCenter(), { paddingTopLeft: tl, paddingBottomRight: br, animate: !RM });
      } catch (e) { /* ignore */ }
    }
    return state;
  }
  function reset() {
    state.picks = [];
    state.selected = null;
    OVERLAY_KEYS.forEach(([k]) => setOverlay(k, false));
    userMoved = false;
    render();
    fitCity(true);
    return state;
  }
  D.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.selected != null) {
      const inCard = card && card.contains(D.activeElement);
      select(null);
      if (inCard && cta) cta.focus();
    }
  });

  W.NFHero = { state, press, reset, select, ctaHref };

  // ---------- start ----------
  let ok = false;
  try { ok = initMap(); } catch (e) { ok = false; }
  if (ok) state.mapReady = true; else fail();
  render();
})();

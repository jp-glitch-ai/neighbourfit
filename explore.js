// Explore map: all 158 neighbourhoods shaded by NeighbourFit's own scores (data/neighbourhoods.js),
// drawn with the City's boundaries (data/boundaries.js). "Get my full neighbourhood report" sends the
// visitor into the quiz (index.html) with their priorities preset, so leads use the existing flow.
(() => {
  const C = window.CONFIG || {}, HOODS = window.NEIGHBOURHOODS, FACTORS = window.FACTORS, SHAPES = window.BOUNDARIES;
  const $ = (s) => document.querySelector(s);
  if (!HOODS || !FACTORS || !SHAPES || !window.L) {
    $(".ex-app").innerHTML = '<p class="small" style="padding:24px">The map could not load. Please refresh, or <a href="./">take the quiz</a> instead.</p>';
    return;
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KEYS = FACTORS.map((f) => f.key);
  const LABEL = Object.fromEntries(FACTORS.map((f) => [f.key, f.label]));
  const SHORT = { schools: "Schools", safety: "Safety", transit: "Transit", parks: "Parks", walk: "Walkability", nightlife: "Nightlife", quiet: "Quiet", family: "Families" };
  const short = (k) => SHORT[k] || LABEL[k];
  const RAMP = ["#e8eef9", "#c3d3f1", "#8fadea", "#5582de", "#2357d6", "#173d9e", "#0f1b2d"];
  const color = (v) => RAMP[Math.min(RAMP.length - 1, Math.floor((v / 100) * RAMP.length))];
  const CITY_CRIME = (() => {
    const v = HOODS.map((h) => h.facts && h.facts.crimePer100k).filter((x) => x != null).sort((a, b) => a - b);
    return v.length ? v[Math.floor(v.length / 2)] : null;
  })();
  const fmt = (n) => Number(n).toLocaleString("en-CA");
  const money = (k) => (k >= 1000 ? `$${(k / 1000).toFixed(2)}M` : `$${k}K`);

  if (C.agentSite) $("#site-link").href = C.agentSite;
  $("#n-count").textContent = HOODS.length;

  // ---------- state (deep links: ?priorities=schools,transit&hood=66) ----------
  const qs = new URLSearchParams(location.search);
  let prefs = (qs.get("priorities") || "schools,transit,parks").split(",").filter((k) => KEYS.includes(k));
  prefs = [...new Set(prefs)].slice(0, 3);
  let layer = "match", showAll = false, selected = null, showStations = false, showSchools = false;

  const match = (h) => { const ks = prefs.length ? prefs : KEYS; return Math.round((ks.reduce((a, k) => a + h[k], 0) / ks.length) * 10); };
  const val = (h) => (layer === "match" ? match(h) : Math.round(h[layer] * 10));
  const order = (fn) => [...HOODS].sort((a, b) => fn(b) - fn(a) || a.name.localeCompare(b.name));

  // ---------- map ----------
  const map = L.map("ex-map", { preferCanvas: true, zoomControl: true, minZoom: 9, maxZoom: 17 });
  // Same tiles and treatment as the quiz map. Swap for a Mapbox/Stadia key at scale.
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · City of Toronto · TTC · Toronto Police Service', maxZoom: 19
  }).addTo(map);
  HOODS.forEach((h) => {
    const g = SHAPES[String(h.id)];
    h._layer = L.geoJSON({ type: "MultiPolygon", coordinates: g }, { style: { color: "#fff", weight: 1, fillOpacity: 0.78 } })
      .bindTooltip(() => `${esc(h.name)} · ${val(h)}${layer === "match" ? "%" : "/100"}`, { sticky: true })
      .on("click", () => select(h))
      .addTo(map);
  });
  const all = L.featureGroup(HOODS.map((h) => h._layer));
  map.setView([43.72, -79.38], 10);
  map.setMaxBounds(all.getBounds().pad(0.6));
  // Keep Leaflet's idea of the map size in step with its box (it only listens for window resizes),
  // and keep the whole city in view until the visitor moves the map or picks a neighbourhood.
  let userMoved = false, fitting = false, firstFit = true;
  map.on("dragstart zoomstart", () => { if (!fitting) userMoved = true; });
  function fitCity() {
    map.invalidateSize();
    const s = map.getSize();
    if (!s.x || !s.y || selected || userMoved) return;
    fitting = true;
    map.fitBounds(all.getBounds(), { padding: [10, 10], animate: false });
    fitting = false;
    if (firstFit) {
      firstFit = false;
      const start = HOODS.find((h) => h.id === Number(qs.get("hood")));
      if (start) select(start);
    }
  }

  const LINE = { 1: "#d5a400", 2: "#00923f", 4: "#a21a68", 5: "#f37021", 6: "#7a7f87" };
  const stations = L.layerGroup((window.TTC_STATIONS || []).map((s) =>
    L.circleMarker([s.lat, s.lng], { radius: 5, color: "#fff", weight: 1.5, fillColor: LINE[s.l[0]] || "#2357d6", fillOpacity: 1 })
      .bindTooltip(`${esc(s.n)} station · Line ${s.l.join(", ")}`)));
  const schools = L.layerGroup((window.SCHOOL_POINTS || []).map((s) =>
    L.circleMarker([s[0], s[1]], { radius: 3.5, color: "#fff", weight: 1, fillColor: "#b58e43", fillOpacity: 0.95 })
      .bindTooltip(`${esc(s[2])} · ${esc(s[3])}`)));

  // ---------- UI ----------
  function chip(parent, text, pressed, onClick, { disabled = false, cls = "" } = {}) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip " + cls; b.textContent = text; b.disabled = disabled;
    b.setAttribute("aria-pressed", pressed ? "true" : "false");
    b.addEventListener("click", onClick);
    parent.appendChild(b);
  }

  function render() {
    const P = $("#prefs"); P.innerHTML = "";
    KEYS.forEach((k) => {
      const on = prefs.includes(k);
      chip(P, LABEL[k], on, () => { prefs = on ? prefs.filter((x) => x !== k) : [...prefs, k]; layer = "match"; render(); },
        { disabled: !on && prefs.length >= 3 });
    });
    const Lr = $("#layers"); Lr.innerHTML = "";
    chip(Lr, "Your match", layer === "match", () => { layer = "match"; render(); });
    KEYS.forEach((k) => chip(Lr, short(k), layer === k, () => { layer = k; render(); }));
    chip(Lr, "● TTC stations", showStations, () => { showStations = !showStations; showStations ? stations.addTo(map) : stations.remove(); render(); }, { cls: "ov" });
    chip(Lr, "● Schools", showSchools, () => { showSchools = !showSchools; showSchools ? schools.addTo(map) : schools.remove(); render(); }, { cls: "ov" });

    $("#leg-title").textContent = layer === "match"
      ? "Your match" + (prefs.length ? ": " + prefs.map(short).join(" + ") : " (all factors)")
      : LABEL[layer];
    $("#safety-note").hidden = !(layer === "safety" || prefs.includes("safety"));

    const list = order(val);
    list.forEach((h, i) => {
      h._rank = i + 1;
      h._layer.setStyle({ fillColor: color(val(h)), weight: selected === h ? 3 : 1, color: selected === h ? "#b58e43" : "#fff" });
    });
    if (selected) selected._layer.bringToFront();

    const R = $("#rank"); R.innerHTML = "";
    list.slice(0, showAll ? list.length : 10).forEach((h) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button"; b.className = "ex-row" + (selected === h ? " sel" : "");
      b.innerHTML = `<span class="rk">${h._rank}</span><span>${esc(h.name)}<i><b style="width:${val(h)}%"></b></i></span><span class="sc">${val(h)}${layer === "match" ? "%" : ""}</span>`;
      b.addEventListener("click", () => select(h));
      li.appendChild(b); R.appendChild(li);
    });
    $("#rank-label").textContent = (showAll ? "All neighbourhoods" : "Top matches") + " · " + (layer === "match" ? "your match" : LABEL[layer]);
    $("#more").textContent = showAll ? "Show top 10" : `Show all ${HOODS.length}`;
    renderDetail();
  }

  function why(h, k) {
    const x = h.facts || {};
    switch (k) {
      case "schools": return x.eqao != null ? `EQAO average ${x.eqao}% meeting the standard, ${x.schoolsNearby} schools within 1 km` : "";
      case "safety": return x.crimePer100k != null ? `${fmt(x.crimePer100k)} reported crimes per 100,000 residents a year${CITY_CRIME ? ` (city median ${fmt(CITY_CRIME)})` : ""}` : "";
      case "transit": return x.subway ? "Subway station within 800 m" : "No subway station within 800 m";
      case "parks": return x.greenPct != null ? `${x.greenPct}% of the area is green space` : "";
      case "family": return x.kidsPct != null ? `${x.kidsPct}% of residents are under 15` : "";
      default: return (FACTORS.find((f) => f.key === k) || {}).source || "";
    }
  }

  function renderDetail() {
    const el = $("#detail");
    if (!selected) { el.classList.remove("open"); el.innerHTML = ""; return; }
    const h = selected, x = h.facts || {};
    const mRank = order(match).indexOf(h) + 1;
    el.innerHTML = `
      <div class="ex-dh"><h2>${esc(h.name)}</h2><button class="ex-x" type="button" aria-label="Close details">×</button></div>
      <p class="ex-meta">${x.population ? fmt(x.population) + " residents · " : ""}${h.price ? "median home value ≈ " + money(h.price) + " (2021 Census)" : ""}</p>
      <div><span class="ex-big">${match(h)}%</span> <span class="small">your match${prefs.length ? " (" + prefs.map(short).join(" + ") + ")" : ""} · #${mRank} of ${HOODS.length}</span></div>
      ${KEYS.map((k) => `
        <div class="ex-f${prefs.includes(k) ? " star" : ""}">
          <div class="top"><span>${esc(LABEL[k])}</span><b>${h[k].toFixed(1)}/10</b></div>
          <i><b style="width:${h[k] * 10}%"></b></i>
          <div class="why">${esc(why(h, k))}</div>
        </div>`).join("")}
      <p class="ex-note">Scores compare this area with Toronto's other neighbourhoods on open public data. They are a starting point, not advice${prefs.includes("safety") || layer === "safety" ? "; safety figures are police-reported rates, shown for information only" : ""}.</p>
      <a class="btn primary" id="report-btn" href="${reportUrl(h)}">Get my full neighbourhood report</a>`;
    el.classList.add("open");
    el.querySelector(".ex-x").addEventListener("click", () => { selected = null; render(); });
    el.querySelector("#report-btn").addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("neighbourhood-report", { detail: { neighbourhood: h.name, hood_id: h.id, priorities: prefs.slice(), match: match(h) } }));
    });
  }

  // Into the quiz with priorities preset; app.js reads these. No personal data in the link.
  function reportUrl(h) {
    const q = new URLSearchParams({ priorities: prefs.join(","), hood: h.id });
    const keep = ["utm_source", "utm_medium", "utm_campaign", "gclid"];
    keep.forEach((k) => qs.get(k) && q.set(k, qs.get(k)));
    return "./?" + q.toString();
  }

  function select(h) {
    selected = h;
    map.flyToBounds(h._layer.getBounds(), { padding: [40, 40], maxZoom: 14, duration: 0.6 });
    render();
  }

  window.NeighbourhoodMap = { select: (id) => { const h = HOODS.find((x) => x.id === Number(id)); if (h) select(h); }, selection: () => selected && { id: selected.id, name: selected.name, priorities: prefs.slice(), match: match(selected) } };
  $("#more").addEventListener("click", () => { showAll = !showAll; render(); });
  $("#ramp").innerHTML = RAMP.map((c) => `<i style="background:${c}"></i>`).join("");
  render();
  requestAnimationFrame(fitCity);
  window.addEventListener("load", fitCity);
  if (window.ResizeObserver) new ResizeObserver(fitCity).observe(document.getElementById("ex-map"));
})();

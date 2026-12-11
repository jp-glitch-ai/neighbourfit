// Explore map: pick up to 3 factors and the map lights up the areas that fit (about a third of them).
// No numbers, no order numbers, no "more / less" colour scale (Jason, Dec 10, 2026). Data: data/neighbourhoods.js,
// drawn with the City's boundaries (data/boundaries.js). "Get my full neighbourhood report" sends the
// visitor into the quiz (index.html) with their priorities preset, so leads use the existing flow.
(() => {
  const C = window.CONFIG || {}, X = window.NFIndex, HOODS = window.NEIGHBOURHOODS, FACTORS = window.FACTORS, SHAPES = window.BOUNDARIES;
  const $ = (s) => document.querySelector(s);
  if (!X || !HOODS || !FACTORS || !SHAPES || !window.L) {
    $(".ex-app").innerHTML = '<p class="small" style="padding:24px">The map could not load. Please refresh, or <a href="./">take the quiz</a> instead.</p>';
    return;
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KEYS = FACTORS.map((f) => f.key);
  const LABEL = Object.fromEntries(FACTORS.map((f) => [f.key, f.label]));
  const SHORT = { schools: "Schools", safety: "Safety", transit: "Transit", parks: "Parks", walk: "Walkability", nightlife: "Nightlife", quiet: "Quiet", family: "Families" };
  const short = (k) => SHORT[k] || LABEL[k];
  // Same look as the home page map: areas that fit glow in 3 tints, all others stay neutral.
  const NEUTRAL = { fillColor: "#4a5f86", fillOpacity: 0.1, color: "#0f1b2d", opacity: 0.38, weight: 0.7 };
  const TINT = [{ c: "#ef9b12", o: 0.74 }, { c: "#f5b648", o: 0.62 }, { c: "#f9d58f", o: 0.56 }];
  const fmt = (n) => Number(n).toLocaleString("en-CA");
  const stands = (h) => X.strengths(h).map((x) => x.label);

  if (C.agentSite) $("#site-link").href = C.agentSite;
  $("#n-count").textContent = HOODS.length;

  // ---------- state (deep links: ?priorities=schools,transit&hood=66) ----------
  const qs = new URLSearchParams(location.search);
  let prefs = (qs.get("priorities") || "schools,transit,parks").split(",").filter((k) => KEYS.includes(k));
  prefs = [...new Set(prefs)].slice(0, 3);
  let showAll = false, lit = [], band = new Map(), selected = null, showStations = false, showSchools = false;

  // Personal fit: the average of the picked factors. Used only to choose which areas light up.
  const match = (h) => (prefs.length ? Math.round((prefs.reduce((a, k) => a + h[k], 0) / prefs.length) * 10) : 0);
  const pickText = () => prefs.map(short).join(" + ");

  // ---------- map ----------
  const map = L.map("ex-map", { preferCanvas: true, zoomControl: true, minZoom: 9, maxZoom: 17 });
  // Same tiles and treatment as the quiz map. Swap for a Mapbox/Stadia key at scale.
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · City of Toronto · TTC · Toronto Police Service', maxZoom: 19
  }).addTo(map);
  HOODS.forEach((h) => {
    const g = SHAPES[String(h.id)];
    h._layer = L.geoJSON({ type: "MultiPolygon", coordinates: g }, { style: Object.assign({}, NEUTRAL) })
      .bindTooltip(() => `<b>${esc(h.name)}</b><br>Stands out for: ${esc(stands(h).join(" · "))}`, { sticky: true })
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
      chip(P, LABEL[k], on, () => { prefs = on ? prefs.filter((x) => x !== k) : [...prefs, k]; showAll = false; render(); },
        { disabled: !on && prefs.length >= 3 });
    });
    const Lr = $("#layers"); Lr.innerHTML = "";
    chip(Lr, "TTC stations", showStations, () => { showStations = !showStations; showStations ? stations.addTo(map) : stations.remove(); render(); }, { cls: "ov dot-a" });
    chip(Lr, "Schools", showSchools, () => { showSchools = !showSchools; showSchools ? schools.addTo(map) : schools.remove(); render(); }, { cls: "ov dot-b" });

    $("#leg-title").textContent = prefs.length ? `Lit up: areas that fit ${pickText()}.` : "Pick something to light up the map.";
    $("#ramp").hidden = !prefs.length;
    $("#safety-note").hidden = !prefs.includes("safety");

    // About a third of the areas light up, closest fit first, in 3 tints. Nothing lights up with no picks.
    band = new Map(); lit = [];
    if (prefs.length) {
      lit = [...HOODS].sort((a, b) => match(b) - match(a) || a.name.localeCompare(b.name)).slice(0, Math.round(HOODS.length / 3));
      lit.forEach((h, i) => band.set(h.id, i < lit.length / 3 ? 0 : i < (2 * lit.length) / 3 ? 1 : 2));
    }
    HOODS.forEach((h) => {
      const t = band.get(h.id), on = selected === h;
      h._layer.setStyle({ fillColor: t == null ? NEUTRAL.fillColor : TINT[t].c, fillOpacity: t == null ? NEUTRAL.fillOpacity : TINT[t].o,
        color: NEUTRAL.color, weight: on ? 3 : NEUTRAL.weight, opacity: on ? 1 : NEUTRAL.opacity });
    });
    if (selected) selected._layer.bringToFront();

    const R = $("#fit-list"); R.innerHTML = "";
    lit.slice(0, showAll ? lit.length : 10).forEach((h) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button"; b.className = "ex-row" + (selected === h ? " sel" : "");
      b.innerHTML = `<span>${esc(h.name)}</span><small>Stands out for: ${esc(stands(h).join(" · "))}</small>`;
      b.addEventListener("click", () => select(h));
      li.appendChild(b); R.appendChild(li);
    });
    $("#fit-label").textContent = prefs.length ? `Areas that fit ${pickText()}` : "Pick up to 3 things above";
    $("#more").hidden = lit.length <= 10;
    $("#more").textContent = showAll ? "Show fewer" : `Show all ${lit.length} that fit`;
    renderDetail();
  }

  function renderDetail() {
    const el = $("#detail");
    if (!selected) { el.classList.remove("open"); el.innerHTML = ""; return; }
    const h = selected, x = h.facts || {};
    el.innerHTML = `
      <div class="ex-dh"><h2>${esc(h.name)}</h2><button class="ex-x" type="button" aria-label="Close details">${X.icon("close")}</button></div>
      <p class="ex-meta">${x.population ? fmt(x.population) + " residents" : ""}</p>
      ${band.has(h.id) ? `<p class="ex-fit">${X.icon("check")}<span>Fits what you picked: ${esc(pickText())}</span></p>` : ""}
      <p class="ex-cap">Stands out for</p>
      <p class="ex-stand">${X.strengths(h).map((s) => `<span>${X.icon(s.k)}${esc(s.label)}</span>`).join("")}</p>
      <p class="ex-cap">Facts</p>
      <ul class="ex-facts">${X.facts(h, true).map((f) => `<li>${esc(f.text)}</li>`).join("")}</ul>
      <p class="ex-note">Facts come from open public data. They are a starting point, not advice. Crime figures are police-reported rates, shown for information only.</p>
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
  $("#ramp").innerHTML = TINT.map((t) => `<i style="background:${t.c}"></i>`).join("");
  render();
  requestAnimationFrame(fitCity);
  window.addEventListener("load", fitCity);
  if (window.ResizeObserver) new ResizeObserver(fitCity).observe(document.getElementById("ex-map"));
})();

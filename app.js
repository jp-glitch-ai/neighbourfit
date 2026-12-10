(() => {
  const C = window.CONFIG, HOODS = window.NEIGHBOURHOODS, FACTORS = window.FACTORS;
  const $ = (s) => document.querySelector(s);
  const steps = [...document.querySelectorAll(".step")];
  const weights = Object.fromEntries(FACTORS.map((f) => [f.key, 3]));
  const LEVELS = ["Don't care", "A little", "Somewhat", "Important", "Very", "Must have"];
  let ranked = [];
  // City median of the crime index, so a card can say "below/above city".
  const CITY_CRIME = (() => {
    const v = HOODS.map((h) => h.facts && h.facts.crimePer100k).filter((x) => x != null).sort((a, b) => a - b);
    return v.length ? v[Math.floor(v.length / 2)] : Infinity;
  })();

  document.title = `${C.brand} — choose your Toronto neighbourhood as carefully as your home`;
  $("#n-count").textContent = HOODS.length;
  if (C.brokerage) $("#disclaimer-agent").textContent = `${C.agentName}, ${C.agentTitle} · ${C.brokerage} · `;
  if (C.agentSite) $("#site-link").href = C.agentSite;

  // ---------- Google Ads tag (loads only when googleAdsId is set in config.js) ----------
  if (C.googleAdsId) {
    const s = document.createElement("script");
    s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(C.googleAdsId)}`;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", C.googleAdsId);
  }
  // Report a Google Ads conversion (no-op until both IDs are set).
  function adsConversion(value) {
    if (window.gtag && C.googleAdsId && C.googleAdsLeadLabel) {
      window.gtag("event", "conversion", { send_to: `${C.googleAdsId}/${C.googleAdsLeadLabel}`, value, currency: "CAD" });
    }
  }

  // ---------- Map ----------
  const map = L.map("map", { zoomControl: false, attributionControl: true }).setView([43.70, -79.40], 11);
  // OSM tiles, darkened via CSS (.leaflet-tile-pane). Swap for a Mapbox/Stadia key at scale.
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 18
  }).addTo(map);
  const markers = HOODS.map((h) =>
    L.circleMarker([h.lat, h.lng], { radius: 6, color: "#2357d6", weight: 1, fillOpacity: 0.35 })
      .bindTooltip(h.name).addTo(map)
  );

  // ---------- Steps ----------
  let current = 0;
  const show = (i) => {
    steps.forEach((s, j) => s.classList.toggle("active", j === i));
    current = i;
    $("#panel").scrollTop = 0;
    if (window.innerWidth <= 600 && i > 0) $("#panel").scrollIntoView({ behavior: "smooth", block: "start" }); // phones: start each step at its top
    track("step_view", { step: steps[i].dataset.step });
  };
  document.querySelectorAll("[data-next]").forEach((b) =>
    b.addEventListener("click", () => {
      if (steps[current].dataset.step === "situation") computeMatches();
      show(current + 1);
    })
  );
  $("#restart").addEventListener("click", () => {
    resetMap();
    // Allow a fresh lead after "Start over" (the double-submit guard is per lead, not per visit).
    submitting = false;
    const b = $("#lead-form button[type=submit]");
    b.disabled = false; b.textContent = "Unlock my report";
    show(0);
  });

  // ---------- Sliders ----------
  $("#sliders").innerHTML = FACTORS.map((f) => `
    <div class="slider">
      <div class="row"><span>${f.label}</span><span id="lv-${f.key}">${LEVELS[3]}</span></div>
      <input type="range" min="0" max="5" value="3" data-key="${f.key}" aria-label="${f.label}" />
    </div>`).join("");
  $("#sliders").addEventListener("input", (e) => {
    const k = e.target.dataset.key; if (!k) return;
    weights[k] = +e.target.value;
    $(`#lv-${k}`).textContent = LEVELS[weights[k]];
  });

  // Arriving from the Explore map (explore.html?…): preset its picks to "Must have", the rest to "Somewhat".
  const PRE = new URLSearchParams(location.search);
  const presetKeys = (PRE.get("priorities") || "").split(",").filter((k) => k in weights).slice(0, 3);
  const fromHood = HOODS.find((h) => h.id === Number(PRE.get("hood")));
  if (presetKeys.length) {
    FACTORS.forEach((f) => {
      weights[f.key] = presetKeys.includes(f.key) ? 5 : 2;
      document.querySelector(`#sliders input[data-key="${f.key}"]`).value = weights[f.key];
      $(`#lv-${f.key}`).textContent = LEVELS[weights[f.key]];
    });
    show(1); // straight to the priorities step, so the visitor sees (and can adjust) the preset
  }

  // ---------- Matching ----------
  function score(h, budget) {
    let num = 0, den = 0;
    for (const f of FACTORS) { num += weights[f.key] * h[f.key]; den += weights[f.key] * 10; }
    let s = den ? num / den : 0.5;
    if (h.price && h.price > budget) s *= Math.max(0.5, 1 - (h.price - budget) / budget); // over-budget penalty
    return Math.round(s * 100);
  }
  function computeMatches() {
    const budget = +$("#budget").value;
    ranked = HOODS.map((h, i) => ({ ...h, i, match: score(h, budget) })).sort((a, b) => b.match - a.match);
    $("#teaser").innerHTML = ranked.slice(0, 3).map((h, n) =>
      `<li class="${n === 0 ? "" : "locked"}"><span class="nm">${h.name}</span><span class="pct">${h.match}%</span></li>`).join("");
    highlight(ranked.slice(0, 3));
  }
  function highlight(top) {
    markers.forEach((m) => m.setStyle({ radius: 5, fillOpacity: 0.2, color: "#9aa6b5", fillColor: "#9aa6b5" }));
    top.forEach((h) => markers[h.i].setStyle({ radius: 11, fillOpacity: 0.75, color: "#b58e43", fillColor: "#b58e43" }).bringToFront());
    map.flyToBounds(L.latLngBounds(top.map((h) => [h.lat, h.lng])).pad(0.6), { duration: 1.2 });
  }
  function resetMap() {
    markers.forEach((m) => m.setStyle({ radius: 6, fillOpacity: 0.35, color: "#2357d6", fillColor: "#2357d6" }));
    map.flyTo([43.70, -79.40], 11);
  }

  // ---------- Lead scoring ----------
  function leadScore(d) {
    let s = { "0-3": 40, "3-6": 25, "6-12": 10, "12+": 0 }[d.timeline] || 0;
    if (d.preapproved) s += 25;
    if (d.phone) s += 15;
    if (d.stage === "upsize") s += 20;       // also a listing opportunity
    else if (d.stage === "relocate" || d.stage === "invest") s += 10;
    const tier = s >= 60 ? "HOT" : s >= 30 ? "WARM" : "NURTURE";
    return { score: s, tier };
  }

  // ---------- Lead capture ----------
  let submitting = false; // guards against double-clicks creating duplicate leads/conversions
  $("#lead-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submitting) return;
    submitting = true;
    const btn = $("#lead-form button[type=submit]");
    btn.disabled = true; btn.textContent = "Preparing your report…";
    const q = new URLSearchParams(location.search);
    const lead = {
      createdAt: new Date().toISOString(),
      name: $("#name").value.trim(),
      email: $("#email").value.trim(),
      phone: $("#phone").value.trim(),
      budget: $("#budget").selectedOptions[0].text,
      timeline: $("#timeline").value,
      stage: $("#stage").value,
      preapproved: $("#preapproved").checked,
      priorities: FACTORS.map((f) => `${f.key}:${weights[f.key]}`).join(" "),
      topMatches: ranked.slice(0, 3).map((h) => `${h.name} (${h.match}%)`).join(", "),
      source: q.get("utm_source") || document.referrer || "direct",
      // gclid lets you later match a closed deal back to the exact Google Ads click.
      campaign: [q.get("utm_campaign"), q.get("gclid") && `gclid:${q.get("gclid")}`, fromHood && `explore:${fromHood.name}`].filter(Boolean).join(" "),
      website: $("#website").value // spam trap; the receiver ignores leads where this is filled
    };
    Object.assign(lead, leadScore(lead));

    await sendLead(lead);
    track("lead", { tier: lead.tier });
    renderReport(lead);
    show(4);
  });

  async function sendLead(lead) {
    const saved = JSON.parse(localStorage.getItem("nf_leads") || "[]");
    saved.push(lead); localStorage.setItem("nf_leads", JSON.stringify(saved));
    if (!C.leadEndpoint) {
      console.info("[NeighbourFit] No leadEndpoint set in config.js — lead kept in localStorage only:", lead);
      return;
    }
    try {
      // text/plain avoids a CORS preflight, which Apps Script can't answer.
      await fetch(C.leadEndpoint, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(lead) });
    } catch (err) { console.warn("Lead send failed", err); }
  }

  // ---------- Report ----------
  function renderReport(lead) {
    const q0 = new URLSearchParams(location.search);
    $("#report-title").textContent = `${lead.name}, here's where you fit`;
    const bars = (h) => FACTORS.map((f) =>
      `<div class="bar" title="${f.source || ""}">${f.label}<i><b style="width:${h[f.key] * 10}%"></b></i></div>`).join("");
    const money = (k) => k >= 1000 ? `$${(k / 1000).toFixed(2)}M` : `$${k}K`;
    const facts = (h) => {
      const x = h.facts || {}, out = [];
      if (x.eqao != null) out.push(`EQAO avg ${x.eqao}% (${x.schoolsNearby} schools)`);
      if (x.crimePer100k != null) out.push(`${x.crimePer100k < CITY_CRIME ? "Below" : "Above"} city crime index`);
      if (x.greenPct != null) out.push(`${x.greenPct}% green space`);
      if (x.subway) out.push("Subway within 800 m");
      if (x.kidsPct != null) out.push(`${x.kidsPct}% kids under 15`);
      return out.map((t) => `<span>${t}</span>`).join("");
    };
    $("#report").innerHTML = ranked.slice(0, 5).map((h) => `
      <div class="card" data-i="${h.i}">
        <h3><span>${h.name}</span><span class="pct">${h.match}%</span></h3>
        ${h.price ? `<div class="small">Median home value ≈ ${money(h.price)} <span class="muted">(2021 Census)</span></div>` : ""}
        <div class="facts">${facts(h)}</div>
        <div class="bars">${bars(h)}</div>
      </div>`).join("") +
      `<p class="more">Also worth a look: ${ranked.slice(5, 10).map((h) => `${h.name} (${h.match}%)`).join(", ")}</p>`;
    document.querySelectorAll(".card").forEach((c) => c.addEventListener("click", () => {
      const h = HOODS[+c.dataset.i]; map.flyTo([h.lat, h.lng], 14); markers[+c.dataset.i].openTooltip();
    }));
    const cta = $("#cta");
    cta.innerHTML = `<p class="who"></p><p><strong></strong></p><p class="small"></p>`;
    cta.querySelector(".who").textContent = C.agentName ? `${C.agentName}, ${C.agentTitle}` : "A local Toronto expert";
    cta.querySelector("strong").textContent = `Want a private look at ${ranked[0].name}?`;
    cta.querySelector(".small").textContent = C.agentName
      ? `I'll call with what's listed, what's coming up quietly, and what homes there actually sell for — so you can decide with real numbers.`
      : `Get a call with what's listed, what's coming up, and what homes there actually sell for.`;
    if (C.bookingUrl) {
      const a = document.createElement("a");
      a.className = "btn primary"; a.href = C.bookingUrl; a.target = "_blank"; a.rel = "noopener";
      a.textContent = "Book a free 15-min call";
      cta.appendChild(a);
    } else {
      cta.appendChild(callbackForm(lead));
    }
    const la = document.createElement("a");
    la.className = "btn ghost"; la.style.cssText = "color:#fff;border-color:rgba(255,255,255,.4)";
    la.href = "listings.html?area=" + encodeURIComponent(ranked[0].name) +
      ["utm_source", "utm_medium", "utm_campaign", "utm_content", "gclid"].map((k) => q0.get(k) ? `&${k}=${encodeURIComponent(q0.get(k))}` : "").join("");
    la.textContent = `Email me new listings in ${ranked[0].name}`;
    cta.appendChild(la);
    highlight(ranked.slice(0, 5));
  }

  // "Have someone call me" — sent as its own HOT row so it triggers an instant email.
  function callbackForm(lead) {
    const f = document.createElement("form");
    f.className = "callback";
    f.innerHTML = `
      <input name="phone" type="tel" placeholder="Best phone number" required autocomplete="tel" />
      <select name="when" aria-label="Best time to call">
        <option>Anytime</option><option>Mornings</option><option>Afternoons</option><option>Evenings</option><option>Weekends</option>
      </select>
      <button class="btn primary" type="submit">Have someone call me</button>`;
    f.phone.value = lead.phone || "";
    let sent = false; // one call request per report
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (sent) return;
      sent = true;
      const btn = f.querySelector("button");
      btn.disabled = true; btn.textContent = "Sending…";
      await sendLead({
        ...lead,
        createdAt: new Date().toISOString(),
        phone: f.phone.value.trim(),
        stage: `CALL REQUESTED (${f.when.value}) — ${lead.stage}`,
        tier: "HOT",
        score: 100
      });
      track("callback_request", {});
      f.innerHTML = `<p class="done">✓ Got it — expect a call ${f.when.value === "Anytime" ? "soon" : "in the " + f.when.value.toLowerCase().replace("weekends", "weekend")}.</p>`;
    });
    return f;
  }

  // Hook for analytics (GA4 / Meta pixel). No-op unless gtag/fbq is on the page.
  function track(event, params) {
    if (window.gtag) window.gtag("event", event, params);
    if (window.fbq && event === "lead") window.fbq("track", "Lead");
    if (event === "lead") adsConversion(params && params.tier === "HOT" ? 50 : params && params.tier === "WARM" ? 20 : 5);
    if (event === "callback_request") adsConversion(100);
  }
})();

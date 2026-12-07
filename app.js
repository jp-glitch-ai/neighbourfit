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
    NFVerify.reset($("#lead-form")); // bring the form fields back (they are hidden while a code is entered)
    $("#lead-err").textContent = "";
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
    const form = $("#lead-form"), btn = $("#lead-form button[type=submit]"), errLine = $("#lead-err");
    // Any failure, or "Change number": back to the form with a message, ready to try again.
    const fail = (msg) => {
      NFVerify.reset(form);
      errLine.textContent = msg || "";
      submitting = false;
      btn.disabled = false; btn.textContent = "Unlock my report";
    };
    errLine.textContent = "";
    btn.disabled = true; btn.textContent = "Texting your code…";
    // The phone number must be confirmed by a one-time text code before the lead is sent.
    const v = await NFVerify.verify(form, $("#phone").value, $("#website").value);
    if (!v) { fail(""); $("#phone").focus(); return; }
    if (v.error) { fail(v.error); return; }
    const q = new URLSearchParams(location.search);
    const lead = {
      createdAt: new Date().toISOString(),
      name: $("#name").value.trim(),
      email: $("#email").value.trim(),
      phone: v.phone,          // +1XXXXXXXXXX, verified by text
      phoneToken: v.token,     // proof of that verification; the receiver rejects the lead without it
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

    const r = await sendLead(lead);
    if (!r.ok) {
      if (r.error === "phone not verified") NFVerify.forget(); // ask for a fresh code next time
      fail(NFVerify.message(r.error));
      return;
    }
    // Only a lead the receiver accepted counts: conversion and report come after ok:true.
    track("lead", { tier: lead.tier });
    renderReport(lead);
    show(4);
  });

  // Posts the lead and returns the receiver's reply ({ok:true} or {ok:false,error}).
  async function sendLead(lead) {
    const r = await NFVerify.post(lead);
    if (r.ok) {
      try {
        const { phoneToken, ...keep } = lead; // the token is never stored
        const saved = JSON.parse(localStorage.getItem("nf_leads") || "[]");
        saved.push(keep); localStorage.setItem("nf_leads", JSON.stringify(saved));
      } catch (_) {}
    }
    return r;
  }

  // ---------- Report ----------
  function renderReport(lead) {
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
    highlight(ranked.slice(0, 5));
  }

  // "Have someone call me" — sent as its own HOT row so it triggers an instant email.
  function callbackForm(lead) {
    const f = document.createElement("form");
    f.className = "callback";
    f.innerHTML = `
      <p class="small callback-num"></p>
      <select name="when" aria-label="Best time to call">
        <option>Anytime</option><option>Mornings</option><option>Afternoons</option><option>Evenings</option><option>Weekends</option>
      </select>
      <button class="btn primary" type="submit">Have someone call me</button>`;
    f.insertAdjacentHTML("beforeend", '<p class="form-err" role="alert"></p>');
    f.querySelector(".callback-num").textContent = `We'll call ${NFVerify.pretty(lead.phone)}, the number you verified.`;
    let sent = false; // one call request per report
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (sent) return;
      sent = true;
      const btn = f.querySelector("button[type=submit]"), errLine = f.querySelector(".form-err");
      const fail = (msg) => {
        NFVerify.reset(f);
        errLine.textContent = msg || "";
        sent = false;
        btn.disabled = false; btn.textContent = "Have someone call me";
      };
      errLine.textContent = "";
      btn.disabled = true; btn.textContent = "Sending…";
      // Normally instant (same number, already verified). If the report sat open past the token's 2 hours, this asks for a new code.
      const v = await NFVerify.verify(f, lead.phone, "");
      if (!v) { fail(""); return; }
      if (v.error) { fail(v.error); return; }
      const r = await sendLead({
        ...lead,
        createdAt: new Date().toISOString(),
        phone: v.phone,
        phoneToken: v.token,
        stage: `CALL REQUESTED (${f.when.value}) — ${lead.stage}`,
        tier: "HOT",
        score: 100
      });
      if (!r.ok) {
        if (r.error === "phone not verified") NFVerify.forget();
        fail(NFVerify.message(r.error));
        return;
      }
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

// "Get listings by email" request. One submit = one lead row (type "listing-request") and one
// "New listing request" email to the agent with the search to set up. See apps-script/Code.gs.
(() => {
  const C = window.CONFIG || {}, H = window.NEIGHBOURHOODS || [];
  const $ = (s) => document.querySelector(s);
  const q = new URLSearchParams(location.search);

  $("#areas").innerHTML = H.map((h) => h.name).sort().map((n) => `<option value="${n.replace(/"/g, "&quot;")}">`).join("");
  const pre = (q.get("area") || "").slice(0, 80);
  if (pre) { $("#area").value = pre; $("#h-area").textContent = pre; }
  $("#area").addEventListener("change", () => { $("#h-area").textContent = $("#area").value.trim() || "your neighbourhood"; });

  const picked = (id) => [...document.querySelectorAll(`#${id} input:checked`)].map((i) => i.value).join(", ");

  let busy = false;
  $("#lf").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const err = $("#err"), v = (id) => $(id).value.trim();
    err.textContent = "";
    if (!v("#area")) return (err.textContent = "Enter a neighbourhood.");
    if (!v("#name")) return (err.textContent = "Enter your first name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v("#email"))) return (err.textContent = "Enter a valid email.");
    if (!$("#consent").checked) return (err.textContent = "Tick the box so we can email you listings.");
    busy = true;
    const btn = $("#lf button[type=submit]"); btn.disabled = true; btn.textContent = "Sending…";

    const lead = {
      type: "listing-request",
      createdAt: new Date().toISOString(),
      tier: "HOT", score: v("#phone") ? 90 : 75,           // asked for listings = high intent
      name: v("#name"), email: v("#email"), phone: v("#phone"),
      stage: "LISTING ALERTS", timeline: "", preapproved: "",
      budget: "Up to " + $("#budget").value,
      topMatches: v("#area"), priorities: picked("matters"),
      area: v("#area"), homeType: picked("types") || "Any", bedrooms: $("#beds").value, frequency: $("#freq").value,
      matters: picked("matters"), commute: $("#commute").value, mustHaves: v("#musts"),
      source: q.get("utm_source") || document.referrer || "direct",
      campaign: [q.get("utm_campaign"), q.get("gclid") && `gclid:${q.get("gclid")}`, "listing-request"].filter(Boolean).join(" "),
      website: $("#website").value
    };

    const saved = JSON.parse(localStorage.getItem("nf_leads") || "[]");
    saved.push(lead); localStorage.setItem("nf_leads", JSON.stringify(saved));
    if (C.leadEndpoint && !window.NF_TEST) {
      try { await fetch(C.leadEndpoint, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(lead) }); }
      catch (x) { console.warn("Lead send failed", x); }
    }
    if (window.gtag) {
      window.gtag("event", "lead", { tier: "HOT", kind: "listing_request" });
      if (C.googleAdsId && C.googleAdsLeadLabel) window.gtag("event", "conversion", { send_to: `${C.googleAdsId}/${C.googleAdsLeadLabel}`, value: 50, currency: "CAD" });
    }
    $("#d-name").textContent = lead.name; $("#d-area").textContent = lead.area;
    $("#lf").hidden = true; $("#done").hidden = false;
    $("#done").scrollIntoView({ block: "center" });
  });
})();

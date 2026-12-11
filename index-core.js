// The NeighbourhoodFit Index: shared helpers for toronto-index.html, press.html, explore.html and
// embed/toronto-top10.html. hero-map.js also calls strengths().
// Rule (Jason, Dec 10, 2026): the pages never put neighbourhoods in order by score. Areas are kept A to Z.
// "Stands out for" = an area's own three strongest factors of the eight, so every area has three.
(() => {
  const H = window.NEIGHBOURHOODS || [], F = window.FACTORS || [], META = window.DATA_META || {};
  const keys = F.map((f) => f.key);
  const label = Object.fromEntries(F.map((f) => [f.key, f.label]));
  const SHORT = { schools: "Schools", safety: "Safety", transit: "Transit", parks: "Parks", walk: "Walkability", nightlife: "Restaurants", quiet: "Quiet", family: "Families" };
  const strengths = (h, n = 3) => keys.map((k) => ({ k, label: SHORT[k] || label[k], v: h[k] }))
    .sort((a, b) => b.v - a.v || a.k.localeCompare(b.k)).slice(0, n);
  const areas = H.map((h) => Object.assign({}, h, { stands: strengths(h).map((s) => s.k) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const N = areas.length;
  const standsFor = (k) => areas.filter((h) => h.stands.includes(k));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (k) => (k >= 1000 ? `$${(k / 1000).toFixed(2)}M` : `$${k}K`);
  const num = (n) => Math.round(n).toLocaleString("en-CA");
  const SITE = "https://jp-glitch-ai.github.io/neighbourfit/";
  const BROKER = "Jason Pittelli, Realtor®, Bosley Real Estate Ltd., Brokerage";
  const CRIME_YEARS = String(META.crimeYears || "2023-2025").replace(/\s*-\s*/, " to ");
  const builtText = META.built ? new Date(META.built + "T12:00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) : "2026";

  // Inline SVG line icons (stroke = currentColor). Same drawings as hero-map.js.
  const svg = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const ICON = {
    parks: svg('<path d="M12 21v-6"/><path d="M12 3 6.5 11H9l-3.5 4.5h13L15 11h2.5z"/>'),
    safety: svg('<path d="M12 3 5 6v5.5c0 4.3 2.9 7.9 7 9.5 4.1-1.6 7-5.2 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>'),
    schools: svg('<path d="m2.5 9 9.5-4.5L21.5 9 12 13.5z"/><path d="M6.5 11v4.5c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3V11"/><path d="M21.5 9v5"/>'),
    transit: svg('<rect x="5.5" y="3" width="13" height="14" rx="3"/><path d="M5.5 10.5h13"/><path d="M9 14h.01M15 14h.01"/><path d="m8.5 20.5 1.5-3.5M15.5 20.5 14 17"/>'),
    walk: svg('<circle cx="13" cy="4.5" r="1.8"/><path d="m10.5 21 2-6 2.5 2.5V21"/><path d="m12.5 15-1-5.5"/><path d="M7.5 12.5 9 9l2.5-.5 2.5 2.5 3 1"/>'),
    nightlife: svg('<path d="M6.5 3v6a2 2 0 0 0 4 0V3"/><path d="M8.5 11v10"/><path d="M17.5 21V3c-2 1.2-3 3.6-3 6.5V13h3"/>'),
    quiet: svg('<path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z"/>'),
    family: svg('<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M12 17.2s-2.8-1.6-2.8-3.4a1.4 1.4 0 0 1 2.8-.6 1.4 1.4 0 0 1 2.8.6c0 1.8-2.8 3.4-2.8 3.4z"/>'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>')
  };
  const icon = (k) => ICON[k] || "";

  // Plain, sourced facts for one area. `own` adds the two facts Jason allows one area at a time only
  // (police-reported crime rate, median home value). They never go in a table or the CSV.
  function facts(h, own) {
    const x = h.facts || {}, out = [];
    if (x.greenPct != null) out.push({ k: "parks", text: `${x.greenPct}% green space` });
    if (x.subway != null) out.push({ k: "transit", text: `Subway station within 800 m: ${x.subway ? "yes" : "no"}` });
    if (x.schoolsNearby != null) out.push({ k: "schools", text: `${num(x.schoolsNearby)} ${x.schoolsNearby === 1 ? "school" : "schools"} within 1 km` });
    if (x.eqao != null) out.push({ k: "schools", text: `EQAO: ${x.eqao}% met the provincial standard` });
    if (x.kidsPct != null) out.push({ k: "family", text: `${x.kidsPct}% of residents are under 15` });
    if (own) {
      if (x.crimePer100k != null) out.push({ k: "safety", text: `Reported crime: ${num(x.crimePer100k)} per 100,000 people a year (Toronto Police, ${CRIME_YEARS}), for information only` });
      if (h.price) out.push({ k: "price", text: `Median home value about ${money(h.price)} (2021 Census)` });
    }
    return out;
  }

  const median = (a) => { a = a.filter((v) => v != null).sort((x, y) => x - y); if (!a.length) return 0; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const fact = (k) => areas.map((h) => (h.facts || {})[k]);
  // Count areas in bands, widest band first. edges = lower limits, e.g. [80, 70, 60, 0].
  const bands = (k, edges, unit) => edges.map((e, i) => ({
    label: i === 0 ? `${e}${unit} or more` : e === 0 ? `Under ${edges[i - 1]}${unit}` : `${e} to ${edges[i - 1] - 1}${unit}`,
    v: areas.filter((h) => { const v = (h.facts || {})[k]; return v != null && v >= e && (i === 0 || v < edges[i - 1]); }).length
  }));
  const nb = (v) => `${v} neighbourhood${v === 1 ? "" : "s"}`;

  // Findings shared by the Index page and the press kit. Each one is a fact about a measure:
  // a count or a median across all areas. None names an area or puts areas in order.
  function findings() {
    if (!N) return [];
    const SRC = {
      index: `The NeighbourhoodFit Index 2026, built ${builtText}`,
      eqao: `Ontario Ministry of Education, EQAO and OSSLT results ${META.eqao || ""}`.trim(),
      green: "City of Toronto Open Data, Green Spaces",
      ttc: "City of Toronto Open Data, TTC Routes and Schedules (GTFS)",
      census: `Statistics Canada ${META.census || 2021} Census, City of Toronto Neighbourhood Profiles`
    };
    const out = [];
    out.push({
      id: "stands-out", head: `Every one of Toronto's ${N} neighbourhoods stands out for something`,
      text: `We looked at ${keys.length} things home buyers ask about. For each neighbourhood we show its own three strongest. Each area has its own mix: busy, walkable streets and quiet streets pull in opposite directions.`,
      src: SRC.index, chartTitle: "How many neighbourhoods have each factor among their three strongest",
      rows: keys.map((k) => ({ label: SHORT[k], v: standsFor(k).length })), fmt: nb
    });
    const sub = areas.filter((h) => h.facts && h.facts.subway).length;
    if (sub && sub < N) out.push({
      id: "subway", head: `${sub} of ${N} neighbourhoods have a subway station within 800 metres`,
      text: `The other ${N - sub} have none within 800 metres. The Transit factor also counts how often TTC vehicles stop in each area.`,
      src: SRC.ttc, chartTitle: "Neighbourhoods with a subway station within 800 metres",
      rows: [{ label: "Station within 800 m", v: sub }, { label: "No station within 800 m", v: N - sub }], fmt: nb
    });
    const eq = fact("eqao");
    if (eq.some((v) => v != null)) {
      const m = Math.round(median(eq)), n80 = eq.filter((v) => v >= 80).length;
      out.push({
        id: "schools", head: `In the typical Toronto neighbourhood, ${m}% of students at nearby schools meet the provincial standard`,
        text: `That is the median of ${N} neighbourhoods. In ${n80} of them the share is 80% or more. Results cover schools inside or within 1 km of each neighbourhood.`,
        src: SRC.eqao, chartTitle: "Students meeting the provincial standard at nearby schools: number of neighbourhoods",
        rows: bands("eqao", [80, 70, 60, 0], "%"), fmt: nb
      });
    }
    const gr = fact("greenPct");
    if (gr.some((v) => v != null)) {
      const m = Math.round(median(gr)), n25 = gr.filter((v) => v >= 25).length;
      out.push({
        id: "parks", head: `The typical Toronto neighbourhood is ${m}% green space`,
        text: `That is the median of ${N} neighbourhoods. In ${n25} of them, a quarter or more of the land is green space.`,
        src: SRC.green, chartTitle: "Share of the land that is green space: number of neighbourhoods",
        rows: bands("greenPct", [30, 20, 10, 0], "%"), fmt: nb
      });
    }
    const kd = fact("kidsPct");
    if (kd.some((v) => v != null)) {
      const m = Math.round(median(kd)), n18 = kd.filter((v) => v >= 18).length;
      out.push({
        id: "families", head: `In the typical Toronto neighbourhood, ${m}% of residents are under 15`,
        text: `That is the median of ${N} neighbourhoods. In ${n18} of them the share is 18% or more.`,
        src: SRC.census, chartTitle: "Residents under 15: number of neighbourhoods",
        rows: bands("kidsPct", [20, 15, 10, 0], "%"), fmt: nb
      });
    }
    return out;
  }

  const cite = `Source: The NeighbourhoodFit Index 2026 (${SITE}toronto-index.html) by ${BROKER}, built ${builtText} from open public data.`;

  // The data download: A to Z, plain facts only. No order numbers, no scores, no home value, no crime rate.
  function csv() {
    const HD = window.HOOD_DISTRICT || {};
    const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const head = ["neighbourhood", "trreb_district", "trreb_community", "stands_out_for_1", "stands_out_for_2", "stands_out_for_3",
      "green_space_pct", "subway_within_800m", "schools_within_1km", "eqao_pct", "kids_under_15_pct"];
    const lines = [head.join(",")].concat(areas.map((h) => {
      const d = HD[String(h.id)] || {}, x = h.facts || {};
      return [h.name, d.d || "", d.c || "", ...h.stands.map((k) => SHORT[k]), x.greenPct, x.subway == null ? "" : x.subway ? "yes" : "no", x.schoolsNearby, x.eqao, x.kidsPct].map(cell).join(",");
    }));
    lines.push("", cell(cite + " Areas are listed A to Z. Stands out for = each area's own three strongest of " + keys.length + " factors."));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "neighbourhoodfit-index-2026-toronto.csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return lines;
  }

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

  window.NFIndex = { areas, strengths, standsFor, facts, findings, csv, cite, icon, label, esc, money, num, median, link, SITE, BROKER, keys, short: SHORT, built: META.built, builtText };
})();

// Press kit: every number is worked out from data/neighbourhoods.js via index-core.js, so it never goes stale.
(() => {
  const X = window.NFIndex, R = X.ranked, $ = (s) => document.querySelector(s);
  const val = (h, k) => Math.round(h[k] * 10);
  document.querySelectorAll(".js-n").forEach((e) => (e.textContent = R.length));
  $("#k-no1").textContent = R[0].name;
  const built = X.built ? new Date(X.built + "T12:00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) : "2026";
  $("#k-built").textContent = built;

  const best = (k) => R.slice().sort((a, b) => b[k] - a[k] || a.rank - b.rank)[0];
  const li = [`<b>${X.esc(R[0].name)}</b> is number 1 overall with an Index of ${R[0].index}. ${X.esc(R[1].name)} and ${X.esc(R[2].name)} follow.`]
    .concat(X.keys.map((k) => { const h = best(k); return `Best for ${X.short[k].toLowerCase()}: <b>${X.esc(h.name)}</b> (${val(h, k)}, overall rank ${h.rank}).`; }));
  $("#findings").innerHTML = li.map((t) => `<li>${t}</li>`).join("");
  $("#top10").innerHTML = R.slice(0, 10).map((h) =>
    `<li><a href="toronto-index.html#hood-${h.id}">${X.esc(h.name)}</a>: ${h.index}. Strongest on ${X.strengths(h).map((s) => s.label.toLowerCase()).join(", ")}.</li>`).join("");

  const cite = `Source: The NeighbourhoodFit Index 2026 (${X.SITE}toronto-index.html) by Jason Pittelli, Realtor®, Bosley Real Estate Ltd., Brokerage, built ${built} from open public data.`;
  $("#cite").value = cite;
  $("#copy-cite").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(cite); } catch { $("#cite").select(); document.execCommand("copy"); }
    $("#copy-cite").textContent = "Copied ✓"; setTimeout(() => ($("#copy-cite").textContent = "Copy citation"), 2000);
  });

  $("#csv").addEventListener("click", () => {
    const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [["rank", "neighbourhood", "overall", ...X.keys].join(",")]
      .concat(R.map((h) => [h.rank, h.name, h.index, ...X.keys.map((k) => val(h, k))].map(cell).join(",")));
    lines.push("", cell(cite));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "neighbourhoodfit-index-2026-toronto.csv";
    document.body.appendChild(a); a.click(); a.remove();
  });
})();

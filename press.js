// Press kit: every number, finding and chart is worked out from data/neighbourhoods.js via index-core.js,
// (no area is named in a finding or a chart, and nothing is put in order by score)
// so it never goes stale. Charts are drawn on canvas and download as PNG (1200x675 or 1080x1080).
(() => {
  const X = window.NFIndex, N = X.areas.length, $ = (s) => document.querySelector(s);
  const NAVY = "#0f1b2d", BLUE = "#2357d6", GOLD = "#b58e43", SKY = "#9cc0ff";
  const BROKER = X.BROKER, built = X.builtText;
  document.querySelectorAll(".js-n").forEach((e) => (e.textContent = N));
  $("#k-sub").textContent = X.areas.filter((h) => h.facts && h.facts.subway).length;
  $("#k-built").textContent = built; $("#k-built2").textContent = built;

  // Findings come from index-core.js, so this page and the Index page always agree.
  // Each one is a count or a median across all areas. None names an area.
  const F = X.findings();
  $("#findings").innerHTML = F.map((f) =>
    `<li><b>${X.esc(f.head)}.</b> ${X.esc(f.text)} <span class="pk-src">(${X.esc(f.src)})</span> <a href="#chart-${f.id}">Chart</a></li>`).join("");
  $("#stands").innerHTML = X.keys.map((k) =>
    `<li><a href="toronto-index.html?stands=${k}#all">${X.esc(X.short[k])}</a>: among the three strongest factors for ${X.standsFor(k).length} neighbourhoods.</li>`).join("");

  // ---------- charts ----------
  const FONT = "Poppins, system-ui, sans-serif";
  function wrap(ctx, text, maxW) {
    const out = []; let line = "";
    text.split(" ").forEach((w) => { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; });
    if (line) out.push(line); return out;
  }
  function fit(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + "…").width > maxW) text = text.slice(0, -1);
    return text.trimEnd() + "…";
  }
  function draw(cv, f, W, H) {
    cv.width = W; cv.height = H;
    const c = cv.getContext("2d"), pad = Math.round(W * 0.05), sq = H >= W;
    c.fillStyle = NAVY; c.fillRect(0, 0, W, H);
    c.fillStyle = GOLD; c.fillRect(pad, pad, 56, 5);
    c.textBaseline = "alphabetic"; c.textAlign = "left";
    c.fillStyle = SKY; c.font = `500 18px ${FONT}`;
    c.fillText("THE NEIGHBOURHOODFIT INDEX 2026  ·  TORONTO", pad, pad + 40);
    const tSize = sq ? 44 : 38; c.fillStyle = "#fff"; c.font = `600 ${tSize}px ${FONT}`;
    let y = pad + 40 + tSize + 14;
    wrap(c, f.chartTitle, W - pad * 2).forEach((l) => { c.fillText(l, pad, y); y += tSize * 1.25; });
    // footer
    c.font = `400 16px ${FONT}`; c.fillStyle = "#c9d3e0";
    const foot = wrap(c, `Source: ${f.src}.`, W - pad * 2);
    let fy = H - pad - 26 - (foot.length - 1) * 22;
    const footTop = fy - 22;
    foot.forEach((l) => { c.fillText(l, pad, fy); fy += 22; });
    c.fillStyle = "#fff"; c.font = `500 16px ${FONT}`;
    c.fillText(fit(c, `NeighbourhoodFit  ·  ${BROKER}`, W - pad * 2), pad, H - pad);
    // bars
    const top0 = y - tSize * 0.6, avail = footTop - 16 - top0, n = f.rows.length;
    const rh = Math.min(sq ? 78 : 60, avail / n), bh = Math.min(34, rh * 0.62), y0 = top0 + (avail - rh * n) / 2;
    const lSize = Math.max(15, Math.min(22, rh * 0.42));
    c.font = `600 ${lSize}px ${FONT}`;
    const labW = Math.min(W * 0.44, Math.max(...f.rows.map((r) => c.measureText(r.label).width)) + 18);
    c.font = `600 ${lSize}px ${FONT}`;
    const valW = Math.max(...f.rows.map((r) => c.measureText(f.fmt(r.v)).width)) + 14;
    const x0 = pad + labW, barMax = W - pad - x0 - valW, max = Math.max(...f.rows.map((r) => r.v), 1);
    f.rows.forEach((r, i) => {
      const cy = y0 + rh * i + rh / 2;
      c.textBaseline = "middle";
      c.fillStyle = r.hi || r.gold ? "#fff" : "#c9d3e0"; c.font = `${r.hi || r.gold ? 600 : 400} ${lSize}px ${FONT}`;
      c.fillText(fit(c, r.label, labW - 14), pad, cy);
      const bw = Math.max(r.v > 0 ? 4 : 0, barMax * r.v / max);
      c.fillStyle = r.gold ? GOLD : r.hi ? "#4f86ff" : BLUE;
      c.beginPath(); (c.roundRect ? c.roundRect(x0, cy - bh / 2, bw, bh, 6) : c.rect(x0, cy - bh / 2, bw, bh)); c.fill();
      c.fillStyle = "#fff"; c.font = `600 ${lSize}px ${FONT}`;
      c.fillText(f.fmt(r.v), x0 + bw + 10, cy);
    });
  }
  function save(cv, name) {
    cv.toBlob((b) => {
      const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, "image/png");
  }
  $("#charts").innerHTML = F.map((f) => `
    <figure class="pk-chart" id="chart-${f.id}">
      <canvas data-id="${f.id}" role="img" aria-label="${X.esc("Chart: " + f.chartTitle)}"></canvas>
      <figcaption>${X.esc(f.chartTitle)}
        <span><button class="pk-dl" type="button" data-id="${f.id}" data-w="1200" data-h="675">PNG 1200 by 675</button>
        <button class="pk-dl" type="button" data-id="${f.id}" data-w="1080" data-h="1080">Square 1080</button></span>
      </figcaption>
    </figure>`).join("");
  const paint = () => document.querySelectorAll("#charts canvas").forEach((cv) => draw(cv, F.find((f) => f.id === cv.dataset.id), 1200, 675));
  paint();
  // Redraw once Poppins has loaded, so downloads use the brand font.
  if (document.fonts && document.fonts.load) Promise.all(["400", "500", "600"].map((w) => document.fonts.load(`${w} 20px Poppins`))).then(paint, () => {});
  $("#charts").addEventListener("click", (e) => {
    const b = e.target.closest(".pk-dl"); if (!b) return;
    const cv = document.createElement("canvas"), w = +b.dataset.w, h = +b.dataset.h;
    draw(cv, F.find((f) => f.id === b.dataset.id), w, h);
    save(cv, `neighbourhoodfit-index-2026-${b.dataset.id}-${w === h ? "square" : "wide"}.png`);
  });

  // ---------- logos ----------
  function logo(bg, fg) {
    const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 360;
    const c = cv.getContext("2d");
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, 1200, 360); }
    c.textBaseline = "middle"; c.font = `400 104px ${FONT}`;
    const a = "Neighbourhood", wa = c.measureText(a).width;
    c.font = `600 104px ${FONT}`; const wb = c.measureText("Fit").width, x = (1200 - wa - wb) / 2;
    c.font = `400 104px ${FONT}`; c.fillStyle = fg; c.fillText(a, x, 160);
    c.font = `600 104px ${FONT}`; c.fillStyle = fg === "#fff" ? "#6f9bff" : BLUE; c.fillText("Fit", x + wa, 160);
    c.font = `400 30px ${FONT}`; c.fillStyle = fg === "#fff" ? "#c9d3e0" : "#5f6b78"; c.textAlign = "center";
    c.fillText("An educated approach to where you live", 600, 262);
    return cv;
  }
  document.querySelectorAll("[data-logo]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.logo;
    save(k === "dark" ? logo(NAVY, "#fff") : k === "white" ? logo("#fff", NAVY) : logo(null, "#fff"), `neighbourhoodfit-logo-${k}.png`);
  }));

  // ---------- copy + CSV ----------
  const copy = async (btn, text, field) => {
    try { await navigator.clipboard.writeText(text); } catch { if (field) { field.select(); document.execCommand("copy"); } }
    const t = btn.textContent; btn.textContent = "Copied"; setTimeout(() => (btn.textContent = t), 2000);
  };
  const cite = X.cite;
  $("#cite").value = cite;
  $("#copy-cite").addEventListener("click", (e) => copy(e.currentTarget, cite, $("#cite")));
  $("#copy-about").addEventListener("click", (e) => copy(e.currentTarget, $("#about").textContent.replace(/\s+/g, " ").trim()));

  document.querySelectorAll(".js-csv").forEach((b) => b.addEventListener("click", X.csv));
})();

/* "Find the one that fits you" section for the end of Index pages.
 * Self-contained (own styles), so the Index page needs only: <script src="fit-cta.js?v=1" defer></script>
 * It goes just above the footer links (.ti-foot), or at the end of <main>. */
(function () {
  if (document.getElementById("fit-cta") || document.querySelector(".ng-cta")) return;   // page already has its own fit section
  var css = "" +
    ".fit-cta{background:#fff;border:1px solid #e3e7ee;border-radius:18px;padding:26px 28px;margin:28px 0 18px;display:grid;grid-template-columns:1fr auto;gap:18px;align-items:center}" +
    ".fit-cta h2{margin:0 0 6px;font-size:22px;font-weight:600;color:var(--navy,#0f1b2d)}" +
    ".fit-cta p{margin:0;color:var(--slate,#5f6b78);line-height:1.6}" +
    ".fit-cta a{display:inline-block;background:var(--blue,#1f5fd6);color:#fff;border-radius:999px;padding:14px 24px;font-size:14px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;text-decoration:none;white-space:nowrap}" +
    ".fit-cta a:hover{filter:brightness(.93)}" +
    ".fit-cta a:focus-visible{outline:3px solid #9ec0ff;outline-offset:2px}" +
    ".ex-bottom .fit-cta{grid-template-columns:1fr;padding:18px;margin:18px 0}.ex-bottom .fit-cta a{text-align:center}" +
    "@media (max-width:640px){.fit-cta{grid-template-columns:1fr;padding:22px}.fit-cta a{text-align:center}}";
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var q = new URLSearchParams(location.search), keep = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "gclid"];
  var href = new URL("index.html", location.href);
  keep.forEach(function (k) { if (q.get(k)) href.searchParams.set(k, q.get(k)); });   // keep ad tags from the visit
  if (!href.searchParams.get("utm_source")) {
    href.searchParams.set("utm_source", "index");
    href.searchParams.set("utm_medium", "cta");
    href.searchParams.set("utm_campaign", "find-your-fit");
  }

  var box = document.createElement("section");
  box.id = "fit-cta";
  box.className = "fit-cta";
  box.setAttribute("aria-labelledby", "fit-cta-h");
  box.innerHTML = '<div><h2 id="fit-cta-h">Find the one that fits you</h2>' +
    "<p>The Index compares neighbourhoods on public data. The right fit depends on how you live. " +
    "Answer a few quick questions and see the neighbourhoods that match you. Free, about a minute.</p></div>" +
    '<a href="' + href.toString().replace(/"/g, "&quot;") + '">Find my fit</a>';

  var sig = document.querySelector(".ex-bottom .sig") || document.querySelector("main .sig");   // Explore map: inside the side panel
  var foot = document.querySelector(".ti-foot");
  var main = document.querySelector("main");
  if (sig && sig.parentNode) sig.parentNode.insertBefore(box, sig);          // above Jason's signature
  else if (foot && foot.parentNode) foot.parentNode.insertBefore(box, foot);
  else if (main) main.appendChild(box);
  else document.body.appendChild(box);
})();

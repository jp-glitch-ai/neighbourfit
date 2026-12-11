/* Client link (with/<agent>/): tag the buttons and count one open per browser per day.
 * Opens go to the same lead receiver (config.js leadEndpoint) as type "link-open"; it writes them to the "Opens" tab.
 * Not counted: ?preview=1, or a browser marked as the owner's on share.html. */
(function () {
  var CAMPAIGN = "with-jason-pittelli";
  var TAGS = { utm_source: "client-link", utm_medium: "referral", utm_campaign: CAMPAIGN };
  var q = new URLSearchParams(location.search);
  if (q.get("utm_content")) TAGS.utm_content = q.get("utm_content");   // e.g. which client or channel Jason sent it to

  function tag(id) {
    var a = document.getElementById(id);
    if (!a) return;
    var u = new URL(a.getAttribute("href"), location.href);
    Object.keys(TAGS).forEach(function (k) { u.searchParams.set(k, TAGS[k]); });
    a.href = u.toString();
  }
  tag("cl-start");
  tag("cl-listings");

  var store = null;
  try { store = window.localStorage; } catch (e) { /* storage blocked: still count, once per page view */ }
  function get(k) { try { return store ? store.getItem(k) : null; } catch (e) { return null; } }
  if (q.get("preview") === "1" || get("nf_owner") === "1") return;

  var day = new Date().toISOString().slice(0, 10), key = "nf_open_" + CAMPAIGN;
  if (get(key) === day) return;                                     // already counted today on this browser

  var url = window.CONFIG && window.CONFIG.leadEndpoint;
  if (!url || window.NF_TEST) return;
  var ref = "";
  try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) { ref = ""; }
  var body = JSON.stringify({ type: "link-open", link: CAMPAIGN, content: TAGS.utm_content || "", ref: ref, at: new Date().toISOString() });
  try {
    fetch(url, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: body, keepalive: true })
      .then(function () { if (store) try { store.setItem(key, day); } catch (e) {} })
      .catch(function () {});
  } catch (e) { /* counting must never break the page */ }
})();

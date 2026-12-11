/* share.html: build Jason's client link and message, copy buttons, "don't count me" switch. */
(function () {
  var BASE = new URL("with/jason-pittelli/", location.href).toString();
  var $ = function (id) { return document.getElementById(id); };
  var store = null;
  try { store = window.localStorage; } catch (e) { store = null; }

  function slug(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20);
  }
  function first(s) { return String(s || "").trim().replace(/\s+/g, " ").slice(0, 40); }

  function link() {
    var t = slug($("sh-tag").value);
    return t ? BASE + "?utm_content=" + encodeURIComponent(t) : BASE;
  }
  function message() {
    var n = first($("sh-name").value);
    return (n ? "Hi " + n + "," : "Hi,") + "\n\n" +
      "Here is a free tool I use with my buyers. Answer a few quick questions about how you live, " +
      "and it shows the Toronto neighbourhoods that fit you: schools, transit, parks and more. It takes about a minute.\n\n" +
      link() + "\n\n" +
      "Send me your top matches and I will pull the homes for sale there.\n\n" +
      "Jason Pittelli, Realtor®\n647 270 2157\nBosley Real Estate Ltd., Brokerage";
  }
  var edited = false;
  function render() {
    $("sh-link").value = link();
    if (!edited) $("sh-msg").value = message();
  }

  function copy(text, okId) {
    var done = function () { $(okId).textContent = "Copied."; setTimeout(function () { $(okId).textContent = ""; }, 2500); };
    var fallback = function () {
      var t = document.createElement("textarea");
      t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(t);
      if (ok) done(); else $(okId).textContent = "Copy did not work. Select the text and press Ctrl+C.";
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  $("sh-name").addEventListener("input", function () { render(); });
  $("sh-tag").addEventListener("input", function () { render(); });
  $("sh-msg").addEventListener("input", function () { edited = true; });
  $("sh-copy-link").addEventListener("click", function () { copy($("sh-link").value, "sh-ok-link"); });
  $("sh-copy-msg").addEventListener("click", function () {
    // If Jason edited the message, keep his words but make sure the link in it is the current one.
    var text = edited ? $("sh-msg").value.replace(/https?:\/\/\S*with\/jason-pittelli\/\S*/g, link()) : message();
    copy(text, "sh-ok-msg");
  });

  var owner = $("sh-owner");
  owner.checked = !!(store && store.getItem("nf_owner") === "1");
  owner.addEventListener("change", function () {
    if (!store) return;
    try { owner.checked ? store.setItem("nf_owner", "1") : store.removeItem("nf_owner"); } catch (e) {}
  });

  render();
})();

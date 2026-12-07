// Phone verification shared by every lead form (index.html, offmarket.html, sell-as-is.html).
// Flow: text a one-time code (sendCode) -> visitor types it (checkCode) -> the receiver returns a signed
// token -> the lead is posted with phone + phoneToken. The receiver (apps-script/Code.gs) refuses any
// lead without a valid token, so nothing here is a security control by itself.
(() => {
  const C = window.CONFIG || {};
  const RESEND_WAIT_MS = 30000;
  let known = null; // { phone, token, exp } for the number verified during this visit (memory only, never stored)

  // Canada/US only: 10 digits (optional leading 1), area code and exchange start 2-9. Returns "+1XXXXXXXXXX" or "".
  function normalize(raw) {
    let d = String(raw || "").replace(/\D/g, "");
    if (d.length === 11 && d[0] === "1") d = d.slice(1);
    return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? "+1" + d : "";
  }

  function pretty(e164) {
    const d = String(e164 || "").replace(/\D/g, "").slice(-10);
    return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(e164 || "");
  }

  // POST JSON as text/plain (a "simple" request: no CORS preflight, which Apps Script can't answer) and read the reply.
  async function post(body) {
    if (!C.leadEndpoint) return { ok: false, error: "offline" };
    try {
      const res = await fetch(C.leadEndpoint, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(body) });
      const data = await res.json();
      return data && typeof data === "object" ? data : { ok: false, error: "network" };
    } catch (err) {
      console.warn("[NeighbourFit] request failed", err);
      return { ok: false, error: "network" };
    }
  }

  const MESSAGES = {
    "bad phone": "That doesn't look like a Canadian or US mobile number we can text. Please check it and try again.",
    "throttled": "Too many tries for now. Please wait about 10 minutes and try again.",
    "bad code": "That code isn't right. Please check the text and try again.",
    "expired": "That code has expired or was already used. Tap “Text me a new code”.",
    "sms": "We couldn't send a text just now. Please try again in a minute.",
    "phone not verified": "We couldn't confirm your number. Please verify it again.",
    "offline": "This form is paused right now. Please try again later.",
    "network": "We couldn't reach the server. Please check your connection and try again."
  };
  function message(code) {
    return MESSAGES[code] || "Something went wrong on our side. Please try again in a moment.";
  }

  function forget() { known = null; }

  // Remove the code box and bring the form's own fields back.
  function reset(form) {
    if (!form) return;
    form.querySelectorAll(":scope > .verify").forEach((el) => el.remove());
    form.querySelectorAll(":scope > .verify-hide").forEach((el) => el.classList.remove("verify-hide"));
  }

  // Resolves { phone, token } once the number is verified, { error: "sentence" } if it can't start,
  // or null if the visitor chose "Change number".
  async function verify(form, rawPhone, trapValue) {
    const phone = normalize(rawPhone);
    if (!phone) return { error: message("bad phone") };
    if (known && known.phone === phone && known.exp - Date.now() > 60000) return { phone, token: known.token };

    const sent = await post({ action: "sendCode", phone, website: trapValue || "" });
    if (!sent.ok) return { error: message(sent.error) };

    reset(form);
    [...form.children].forEach((el) => el.classList.add("verify-hide"));
    const box = document.createElement("div");
    box.className = "verify";
    box.innerHTML = `
      <p class="verify-text"></p>
      <input class="verify-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" placeholder="6-digit code" aria-label="6-digit code" />
      <p class="verify-err" role="alert"></p>
      <button class="btn primary verify-go" type="button">Verify and continue</button>
      <p class="verify-links"><button class="verify-link verify-resend" type="button">Text me a new code</button><button class="verify-link verify-change" type="button">Change number</button></p>`;
    const text = box.querySelector(".verify-text"), input = box.querySelector(".verify-code"), err = box.querySelector(".verify-err");
    const go = box.querySelector(".verify-go"), resend = box.querySelector(".verify-resend"), change = box.querySelector(".verify-change");
    text.textContent = `We texted a 6-digit code to ${pretty(phone)}. Enter it to continue.`;
    form.appendChild(box);
    input.focus();

    return new Promise((resolve) => {
      let busy = false, resendTimer = null;

      async function check() {
        if (busy) return;
        const code = input.value.replace(/\D/g, "");
        if (code.length < 4) { err.textContent = "Enter the 6-digit code from the text."; input.focus(); return; }
        busy = true; go.disabled = true; go.textContent = "Checking…"; err.textContent = "";
        const r = await post({ action: "checkCode", phone, code });
        if (r.ok && r.token) {
          clearTimeout(resendTimer);
          known = { phone, token: r.token, exp: Number(String(r.token).split(".")[0]) || 0 };
          box.innerHTML = '<p class="verify-ok">✓ Number verified</p>';
          resolve({ phone, token: r.token });
          return;
        }
        busy = false; go.disabled = false; go.textContent = "Verify and continue";
        err.textContent = message(r.error);
        input.value = ""; input.focus();
      }

      go.addEventListener("click", check);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); check(); } // must not submit the surrounding form
      });

      resend.addEventListener("click", async () => {
        if (resend.disabled) return;
        resend.disabled = true; err.textContent = "";
        resendTimer = setTimeout(() => { resend.disabled = false; }, RESEND_WAIT_MS);
        const r = await post({ action: "sendCode", phone, website: trapValue || "" });
        if (r.ok) { text.textContent = `We texted a new code to ${pretty(phone)}. Enter it to continue.`; input.value = ""; input.focus(); }
        else err.textContent = message(r.error);
      });

      change.addEventListener("click", () => {
        clearTimeout(resendTimer);
        reset(form);
        resolve(null);
      });
    });
  }

  window.NFVerify = { normalize, pretty, post, message, verify, reset, forget };
})();

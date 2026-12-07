/**
 * NeighbourFit lead receiver (Google Apps Script web app).
 * Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
 * Copy the /exec URL into config.js -> leadEndpoint.
 * To update code without changing the URL: Deploy > Manage deployments > Edit > Version: New version.
 * See OPERATIONS.md for pause/restart/troubleshooting.
 *
 * Phone verification (Twilio Verify): every lead must carry a phone number that was confirmed by a
 * one-time text code. Three kinds of POST arrive here:
 *   {action:"sendCode", phone}        -> texts a code            -> {ok:true}
 *   {action:"checkCode", phone, code} -> checks it               -> {ok:true, phone, token}
 *   the lead + phone + phoneToken     -> saved only if the token is valid for that phone
 * Twilio keys are NOT in this file. Put them in Project Settings > Script Properties:
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID
 */
const NOTIFY_EMAIL = Session.getEffectiveUser().getEmail(); // the script owner; or hard-code an address
const NOTIFY_TIERS = ["HOT", "WARM"];                     // which leads trigger an instant email
const TIERS = ["HOT", "WARM", "NURTURE"];
const MAX_LEN = 300;                                       // per-field cap
const DEDUPE_ROWS = 500;                                   // how many recent rows to check for repeats

// Text-message limits (each text costs money; these stop someone running up the bill).
const MAX_SENDS_PER_PHONE = 3;    // codes texted to one number per 10 minutes
const MAX_SENDS_PER_HOUR = 40;    // codes texted in total per hour
const MAX_CHECKS_PER_PHONE = 8;   // code guesses for one number per 10 minutes
const TOKEN_MINUTES = 120;        // how long a verified number stays valid for sending the lead

const COLUMNS = ["createdAt", "tier", "score", "name", "email", "phone", "stage", "timeline",
  "preapproved", "budget", "topMatches", "priorities", "source", "campaign", "status"];

// Set to your Sheet's ID (from its URL) when using a standalone script; leave "" if the script is bound to the Sheet.
const SHEET_ID = "";

function doPost(e) {
  try {
    const lead = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    // Spam trap: real visitors never see or fill the hidden "website" field.
    if (lead.website) return reply_({ ok: true, ignored: "honeypot" });

    if (lead.action === "sendCode") return reply_(sendCode_(lead));
    if (lead.action === "checkCode") return reply_(checkCode_(lead));

    const err = validate_(lead);
    if (err) { console.warn("Rejected lead: " + err); return reply_({ ok: false, error: err }); }

    lead.status = "New";
    const row = COLUMNS.map((c) => clean_(lead[c]));

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = getSheet_();
      if (isDuplicate_(sheet, row)) return reply_({ ok: true, duplicate: true });
      sheet.appendRow(row);
    } finally {
      lock.releaseLock();
    }

    if (NOTIFY_TIERS.includes(lead.tier) && NOTIFY_EMAIL) {
      MailApp.sendEmail({
        to: NOTIFY_EMAIL,
        subject: `🔥 ${lead.tier} lead: ${plain_(lead.name)} — ${plain_(lead.timeline)} mo, ${plain_(lead.budget)}`,
        body:
          `${plain_(lead.name)} (${plain_(lead.email)})\n` +
          `Phone: ${prettyPhone_(lead.e164)} / ${lead.e164} (verified by text)\n` +
          `Stage: ${plain_(lead.stage)} | Pre-approved: ${lead.preapproved === true}\n` +
          `Top matches: ${plain_(lead.topMatches)}\nSource: ${plain_(lead.source)} ${plain_(lead.campaign)}\n\n` +
          `Call within 5 minutes — speed to lead wins.`
      });
    }
    return reply_({ ok: true });
  } catch (err) {
    console.error("doPost failed: " + (err && err.stack || err)); // visible under Executions in the Apps Script editor
    return reply_({ ok: false, error: "server" });
  }
}

function validate_(lead) {
  if (typeof lead !== "object" || lead === null || Array.isArray(lead)) return "not an object";
  if (!lead.name || String(lead.name).trim().length < 1) return "missing name";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(lead.email || ""))) return "bad email";
  if (!TIERS.includes(lead.tier)) return "bad tier";
  const phone = normalizePhone_(lead.phone);
  if (!phone) return "bad phone";
  if (!tokenOk_(phone, lead.phoneToken)) return "phone not verified";
  lead.e164 = phone;                 // +16475550123, used in the alert email
  lead.phone = prettyPhone_(phone);  // (647) 555-0123 in the Sheet: stays text, no leading + for Sheets to mangle
  return "";
}

// ---------- Phone verification ----------

// Canada/US numbers only: 10 digits (optional leading 1), area code and exchange start 2-9. Returns +1XXXXXXXXXX or "".
function normalizePhone_(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.length === 11 && d[0] === "1") d = d.slice(1);
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? "+1" + d : "";
}

function prettyPhone_(e164) {
  const d = String(e164).slice(2);
  return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
}

// Counts one use of `key`; false once `max` uses happened within `seconds`.
function bump_(key, max, seconds) {
  const cache = CacheService.getScriptCache(), n = Number(cache.get(key) || 0);
  if (n >= max) return false;
  cache.put(key, String(n + 1), seconds);
  return true;
}

function sendCode_(b) {
  const phone = normalizePhone_(b.phone);
  if (!phone) return { ok: false, error: "bad phone" };
  if (!bump_("send:" + phone, MAX_SENDS_PER_PHONE, 600) || !bump_("send:all", MAX_SENDS_PER_HOUR, 3600)) {
    console.warn("Code send throttled for " + phone);
    return { ok: false, error: "throttled" };
  }
  const r = twilio_("Verifications", { To: phone, Channel: "sms" });
  if (r.code >= 200 && r.code < 300) return { ok: true };
  console.warn("Twilio send failed " + r.code + " " + JSON.stringify(r.body));
  const tw = Number(r.body.code); // Twilio's own error number
  if (r.code === 429 || tw === 60203) return { ok: false, error: "throttled" };              // too many sends to this number
  if (tw === 60200 || tw === 60205 || r.code === 400 || r.code === 403) return { ok: false, error: "bad phone" }; // invalid, landline, blocked region
  return { ok: false, error: "sms" };
}

function checkCode_(b) {
  const phone = normalizePhone_(b.phone), code = String(b.code || "").trim();
  if (!phone || !/^\d{4,10}$/.test(code)) return { ok: false, error: "bad code" };
  if (!bump_("check:" + phone, MAX_CHECKS_PER_PHONE, 600)) return { ok: false, error: "throttled" };
  const r = twilio_("VerificationCheck", { To: phone, Code: code });
  if (r.code === 200 && r.body.status === "approved") return { ok: true, phone: phone, token: token_(phone) };
  if (r.code === 200) return { ok: false, error: "bad code" };
  if (r.code === 404) return { ok: false, error: "expired" };   // no pending verification: expired (10 min), already used, or too many tries
  if (r.code === 429) return { ok: false, error: "throttled" };
  console.warn("Twilio check failed " + r.code + " " + JSON.stringify(r.body));
  return { ok: false, error: "sms" };
}

function twilio_(path, payload) {
  const p = PropertiesService.getScriptProperties();
  const sid = p.getProperty("TWILIO_ACCOUNT_SID"), tok = p.getProperty("TWILIO_AUTH_TOKEN"), svc = p.getProperty("TWILIO_VERIFY_SID");
  if (!sid || !tok || !svc) throw new Error("Twilio script properties missing (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID)");
  const res = UrlFetchApp.fetch("https://verify.twilio.com/v2/Services/" + encodeURIComponent(svc) + "/" + path, {
    method: "post", payload: payload, muteHttpExceptions: true, // an object payload is sent as a form, which is what Twilio expects
    headers: { Authorization: "Basic " + Utilities.base64Encode(sid + ":" + tok) }
  });
  let body = {};
  try { body = JSON.parse(res.getContentText()) || {}; } catch (_) {}
  return { code: res.getResponseCode(), body: body };
}

// The proof a number was verified: "<expiry ms>.<signature of phone|expiry>". Only this script knows the signing secret.
function secret_() {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty("PHONE_TOKEN_SECRET");
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty("PHONE_TOKEN_SECRET", s); }
  return s;
}
function sign_(text) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret_())).replace(/=+$/, ""); }
function token_(phone) { const exp = Date.now() + TOKEN_MINUTES * 60000; return exp + "." + sign_(phone + "|" + exp); }
function tokenOk_(phone, token) {
  const m = /^(\d{13})\.([A-Za-z0-9_-]+)$/.exec(String(token || ""));
  return !!m && Number(m[1]) > Date.now() && sign_(phone + "|" + m[1]) === m[2];
}

// Neutralise spreadsheet formulas (=, +, -, @) and cap length.
function clean_(v) {
  if (v === undefined || v === null) return "";
  if (typeof v === "boolean" || typeof v === "number") return v;
  let s = String(v).replace(/[\r\n\t]+/g, " ").slice(0, MAX_LEN);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function plain_(v) { return String(v === undefined || v === null ? "" : v).replace(/[\r\n]+/g, " ").slice(0, MAX_LEN); }

// Same email + same createdAt already in the recent rows = a resend, not a new lead.
function isDuplicate_(sheet, row) {
  const last = sheet.getLastRow();
  if (last < 2) return false;
  const start = Math.max(2, last - DEDUPE_ROWS + 1);
  const recent = sheet.getRange(start, 1, last - start + 1, 5).getDisplayValues(); // createdAt..email
  const key = String(row[0]) + "|" + String(row[4]).toLowerCase();
  return recent.some((r) => (r[0] + "|" + String(r[4]).toLowerCase()) === key);
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run once from the editor (and again after pasting a new version): creates the Leads tab and asks for permissions.
// Since phone verification was added, running it also asks for the "connect to an external service" permission
// (needed to reach Twilio). Approve it, or no codes can be sent.
function setup() {
  getSheet_();
  secret_(); // creates PHONE_TOKEN_SECRET on first run
  Logger.log("Ready. Hot-lead emails go to " + NOTIFY_EMAIL + " (quota left: " + MailApp.getRemainingDailyQuota() + ")");
  const p = PropertiesService.getScriptProperties();
  const missing = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SID"].filter((k) => {
    const set = !!p.getProperty(k);
    Logger.log(k + ": " + (set ? "set" : "MISSING")); // never logs the value
    return !set;
  });
  if (missing.length) {
    Logger.log("Phone verification will NOT work until these are added under Project Settings > Script Properties: " + missing.join(", "));
  } else {
    UrlFetchApp.getRequest("https://verify.twilio.com/"); // builds a request without sending it; makes sure the external-service permission is granted
    Logger.log("Twilio properties are present. Deploy > Manage deployments > Edit > New version to go live.");
  }
}

function getSheet_() {
  const ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName("Leads");
  if (!sh) {
    sh = ss.insertSheet("Leads");
    sh.appendRow(COLUMNS);
    sh.setFrozenRows(1);
  }
  return sh;
}

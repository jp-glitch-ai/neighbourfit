/**
 * NeighbourFit lead receiver (Google Apps Script web app).
 * Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
 * Copy the /exec URL into config.js -> leadEndpoint.
 * To update code without changing the URL: Deploy > Manage deployments > Edit > Version: New version.
 * See OPERATIONS.md for pause/restart/troubleshooting.
 */
const NOTIFY_EMAIL = Session.getEffectiveUser().getEmail(); // the script owner; or hard-code an address
const NOTIFY_TIERS = ["HOT", "WARM"];                     // which leads trigger an instant email
const TIERS = ["HOT", "WARM", "NURTURE"];
const MAX_LEN = 300;                                       // per-field cap
const DEDUPE_ROWS = 500;                                   // how many recent rows to check for repeats

const COLUMNS = ["createdAt", "tier", "score", "name", "email", "phone", "stage", "timeline",
  "preapproved", "budget", "topMatches", "priorities", "source", "campaign", "status",
  // Listing-request columns (listings.html). Keep new columns at the end so old rows stay lined up.
  "type", "area", "homeType", "bedrooms", "frequency", "matters", "commute", "mustHaves",
  // CASL consent record: what they agreed to, when (their clock and ours) and on which page.
  "consent", "consentText", "consentAt", "consentPage", "receivedAt"];
const MAX_ALERTS_PER_HOUR = 30;                            // listing-request emails; rows are still saved above this
const REPEAT_HOURS = 6;                                    // same email + same area inside this window = one request (Apps Script cache limit is 6 h)

// Set to your Sheet's ID (from its URL) when using a standalone script; leave "" if the script is bound to the Sheet.
const SHEET_ID = "";

function doPost(e) {
  try {
    const lead = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    // Spam trap: real visitors never see or fill the hidden "website" field.
    if (lead.website) { console.warn("Honeypot hit, lead dropped: " + plain_(lead.email)); return reply_({ ok: true, ignored: "honeypot" }); }

    // Client link opens (client-link.js): count only, no lead row, no email.
    if (lead && lead.type === "link-open") return reply_(logOpen_(lead));

    const err = validate_(lead);
    if (err) { console.warn("Rejected lead: " + err); return reply_({ ok: false, error: err }); }

    lead.status = "New";
    lead.receivedAt = new Date().toISOString();               // server clock; the client cannot set it
    const isListing = lead.type === "listing-request";
    const cache = CacheService.getScriptCache();
    const repeatKey = "lr:" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
      String(lead.email).toLowerCase() + "|" + String(lead.area || "").toLowerCase()));
    if (isListing && cache.get(repeatKey)) return reply_({ ok: true, duplicate: true }); // repeat click or replay
    const row = COLUMNS.map((c) => clean_(lead[c]));
    let rowNumber = 0;

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = getSheet_();
      if (isDuplicate_(sheet, row)) return reply_({ ok: true, duplicate: true });
      sheet.appendRow(row);
      rowNumber = sheet.getLastRow();
      if (isListing) cache.put(repeatKey, "1", REPEAT_HOURS * 3600);
    } finally {
      lock.releaseLock();
    }

    // The lead is saved. A mail problem must not lose it or hide it: mark the row instead.
    try {
      if (isListing && NOTIFY_EMAIL) {
        const hour = "alerts:" + new Date().toISOString().slice(0, 13), n = Number(cache.get(hour) || 0);
        if (n >= MAX_ALERTS_PER_HOUR) { markRow_(rowNumber, "New - EMAIL HELD (over " + MAX_ALERTS_PER_HOUR + " an hour)"); return reply_({ ok: true, held: true }); }
        cache.put(hour, String(n + 1), 3700);
        sendListingRequest_(lead);
      } else if (NOTIFY_TIERS.includes(lead.tier) && NOTIFY_EMAIL) {
      MailApp.sendEmail({
        to: NOTIFY_EMAIL,
        subject: `🔥 ${lead.tier} lead: ${plain_(lead.name)} — ${plain_(lead.timeline)} mo, ${plain_(lead.budget)}`,
        body:
          `${plain_(lead.name)} (${plain_(lead.email)}${lead.phone ? ", " + plain_(lead.phone) : ""})\n` +
          `Stage: ${plain_(lead.stage)} | Pre-approved: ${lead.preapproved === true}\n` +
          `Top matches: ${plain_(lead.topMatches)}\nSource: ${plain_(lead.source)} ${plain_(lead.campaign)}\n\n` +
          `Call within 5 minutes — speed to lead wins.`
      });
    }
    } catch (mailErr) {
      console.error("Lead saved but email failed: " + (mailErr && mailErr.message || mailErr));
      markRow_(rowNumber, "New - EMAIL FAILED");
    }
    return reply_({ ok: true });
  } catch (err) {
    console.error("doPost failed: " + (err && err.stack || err)); // visible under Executions in the Apps Script editor
    return reply_({ ok: false, error: "server" });
  }
}

// "New listing request" email: the buyer's search, laid out for a REALM saved search with auto-email.
// Reply goes straight to the buyer.
function sendListingRequest_(lead) {
  const h = (v) => plain_(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const table = (rows) => '<table style="border-collapse:collapse;width:100%;max-width:520px;margin:8px 0 18px">' +
    rows.filter((r) => r[1]).map((r) => '<tr><td style="padding:9px 12px;border:1px solid #e3e7ee;color:#5f6b78;font-size:13px;width:140px">' + r[0] +
      '</td><td style="padding:9px 12px;border:1px solid #e3e7ee;font-size:15px;color:#0f1b2d">' + h(r[1]) + "</td></tr>").join("") + "</table>";
  const html = '<div style="font-family:Arial,sans-serif;color:#0f1b2d;max-width:560px">' +
    '<h2 style="font-weight:600;font-size:20px">New listing request: a buyer in ' + h(lead.area) + "</h2>" +
    "<p>" + h(lead.name) + " just asked NeighbourhoodFit for listings in " + h(lead.area) + ", to be sent by email. Reply to this email to reach them directly.</p>" +
    table([["Name", lead.name], ["Email", lead.email], ["Phone", lead.phone]]) +
    "<p><b>Their search, for the MLS auto-email:</b></p>" +
    table([["Area", lead.area], ["Home type", lead.homeType], ["Budget", lead.budget], ["Bedrooms", lead.bedrooms], ["New matches", lead.frequency]]) +
    "<p>Set up a REALM saved search for " + h(lead.area) + " matching their search, sent " + h(String(lead.frequency || "").toLowerCase()) + ".</p>" +
    ((lead.matters || lead.commute || lead.mustHaves) ? "<p><b>What else they told us:</b></p>" +
      table([["What matters most", lead.matters], ["Commute", lead.commute], ["Must-haves", lead.mustHaves]]) : "") +
    '<p style="color:#5f6b78;font-size:12px">Consent to email: ' + (lead.consent === true ? "yes, ticked " + h(lead.consentAt) + " (&quot;" + h(lead.consentText) + "&quot;)" : "NOT RECORDED") + '. Source: ' + h(lead.source) + " " + h(lead.campaign) +
    ". Buyers usually go with the first agent who answers. Reply within the hour.</p></div>";
  const opts = {
    to: NOTIFY_EMAIL,
    subject: "New listing request: a buyer in " + plain_(lead.area),
    htmlBody: html,
    body: plain_(lead.name) + " (" + plain_(lead.email) + ") wants listings in " + plain_(lead.area) + ": " + plain_(lead.homeType) + ", " +
      plain_(lead.budget) + ", " + plain_(lead.bedrooms) + " bedrooms, " + plain_(lead.frequency) + "."
  };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(lead.email))) opts.replyTo = String(lead.email);
  MailApp.sendEmail(opts);
}

// One row per counted open in the "Opens" tab: date, which link, which client tag, referring site.
// Capped per hour so a bot cannot flood the Sheet. Opens never send email.
const OPEN_COLUMNS = ["openedAt", "link", "client", "fromSite"];
const MAX_OPENS_PER_HOUR = 200;
function logOpen_(o) {
  const link = String(o.link || "").toLowerCase();
  if (!/^[a-z0-9-]{1,60}$/.test(link)) return { ok: false, error: "bad link" };
  const cache = CacheService.getScriptCache(), hour = "opens:" + new Date().toISOString().slice(0, 13);
  const n = Number(cache.get(hour) || 0);
  if (n >= MAX_OPENS_PER_HOUR) return { ok: true, held: true };
  cache.put(hour, String(n + 1), 3700);
  const tidy = (v, max) => { let t = plain_(v).replace(/[^\w .:-]/g, "").slice(0, max); if (/^[=+\-@]/.test(t)) t = "'" + t; return t; };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName("Opens");
    if (!sh) { sh = ss.insertSheet("Opens"); sh.appendRow(OPEN_COLUMNS); sh.setFrozenRows(1); }
    sh.appendRow([new Date().toISOString(), link, tidy(o.content, 30), tidy(o.ref, 80)]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, counted: true };
}

function markRow_(rowNumber, text) {
  try { if (rowNumber > 1) getSheet_().getRange(rowNumber, COLUMNS.indexOf("status") + 1).setValue(text); }
  catch (e) { console.error("Could not mark row " + rowNumber + ": " + e); }
}

function validate_(lead) {
  if (typeof lead !== "object" || lead === null || Array.isArray(lead)) return "not an object";
  if (!lead.name || String(lead.name).trim().length < 1) return "missing name";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(lead.email || ""))) return "bad email";
  if (String(lead.email).length > 254) return "email too long";
  if (!TIERS.includes(lead.tier)) return "bad tier";
  if (lead.type === "listing-request") {
    if (lead.consent !== true) return "no consent";            // CASL: no ticked box, no request
    if (!String(lead.area || "").trim()) return "missing area";
  }
  return "";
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

// Run once from the editor: creates the Leads tab and asks for permissions.
function setup() {
  getSheet_();
  Logger.log("Ready. Hot-lead emails go to " + NOTIFY_EMAIL + " (quota left: " + MailApp.getRemainingDailyQuota() + ")");
}

function getSheet_() {
  const ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName("Leads");
  if (!sh) {
    sh = ss.insertSheet("Leads");
    sh.appendRow(COLUMNS);
    sh.setFrozenRows(1);
  }
  // Add headers for columns added after the Sheet was first made.
  if (sh.getLastColumn() < COLUMNS.length) sh.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]);
  return sh;
}

# NeighbourFit — operations

**Owner:** Jason Pittelli (maintenance and lead follow-up). **Live site:** https://jp-glitch-ai.github.io/neighbourfit/

## What it does
Visitor answers a 3-step quiz → sees top-3 neighbourhood matches → gives name + email + mobile number (all required, consent required) → gets a 6-digit code by text and types it in → gets a full report → can ask for a call.

**No verified phone = no lead.** Since Dec 2026 every lead form (the quiz, `offmarket.html`, `sell-as-is.html`) texts a one-time code to the number and only sends the lead once the code is right. The receiver checks this itself, so a lead without a verified number creates no Sheet row, no alert email, no report and no Google Ads conversion. Details: **Phone verification** below.

| Event | Where it goes |
|---|---|
| Report unlocked | New row in Google Sheet **NeighbourFit Leads → Leads**; tier HOT/WARM/NURTURE; Google Ads conversion (value 50/20/5) |
| HOT or WARM lead | Instant email to Jason's Gmail ("🔥 HOT lead: …") |
| Call requested | Extra HOT row (stage "CALL REQUESTED (time)") + email; Ads conversion value 100 |

**Limits:** it never emails or calls leads itself (the only message it sends a visitor is the one-time code text); follow-up is Jason's. No payment or password data is collected.

## Phone verification (Twilio Verify)
**Flow:** the page (`verify.js`) asks the receiver (`apps-script/Code.gs`) to text a code → Twilio sends it → the visitor types it → the receiver asks Twilio if it is right → the receiver gives the page a signed pass for that exact number, good for 2 hours → the lead is sent with the number and the pass → the receiver saves it only if the pass is genuine. In the Sheet the phone shows as `(647) 555-0123`; the alert email shows it followed by "(verified by text)".

**One-time setup** (the Twilio keys live only in the Apps Script, never in this repo or in `config.js`):
1. twilio.com → Console → **Verify → Services → Create new**. Name it `NeighbourhoodFit` (the name appears in the text), turn on **SMS**, code length 6. Copy the **Service SID** (starts with `VA`).
2. In Twilio's Verify/Messaging **Geo permissions**, allow only **Canada and United States**. Turn on **Fraud Guard** if offered.
3. From the Twilio Console home page copy the **Account SID** (starts with `AC`) and **Auth Token**.
4. script.google.com → the lead receiver project → **Project Settings (gear) → Script Properties** → add `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SID`.
5. Paste the new `apps-script/Code.gs` over the old code, save, run **`setup`** from the editor. Google asks for a new permission, **"connect to an external service"** (that is how it reaches Twilio): approve it. The log (View → Logs) lists each Twilio property as `set` or `MISSING` (never the value).
6. **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy.** The URL stays the same.
7. Only now publish the site changes (merge the pull request). If the site goes first, every form fails with "Something went wrong" because the old receiver cannot send codes.

A fourth property, `PHONE_TOKEN_SECRET`, is created by the script itself. Leave it alone; deleting it only makes visitors who are mid-form verify again.

**Limits built in** (to stop someone running up the text bill):
| Limit | Value |
|---|---|
| Numbers accepted | Canada/US only (10 digits, optional leading 1) |
| Codes texted to one number | 3 per 10 minutes |
| Codes texted in total | 40 per hour |
| Code guesses for one number | 8 per 10 minutes |
| A verified number stays good for | 2 hours (then the visitor verifies again) |
| Spam-trap hit | answered "ok", nothing is texted |

Change them at the top of `Code.gs` (`MAX_SENDS_PER_PHONE`, `MAX_SENDS_PER_HOUR`, `MAX_CHECKS_PER_PHONE`, `TOKEN_MINUTES`), then deploy a new version. Twilio also applies its own limits (a code lasts 10 minutes; 5 wrong guesses or 5 sends per code and the visitor must wait).

**Cost:** Twilio bills each verification (roughly US$0.05 plus the text itself; check Twilio's current Verify pricing). 40 per hour is the ceiling, so the worst case is a few dollars an hour. Set a **usage trigger / billing alert** in Twilio (Console → Billing) and keep auto-recharge modest. A trial Twilio account can only text numbers you have confirmed in Twilio; upgrade it before going live.

**Landlines and some internet (VoIP) numbers cannot receive the text**, so those visitors cannot submit a form; they see "That doesn't look like a Canadian or US mobile number we can text" and can call or email using the details on the page.

## Explore map (`explore.html`)
A second way in: all 158 neighbourhoods shaded on the map by the same scores as the quiz (`data/neighbourhoods.js`), with City boundaries, TTC station and school overlays (`data/boundaries.js`). Visitors pick up to 3 priorities, click an area for its scores and facts, then **Get my full neighbourhood report** opens the quiz with those priorities preset (`./?priorities=schools,transit,parks&hood=99`). The lead then goes through the normal email gate. It collects nothing itself.

- **In the Sheet:** leads that came from the map have `explore:<neighbourhood>` in the **campaign** column.
- **Safety layer:** police-reported rates, shown with an on-page "information only, not advice" note. Keep that note.
- **Refresh shapes/stations/schools:** `python scripts/build_boundaries.py --raw ../nf-raw-data` (same download folder as `build_data.py`), then bump `?v=` on `data/boundaries.js` in `explore.html`.
- **Pause it:** delete the "Explore all neighbourhoods on the map" link in `index.html` and push; to remove it fully, also delete `explore.html`. The quiz is unaffected either way.

## Index page and embed widget (`toronto-index.html`, `embed/toronto-top10.html`)
The NeighbourhoodFit Index page (full version since Dec 6, 2026): headline stats, five findings with charts, the category map (`index-map.js`), the top 10, best value, family favourites, top 10 by category, a sortable/searchable table of all 158 with a CSV download, embed code and citation. Overall = even average of the 8 scores in `data/neighbourhoods.js` (shared logic in `index-core.js`). Every number and finding is worked out from the data when the page loads, so it updates by itself when the data is rebuilt; re-read the five finding headlines after a rebuild.

- **Leads:** every link into the map or quiz keeps where the visitor came from. Leads that start on the Index page show `index` in the Sheet's **source** column; leads from the widget on someone else's site show `embed:<their website>` (for example `embed:blogto.com`). The **campaign** column shows `index2026`.
- **Embed code:** on the Index page ("Put the Index on your site"). It includes a credit line linking back, with your name and the brokerage. The widget needs at most 620 px of height; the code sets 660.
- **Pause:** remove the "Top 10" link from `explore.html`. To stop the widget on other sites, replace `embed/toronto-top10.html` with a short page linking to the Index (deleting it leaves a broken box on their pages).

## Homepage hero map (`embed/hero-map.html` on homeistoronto.ca)
The map at the top of homeistoronto.ca's homepage (since Dec 8, 2026: navy homeistoronto.ca branding, side panel plus map card, same map as the Index page). Tabs colour all 158 neighbourhoods by Overall or one category (Schools, Safety, Transit, Parks, Walkability, Restaurants, Quiet, Families) and list that tab's top 5; tapping an area shows all its scores. The button opens the quiz (whole page) with that category and area preset; "See all 158 ranked" opens the Index page. Shared map code: `index-map.js`.

- **Where it's placed:** wp-admin → Appearance → Theme File Editor → theme `astra-child` → `template-home.php`, the block between "NeighbourFit hero map" and "END NeighbourFit hero map" right after `get_header();`. It is an iframe 620 px tall (78% of the screen on short screens, never under 520 px).
- **Leads:** source `homeistoronto`, medium `hero-map`, campaign `homepage` in the Leads Sheet.
- **Pause / remove:** delete that block in `template-home.php` and click Update File (the rest of the homepage is unchanged). Restart: paste it back (copy kept in the 7-point scorecard `Documents\Agent Scorecards\homepage-hero-map.md`).
- **Change it:** edit `embed/hero-map.html` here and push; the homepage picks it up in about a minute (no WordPress change needed).
- **If it shows "The map could not load":** same checks as the Explore map row in Troubleshooting; the box still links to the quiz.

## TRREB districts layer (both maps, since Dec 8, 2026)
A "TRREB districts" button on both maps draws the 35 TRREB districts (C01–C15, E01–E11, W01–W10) as white outlines with their codes. Each area's tooltip and detail box show its district and TRREB community; the Index table has a District column (type "E01" in the search box) and the CSV has `trreb_district` and `trreb_community`.

- **Approximate:** TRREB publishes no boundary file, so each City neighbourhood is assigned to the district its TRREB community falls in, and outlines are drawn from those shapes. The pages say so; check exact lines in REALM.
- **Fix an area:** edit its line in `DISTRICT` in `scripts/build_districts.py`, run `python scripts/build_districts.py --raw "C:/Users/jason/Documents/nf-raw-data"`, bump `data/districts.js?v=` in `toronto-index.html` and `embed/hero-map.html`, push.
- **Turn off:** remove the `data/districts.js` script line from a page; its button hides itself.

## Daily use
1. Watch Gmail for 🔥 emails — call HOT leads within 5 minutes.
2. In the Sheet, update the **status** column (New → Contacted → Appointment → Client / Not a fit).

## Pause / restart / override
| To… | Do this |
|---|---|
| Pause lead capture (site stays up) | In `config.js` set `leadEndpoint: ""` and push. **This now also stops reports and thank-you pages**: verification cannot run without the receiver, so the forms show "This form is paused right now". Nothing is saved anywhere. |
| Pause the receiver instantly | script.google.com → project → Deploy → Manage deployments → Archive. (Forms then show "We couldn't reach the server"; no reports, no leads.) |
| Pause text messages only | Twilio Console → Verify → Services → the service → delete or disable it, or remove `TWILIO_VERIFY_SID` from Script Properties. No codes go out, so no leads come in. There is no "skip verification" switch, on purpose. |
| Go back to the old no-verification forms | Roll back the site (`git revert` the phone-verification merge, push) **and** roll back the receiver to the previous version (below). Do both, or the forms fail. |
| Take the site offline | GitHub repo → Settings → Pages → Unpublish. |
| Stop Ads tracking | In `config.js` set `googleAdsId: ""` and push. |
| Stop hot-lead emails | In the Apps Script, set `NOTIFY_TIERS = []`, then Deploy → Manage deployments → Edit → New version. |
| Restart | Undo the change above (push / redeploy). |
| Roll back the site | `git revert <commit>` and push; Pages rebuilds in ~1 min. |
| Roll back the receiver | Manage deployments → Edit → Version → pick the previous version → Deploy (same URL). |

## Troubleshooting
| Symptom | Check |
|---|---|
| No new rows | Apps Script → Executions: errors are logged there ("doPost failed" / "Rejected lead"). Confirm `leadEndpoint` in config.js matches the deployment URL. |
| Visitor says no code arrives | Apps Script → Executions: look for "Twilio send failed" (the line shows Twilio's reason) or "Code send throttled". Then Twilio Console → Monitor → Logs → Verify. Usual causes: landline/VoIP number, trial Twilio account (can only text confirmed numbers), Twilio balance at zero, country not allowed in Geo permissions, or the limits above were hit (wait 10 minutes). |
| Every form says "Something went wrong on our side" | Executions shows "Twilio script properties missing": add the three `TWILIO_…` Script Properties, run `setup()`, deploy a new version. Also happens if `setup()` was never re-run to approve the "connect to an external service" permission, or the new site was published before the new receiver. |
| Form says "We couldn't reach the server" | The deployment is archived, or its access is not "Anyone", or the `leadEndpoint` URL is wrong. |
| "Rejected lead: phone not verified" in Executions | Someone posted a lead without a valid pass (a bot, or a visitor whose 2 hours ran out; the page then asks them to verify again). Working as intended. |
| Rows but no email | Apps Script → Executions for MailApp errors; daily mail quota (run `setup()` to see it). Only HOT/WARM email. |
| Duplicate rows | Same email + same timestamp is blocked server-side; different timestamps are separate leads (e.g. a call request). |
| Odd text in a cell starting with ' | Intentional: values starting with = + - @ are stored as text so they can't run as formulas. |
| Site shows old version | Hard refresh; asset links are versioned (`?v=N` in index.html) — bump N when changing JS/CSS. |
| Explore map says "could not load" | `data/boundaries.js` or `data/neighbourhoods.js` missing, or unpkg.com (Leaflet) blocked. Check DevTools → Network. |
| Explore map shapes look wrong / ids missing | Re-run `build_boundaries.py`; it stops if the City file doesn't have exactly 158 neighbourhoods. |
| Quiz doesn't open preset from the map | Check the link has `?priorities=` with valid factor keys (schools, safety, transit, parks, walk, nightlife, quiet, family). Unknown keys are ignored. |
| Homepage map missing on homeistoronto.ca | A theme update replaced `astra-child/template-home.php`, or the block was removed. Paste the block back (see Homepage hero map). Clear the site cache if it still doesn't show. |
| Widget is cut off on another site | Their iframe height is smaller than the code's 660 px; ask them to paste the code unchanged. |
| A lead's source says `embed` with no site name | The other site hides where its visitors come from (referrer policy); the lead still came from the widget. |
| Ads shows no conversions | Conversions take up to 24 h to appear. Check the tag loads: open the site, DevTools → Network → `gtag/js?id=AW-18288361761`. |

## Safeguards
Server (tested 2026-11-26): rejects malformed/empty/bad-email/bad-tier posts and spam-trap hits; neutralises formula injection; caps fields at 300 chars; blocks exact resends; logs errors.

Phone verification (added 2026-12-07): server rejects every lead whose phone is missing, not a Canada/US number, or not verified by text for that exact number (the pass is signed with a secret only the script holds, and expires after 2 hours); limits code sends and guesses (table above); Twilio keys are kept in Script Properties, not in code. Page blocks empty name, bad email, bad phone, missing consent and double submits; renders names as text (no HTML injection); shows the report or thank-you, and fires the Ads conversion, **only after the receiver confirms the lead was saved**. If the receiver is down the visitor sees a message and can retry; nothing is kept in the browser.

How it was tested on 2026-12-07: the page flow in a real browser against a stand-in receiver, and the receiver's logic with stand-ins for Google's and Twilio's services. **The real Twilio + Apps Script path can only be tested after deployment**; do these once, then note the date here: a real mobile gets the code and the lead arrives with "(verified by text)"; a wrong code is refused; a landline is refused; a 4th code request within 10 minutes is refused; a lead posted without a pass (`curl -L -H "Content-Type: text/plain" -d '{"name":"x","email":"x@example.com","tier":"HOT","phone":"6475550123"}' <leadEndpoint>`) answers `phone not verified` and creates no row.

## Compliance notes
- **Verification text:** a one-time code the visitor asked for is a transactional message, not marketing; the forms and privacy policy say it will be sent and that message and data rates may apply. Do not use Twilio to send anything else without separate consent.
- **CASL:** consent checkbox is required; any marketing email to leads must include unsubscribe + business address.
- **PIPEDA:** privacy notice on the form (names Twilio as a service provider); delete a lead's row on request.
- **RECO/TRESA:** name + "Bosley Real Estate Ltd., Brokerage" shown on the site; keep the brokerage in every ad.
- **Do Not Call:** a lead who asked for a call has given express consent for that call; check the National DNCL before other cold calls.

## Monitoring (first 2 weeks after go-live)
Daily: Gmail alerts, Sheet rows vs Ads conversions (should roughly match), Apps Script Executions for errors, and Twilio usage (Console → Monitor → Insights → Verify: codes sent vs codes approved; a low approval rate means abuse or delivery trouble).

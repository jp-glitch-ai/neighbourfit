# NeighbourFit — operations

**Owner:** Jason Pittelli (maintenance and lead follow-up). **Live site:** https://jp-glitch-ai.github.io/neighbourfit/

## What it does
Visitor answers a 3-step quiz → sees 3 closest neighbourhood matches → gives name + email (+ optional phone, consent required) → gets a full report → can ask for a call.

| Event | Where it goes |
|---|---|
| Report unlocked | New row in Google Sheet **NeighbourFit Leads → Leads**; tier HOT/WARM/NURTURE; Google Ads conversion (value 50/20/5) |
| HOT or WARM lead | Instant email to Jason's Gmail ("🔥 HOT lead: …") |
| Call requested | Extra HOT row (stage "CALL REQUESTED (time)") + email; Ads conversion value 100 |

**Limits:** it never emails or calls leads itself; follow-up is Jason's. No payment or password data is collected.

## Explore map (`explore.html`)
A second way in: all 158 neighbourhoods on the map (`data/neighbourhoods.js`), with City boundaries, TTC station and school overlays (`data/boundaries.js`). Visitors pick up to 3 priorities and the map lights up the areas that fit (about a third, no numbers). They click an area for what it stands out for and its plain facts, then **Get my full neighbourhood report** opens the quiz with those priorities preset (`./?priorities=schools,transit,parks&hood=99`). The lead then goes through the normal email gate. It collects nothing itself.

- **In the Sheet:** leads that came from the map have `explore:<neighbourhood>` in the **campaign** column.
- **Safety layer:** police-reported rates, shown with an on-page "information only, not advice" note. Keep that note.
- **Refresh shapes/stations/schools:** `python scripts/build_boundaries.py --raw ../nf-raw-data` (same download folder as `build_data.py`), then bump `?v=` on `data/boundaries.js` in `explore.html`.
- **Pause it:** delete the "Explore all neighbourhoods on the map" link in `index.html` and push; to remove it fully, also delete `explore.html`. The quiz is unaffected either way.

## Index page and embed widget (`toronto-index.html`, `embed/toronto-top10.html`)
The NeighbourhoodFit Index page. Since Dec 10, 2026 it is a neutral A to Z guide (Jason: no area is put above or below another): headline stats, a light-up map (`index-map.js`), findings with count charts, an A to Z table of all 158 with factor filters, search and a CSV download, embed code and citation. "Stands out for" = an area's own three strongest factors of the 8 in `data/neighbourhoods.js` (shared logic, findings and CSV in `index-core.js`). There is no overall score and no order number anywhere. Median home value and the crime rate show only in the panel for one tapped area, never in the table or CSV. Every number and finding is worked out from the data when the page loads; re-read the finding headlines after a rebuild. Never add wording that puts areas in order.

- **Leads:** every link into the map or quiz keeps where the visitor came from. Leads that start on the Index page show `index` in the Sheet's **source** column; leads from the widget on someone else's site show `embed:<their website>` (for example `embed:blogto.com`). The **campaign** column shows `index2026`.
- **Embed code:** on the Index page ("Put the Index on your site"). It includes a credit line linking back, with your name and the brokerage. The widget needs at most 620 px of height; the code sets 660.
- **Widget:** same address as before, so boxes already on other sites keep working. It now shows a "Find your fit" panel (pick up to 3 factors, one button into the quiz), not a list of areas. Old links such as `toronto-index.html#hood-99` open that area on the map. `toronto-index.html?stands=parks#all` opens the table filtered to one factor.
- **Pause:** remove the "All 158 areas" link from `explore.html`. To stop the widget on other sites, replace `embed/toronto-top10.html` with a short page linking to the Index (deleting it leaves a broken box on their pages).

## Homepage hero map (`embed/hero-map.html` on homeistoronto.ca)
The map at the top of homeistoronto.ca's homepage. Version 4 (built Dec 10, 2026, NOT pushed yet): the map fills the whole box on a real street map. No side panel, no top-5 list, no rank numbers, no "Lower / Higher" legend (Jason, Dec 10: ranking areas insults the people who live there). Eight push buttons (Parks, Safety, Schools, Transit, Walkable, Food and nightlife, Quiet, Families) light up the areas that stand out for up to 3 picks. Smaller keys add subway stations, school dots and TRREB districts. Tapping an area shows its district, what it stands out for and plain facts for the pressed keys. One button, "Build my plan", opens `plan.html` with the picks and the area. Code: `hero-map.js` + `hero-map.css` (its own engine; `index-map.js` still drives the Index page). Test from the console with `NFHero.press("parks")`, `NFHero.select(id)`, `NFHero.ctaHref()`.

The live site still shows version 3 (navy side panel) until this is pushed.

- **Where it's placed:** wp-admin → Appearance → Theme File Editor → theme `astra-child` → `template-home.php`, the block between "NeighbourFit hero map" and "END NeighbourFit hero map" right after `get_header();`. It is an iframe 620 px tall (78% of the screen on short screens, never under 520 px).
- **Leads:** source `homeistoronto`, medium `hero-map`, campaign `homepage` in the Leads Sheet.
- **Pause / remove:** delete that block in `template-home.php` and click Update File (the rest of the homepage is unchanged). Restart: paste it back (copy kept in the 7-point scorecard `Documents\Agent Scorecards\homepage-hero-map.md`).
- **Change it:** edit `embed/hero-map.html` here and push; the homepage picks it up in about a minute (no WordPress change needed).
- **If it shows "The map could not load":** same checks as the Explore map row in Troubleshooting; the "Build my plan" button still works.
- **Where the button goes:** `planUrl` in `config.js`. Empty = `plan.html` on this site. Set it to `https://homeistoronto.ca/my-plan/` once that WordPress page exists, so visitors stay on homeistoronto.ca.

## Build my plan (`plan.html`)
Built Dec 10, 2026, NOT pushed yet. A visitor picks where they are now (8 starting points, from "I rent" to "I want to invest"), moves a few sliders and gets key numbers plus a step-by-step path with one useful link per step. No contact details are needed to see the plan. Money math comes only from `calculators.js` (`window.NFCalc`). The plan is saved on the visitor's device (`localStorage` key `nf_plan_v1`).

- **Leads:** "Ask Jason to email my plan" posts to the same `leadEndpoint` as Listings by email, type `plan`. Consent box is never pre-ticked. It does not send an automatic email: Jason replies himself.
- **Embed on homeistoronto.ca:** paste `drafts/wp-kit/my-plan-page.html` into a Custom HTML block on a new page `/my-plan/`. The page sizes itself (it posts `nf-height` to the parent).
- **Test:** open `plan.html`, run `window.NF_TEST = true` in the console (no network), then use the form. `NFPlan.build("firstbuyer", NFPlan.state.inputs)` returns the numbers.
- **Pause:** set `planUrl` to the quiz URL, or remove the block from the WordPress page.

## Market Watch archive (`embed/market-watch.html`)
Built Dec 10, 2026, NOT pushed yet. Year tabs with links to the last 60 TRREB Market Watch reports. Every link opens TRREB's own PDF (`https://trreb.ca/wp-content/files/market-stats/market-watch/mwYYMM.pdf`); nothing is copied or re-hosted. A new month appears by itself after the 8th of the next month.

- **Embed on homeistoronto.ca:** paste `drafts/wp-kit/market-archive-block.html` into a Custom HTML block on `/market/`.
- **If a link is dead:** TRREB changed its file path. Check https://trreb.ca/market-watch-archive/ and update the pattern in the page.

## WordPress change kit (`drafts/wp-kit/`, never published)
Click card (`README.md`) and paste-ready blocks for the homeistoronto.ca side: menu order with icons (Buy, Sell, Renovate, Rent > Tenants / Landlords, Invest), the tagline line, the search box text, the `/my-plan/` and `/market/` blocks, the above-the-fold order for `template-home.php`, and page copy for Renovate, Tenants and Landlords. `drafts/` is in `.gitignore`. Blog drafts are in `drafts/blog/`.

## TRREB districts layer (both maps, since Dec 8, 2026)
A "TRREB districts" button on both maps draws the 35 TRREB districts (C01–C15, E01–E11, W01–W10) as white outlines with their codes. Each area's tooltip and detail box show its district and TRREB community; the Index table has a District column (type "E01" in the search box) and the CSV has `trreb_district` and `trreb_community`.

- **Approximate:** TRREB publishes no boundary file, so each City neighbourhood is assigned to the district its TRREB community falls in, and outlines are drawn from those shapes. The pages say so; check exact lines in REALM.
- **Fix an area:** edit its line in `DISTRICT` in `scripts/build_districts.py`, run `python scripts/build_districts.py --raw "C:/Users/jason/Documents/nf-raw-data"`, bump `data/districts.js?v=` in `toronto-index.html` and `embed/hero-map.html`, push.
- **Turn off:** remove the `data/districts.js` script line from a page; its button hides itself.

## Buyer tools: listings by email, calculators, press kit (since Dec 9, 2026) — "Nora in Listings" 🏡
**Purpose:** give a buyer three reasons to stay and one reason to raise a hand. **Success:** a listing request reaches Jason's Gmail within a minute, with the search ready to copy into REALM.

| Page | Input | Output | Limits |
|---|---|---|---|
| `listings.html` | Area, home type, budget, bedrooms, how often; name, email, consent box (unticked) | Row in **NeighbourFit Leads** (`type` = `listing-request`, stage `LISTING ALERTS`, tier HOT) and one email to Jason: "New listing request: a buyer in <area>" | Never emails the buyer. Never touches REALM. Jason saves the search himself (skill `listing-alert-setup` writes the click card). |
| `calculators.html` | Numbers typed by the visitor | Land transfer tax, mortgage, affordability, closing costs, property tax, rent vs buy | Collects nothing. Estimates only; the page says so. |
| `press.html` | None | Findings, charts, CSV, citation, contact | Collects nothing. All numbers come from `data/neighbourhoods.js`. |

- **Prefill the form:** `listings.html?area=Lawrence%20Park%20North`. The quiz report and the Index page link to it.
- **Reply:** hit Reply on the email. It goes to the buyer (Reply-To).
- **Change a tax rate:** edit `RATES` at the top of `calculators.js`, bump `calculators.js?v=` in `calculators.html`, push. Check each January (CMHC, property tax) and when Toronto or Ontario change land transfer tax. Sources: toronto.ca MLTT rates page and property tax rates page.
- **Pause the form:** remove the `listings.html` links from `toronto-index.html` and `app.js`, or replace the form with a "call Jason" line, and push. **Pause all three:** `git revert 07347ee` and push.
- **Email looks like the old "HOT lead" format, or the new Sheet columns are empty:** the web app is still on an old version. Apps Script → Deploy → Manage deployments → pencil → Version: New version → Deploy. Do not use "New deployment": that makes a new URL the site does not call.
- **Safeguards (tested Dec 9, 28 simulator scenarios + 10 live):** a listing request needs a ticked consent box (wording, time and page are stored in the Sheet: columns `consent`, `consentText`, `consentAt`, `consentPage`, `receivedAt`). Same email + same area inside 6 hours counts once. At most 30 alert emails an hour; extra rows are saved with status `New - EMAIL HELD`. If the email fails, the row says `New - EMAIL FAILED`: check the Sheet for those. The page tells the visitor to call if the send fails.
- **After any change to `apps-script/Code.gs`:** paste it into Apps Script and deploy a new version of the SAME deployment. Then send one test request and check the email subject starts "New listing request".
- **Monitoring (to Dec 23):** daily, Gmail for "New listing request"; weekly, filter the Sheet's `type` column for `listing-request`.

## Client link, Introductions tab, "Find my fit" section (built Dec 11, 2026)
Three small tools. All use the same lead receiver (`apps-script/Code.gs`) and the same NeighbourFit Leads Sheet. No second database, no paid service.

**Remy Referral 🔗: client link** (`with/jason-pittelli/`, `share.html`, `client-link.js`, `share.js`)
- Jason opens `share.html`, types the client's first name (message only) and an optional link tag (a short code, never a name), then clicks Copy link or Copy message and sends it himself. Nothing is sent from the page.
- The link page shows Jason's photo and name. "Find my neighbourhood" opens the quiz; "Get new listings by email" opens the listing request. Both carry `utm_source=client-link`, `utm_campaign=with-jason-pittelli` and the tag, so leads show where they came from.
- Opens: one per browser per day, sent as type `link-open` to the receiver, saved in the **Opens** tab (date, link, tag, referring site). No name, email or IP. Not counted: `?preview=1`, or a browser marked "This is my browser" on `share.html`. Capped at 200 an hour. Opens never send email and never make a lead row.
- Opens count only after the receiver runs the Dec 11 `Code.gs` (Version 4). Until then the page works and simply counts nothing.

**Ivy Introductions 📋: Introductions tab** (first tab of NeighbourFit Leads)
- Formulas only; updates by itself. Totals: listing requests delivered, quiz leads, client link opens (all time, last 7 days), leads from the client link. Table: every listing request, newest first (date, name, email, phone, area, home type, budget, bedrooms, how often, must-haves, status, source). Right side: opens per link tag.
- Do not type in this tab. If it breaks: re-paste the formulas from the 7-Point scorecard `introductions-dashboard.md`.

**Finn Fitfinder 🧭: "Find the one that fits you" section** (`fit-cta.js`)
- One line in an Index page (`<script src="fit-cta.js?v=1" defer></script>`) adds the section above Jason's signature. The button opens the quiz and keeps the visit's ad tags; with no tags it uses `utm_source=index`, `utm_campaign=find-your-fit`.
- Pause: remove that one line.

## Daily use
1. Watch Gmail for 🔥 emails — call HOT leads within 5 minutes.
2. In the Sheet, update the **status** column (New → Contacted → Appointment → Client / Not a fit).

## Pause / restart / override
| To… | Do this |
|---|---|
| Pause lead capture (site stays up) | In `config.js` set `leadEndpoint: ""` and push. Leads then stay only in the visitor's browser. |
| Pause the receiver instantly | script.google.com → project → Deploy → Manage deployments → Archive. (Site still shows reports; leads are not saved.) |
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

## Safeguards (tested 2026-11-26)
Server rejects malformed/empty/bad-email/bad-tier posts and spam-trap hits; neutralises formula injection; caps fields at 300 chars; blocks exact resends; logs errors. Page blocks empty name, bad email, missing consent and double submits; renders names as text (no HTML injection); still shows the report if the receiver is down (lead kept in the browser).

## Compliance notes
- **CASL:** consent checkbox is required; any marketing email to leads must include unsubscribe + business address.
- **PIPEDA:** privacy notice on the form; delete a lead's row on request.
- **RECO/TRESA:** name + "Bosley Real Estate Ltd., Brokerage" shown on the site; keep the brokerage in every ad.
- **Do Not Call:** a lead who asked for a call has given express consent for that call; check the National DNCL before other cold calls.

## Monitoring (first 2 weeks after go-live)
Daily: Gmail alerts, Sheet rows vs Ads conversions (should roughly match), Apps Script Executions for errors.

# NeighbourFit — Toronto neighbourhood-matcher lead engine

A free "find your neighbourhood" tool for Toronto home buyers that turns visitors into scored real-estate leads.

**Funnel:** ad / social / SEO → 3-step quiz (priorities, budget, timeline) → top-3 matches on a live map (2 blurred) → email + mobile number gate, with the number confirmed by a one-time text code (Twilio Verify) → full report + "book a call" CTA → lead lands in Google Sheets, scored HOT / WARM / NURTURE, and hot leads email you instantly.

**Explore map** (`explore.html`): all 158 neighbourhoods shaded on one map by the same scores; pick up to 3 priorities, click an area, then "Get my full neighbourhood report" opens the quiz with those priorities preset. See OPERATIONS.md.

**Homepage hero map** (`embed/hero-map.html`): the category-tab map shown at the top of homeistoronto.ca's homepage (iframe); its report button opens the quiz tagged `homeistoronto`.

**Index** (`toronto-index.html`): all 158 neighbourhoods ranked (every factor weighted the same) with findings, a category map, top 10s, the full table and CSV, and an embed widget (`embed/toronto-top10.html`) other sites can paste in; widget clicks are tagged `embed:<site>` so leads show which site sent them.

## Run locally
```bash
npx serve .        # or any static server, then open http://localhost:3000
```

## Go live (GitHub Pages)
Settings → Pages → Deploy from branch → `main` / root. Your site is at `https://<user>.github.io/<repo>/`.

## Connect leads to Google Sheets (5 min)
1. New Google Sheet → Extensions → Apps Script → paste `apps-script/Code.gs`.
2. Deploy → New deployment → Web app → Execute as **Me**, access **Anyone** → copy the `/exec` URL.
3. Put it in `config.js` → `leadEndpoint`. Also set `agentName`, `bookingUrl` (e.g. Calendly).
4. Phone verification: create a Twilio Verify service and add `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SID` under Apps Script → Project Settings → Script Properties (never in this repo), then run `setup()`. Steps in OPERATIONS.md.

Every lead form (`index.html`, `offmarket.html`, `sell-as-is.html`) requires a Canadian/US mobile number and verifies it by text (`verify.js`) before the lead is sent; the receiver rejects any lead without a verified number. Without an endpoint, or without the Twilio keys, no code can be sent, so the forms show a message and no report is shown.

## Lead scoring
| Signal | Points |
|---|---|
| Moving in 0–3 / 3–6 / 6–12 months | 40 / 25 / 10 |
| Pre-approved | +25 |
| Phone number (now always present, verified) | +15 |
| Selling & buying (listing opportunity) | +20 |
| Relocating | +10 |

≥60 = HOT, ≥30 = WARM, else NURTURE. Tweak in `app.js → leadScore()`.

## Data
`data/neighbourhoods.js` covers all **158 official City of Toronto neighbourhoods**, scored 1–10 from open data: Toronto Open Data (boundaries, 2021 Census profiles, green space, TTC schedules), Toronto Police crime rates, Ontario EQAO school results and OpenStreetMap. Sources, licences and how each score is worked out: [data/SOURCES.md](data/SOURCES.md).

To refresh it (e.g. when Toronto Police publish a new year):
```bash
pip install -r scripts/requirements.txt
python scripts/build_data.py --raw ../nf-raw-data
python scripts/build_boundaries.py --raw ../nf-raw-data   # Explore map shapes, stations, schools
```

## Next steps
- Add GA4 / Meta Pixel snippet to `index.html` (the `track()` hook already fires `step_view` and `lead`).
- Auto-send the report to the lead from Apps Script and add a drip sequence (or push into HubSpot).
- Build one SEO landing page per neighbourhood that links into the quiz.
- Ensure CASL compliance: keep the consent checkbox, add your business address + unsubscribe in emails.

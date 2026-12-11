# NeighbourFit — Toronto neighbourhood-matcher lead engine

A free "find your neighbourhood" tool for Toronto home buyers that turns visitors into scored real-estate leads.

**Funnel:** ad / social / SEO → 3-step quiz (priorities, budget, timeline) → 3 closest matches on a live map (2 blurred) → email gate → full report + "book a call" CTA → lead lands in Google Sheets, scored HOT / WARM / NURTURE, and hot leads email you instantly.

**Explore map** (`explore.html`): pick up to 3 priorities and the map lights up the areas that fit (no numbers, no order); click an area for what it stands out for and its plain facts, then "Get my full neighbourhood report" opens the quiz with those priorities preset. See OPERATIONS.md.

**Homepage hero map** (`embed/hero-map.html`, `hero-map.js`, `hero-map.css`): the full-width push-button map shown at the top of homeistoronto.ca's homepage (iframe). Buttons light up areas that stand out for what the visitor picks; no rankings. Its one button opens **Build my plan** tagged `homeistoronto`.

**Build my plan** (`plan.html`): the visitor picks where they are now and gets their numbers and a step-by-step path, from renting to owning. **Market Watch archive** (`embed/market-watch.html`): links to 5 years of TRREB monthly reports.

**Index** (`toronto-index.html`): a neutral A to Z guide (since Dec 10, 2026): what each of the 158 neighbourhoods stands out for (its own three strongest factors), a light-up map, findings that are facts about measures, the A to Z table with factor filters and a CSV of plain facts. No overall score and no order numbers. Its embed widget (`embed/toronto-top10.html`, same address as before) is a "Find your fit" box other sites can paste in; widget clicks are tagged `embed:<site>` so leads show which site sent them.

**Listings by email** (`listings.html`): a buyer gives area, home type, budget, bedrooms and how often. The lead lands in the Sheet (type `listing-request`) and Jason gets a "New listing request" email with the search laid out for a REALM saved search. Open with `?area=<name>` to prefill. Needs the current `apps-script/Code.gs` deployed (new version) for the new email and columns.

**Press kit** (`press.html`): data-driven findings with sources, a downloadable chart per finding (PNG, wide and square; no area is named), CSV, logos, citation and contact. All worked out from the data.

**Calculators** (`calculators.html`): land transfer tax (Ontario + Toronto, April 1, 2026 rates), mortgage, affordability, closing costs, property tax (Toronto 2026) and rent vs buy. Rates live in `RATES` at the top of `calculators.js`.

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

Without an endpoint, leads are kept in the browser's localStorage (`nf_leads`) for testing.

## Lead scoring
| Signal | Points |
|---|---|
| Moving in 0–3 / 3–6 / 6–12 months | 40 / 25 / 10 |
| Pre-approved | +25 |
| Left phone number | +15 |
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

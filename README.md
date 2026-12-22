# Georgia Chemical Trade Monitor

A web app that tracks what is moving Georgia's chemical imports and exports, who the main companies and regulators are, and where exports could go. It starts from your strategic analysis file and replaces those figures with live government data as each source connects. There are no packages to install.

## Run it

Needs Node.js 22.21 or newer.

```bash
cp .env.example .env
```

```bash
npm start
```

Open http://127.0.0.1:4173. `npm test` runs the checks. A `Dockerfile` is included for hosting.

## Data sources

| Source | Provides | Setup |
|---|---|---|
| Census international trade | Georgia trade by chemical chapter, 6-digit product, country and Savannah port | Free key: `CENSUS_API_KEY` |
| FRED | State trade totals, Henry Hub gas, chemical GDP | None |
| Bureau of Labor Statistics | Chemical import, export and producer prices | None. A key raises limits. Falls back to FRED |
| Energy Information Administration | Gas prices and forward outlook | Free key: `EIA_API_KEY` |
| Federal Register | Rules and notices from EPA, OSHA, CSB, USTR and CBP | None |
| EPA ECHO | Compliance at Georgia chemical plants | None. EPA limits requests per IP address |
| SEC EDGAR | Revenue and margins for listed US peers | Contact line: `SEC_USER_AGENT` |

Each source refreshes on its own schedule while the app runs. If a pull fails, the last good data stays and the app says so.

## Where things are

- `lib/baseline.js`: your file as structured data, plus what was damaged and how it was repaired
- `lib/sources.js`: the API connectors
- `lib/scoring.js`: how factor ratings are calculated. Change your risk view here
- `lib/analysis.js`: trend, live signals and the combined model
- `public/scenario.js`: scenario presets and maths
- `public/report.js`: report types and sections

## Limits to know about

- Company profiles, regulator summaries, and impact and likelihood scores come from the file and do not update themselves. Review them each quarter.
- The app has no login. Keep `HOST=127.0.0.1`, or put it behind your own sign-in before exposing it.
- The trend uses five annual points. Treat scenarios as planning cases.

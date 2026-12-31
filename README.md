# SuperTaxi

Premium chauffeur booking: a marketing website, a booking engine and the dashboards behind it.

**Status: visual website, preview.** The public pages and the five-step booking screens are built in [`web/`](web). Nothing can be booked, vehicles are examples, and company details are placeholders.

To run it (Node 20.9 or later):

```bash
cd web && npm install
npm run dev          # http://localhost:3000
npm run lint && npm run types && npm test
npm run build && npm run e2e
npm run preview:page # one private file for the owner to open
npm run preview:public # the same pages, written to docs/ for GitHub Pages
```

Company name, contact details and licence text: `web/src/config/site.ts`. Vehicles and experiences: `web/src/content/`.

| Read this | For |
| --- | --- |
| [docs/MASTER_PLAN.md](docs/MASTER_PLAN.md) | What we are building, the decisions needed, the risks |
| [docs/REFERENCE_ANALYSIS.md](docs/REFERENCE_ANALYSIS.md) | What each reference website and image taught us |
| [docs/BRAND_IDENTITY.md](docs/BRAND_IDENTITY.md) | Personality, voice, logo |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Colour, type, spacing, components, motion |
| [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) | Technology and structure |
| [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Tables, access rules |
| [docs/BOOKING_SYSTEM.md](docs/BOOKING_SYSTEM.md) | Booking, pricing and payment rules |
| [docs/SECURITY.md](docs/SECURITY.md) | Security, privacy, UK licensing checks |
| [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Phases and what finishes each one |
| [AGENTS.md](AGENTS.md) | Shared rules for Claude and Codex |

This repository is public. Never commit keys, customer data or commercial terms.

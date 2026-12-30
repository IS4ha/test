# Technical architecture

Status: proposed. Versions were read from npm on 30 December 2026.

## Choices

| Part | Choice | Notes |
| --- | --- | --- |
| Web app | Next.js 16.5, React 19.3 | App Router, Server Components by default |
| Language | TypeScript 6.0.3 | Version 7.1 is newest, but `typescript-eslint` 8.79 supports only versions below 6.1 |
| Styling | Tailwind CSS 4.3 | Design tokens as CSS variables |
| Motion | Framer Motion 15 | Loaded only where used |
| Data, sign-in, files | Supabase (Postgres) | London region, Row Level Security everywhere |
| Validation | Zod 4 | One schema shared by form and server |
| Payments | Stripe Checkout | Card details never touch our servers |
| Maps | Google Maps Platform | Address search and route distance, behind our own interface |
| Email | Resend | Sent from a queue table, so failures are retried |
| Hosting | Vercel | Preview for each pull request |
| Tests | Playwright, Vitest | pgTAP for database rules |

## Structure

```text
web/                Next.js app
  src/app/(site)    public pages
  src/app/(booking) booking flow
  src/app/account   customer area
  src/app/admin     administration; later /driver and /partner
  src/components    design system
  src/features      booking, fleet, pricing, payments
  src/server        server-only data access and permission checks
supabase/           migrations, policies, database tests
docs/               this plan
```

One application, not several services. A mobile app can later use the same database rules and a versioned API built over `src/server`.

## Rules that shape the code

- Pages read data on the server. All writes go through a server-only data layer that checks identity **and** permission each time. Next.js documents that a check on the page does not protect the action inside it.
- `proxy.ts` (the Next.js 16 name for middleware) refreshes sessions and redirects. It is not the security boundary.
- Fleet and content pages are cached by tag and refreshed when an administrator saves. Availability and prices are never cached.
- Stripe, maps and email each sit behind a small interface, so tests use fakes and a provider can be replaced.
- Company name, contact details and licence text come from one configuration file.
- Locations, licensing areas and partners exist in the data model from the start, even with one of each.

## Environments

Local, preview (test payments, demonstration data) and production (separate Supabase project and Stripe keys). Keys live in Vercel and Supabase settings only.

## Performance targets

On a mid-range phone over 4G: largest content within 2.5 s, layout shift under 0.1, interaction under 200 ms. Under 170 KB of compressed JavaScript on the homepage. Checked in each pull request.

## Costs to expect

Vercel, Supabase, Google Maps, Resend and Stripe all charge at commercial scale. Prices were not researched; they will be put to the owner before anything is signed up for.

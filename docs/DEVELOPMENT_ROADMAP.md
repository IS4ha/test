# Development roadmap

Progress on 30 December 2026: the visual website (phase 3) and the booking screens (phase 4) are built in `web/` as a preview. Still needed for phase 3: real company details, licensed photographs, confirmed service wording and speed checks on a hosted site. Still needed for phase 4: address suggestions, which need a Google Maps account.

Phases 5 to 7 are built and tested on a development computer, but not connected to any account: request, staff offer, test payment, refunds, emails, chauffeurs, time off, cancelling, partners, staff invitations, and the customer, chauffeur and partner areas. Still needed: price rules, reports, uploaded licence documents, corporate accounts, a refund rule once the owner sets the cancellation terms, and phase 8 testing. To switch it on for testing, see [SETUP.md](SETUP.md).

Each phase ends with a working project, passing tests, a pull request and a plain-language summary. The next begins after the owner approves.

| Phase | Delivers | Finished when | Needs from the owner |
| --- | --- | --- | --- |
| 1. Discovery | This plan, reference study, design direction | Direction and architecture approved | Approval |
| 2. Design system | App skeleton, tokens, components, automated checks, approved screens in Figma, logo files | Components pass keyboard, contrast and 375 to 1440 px checks | Name decision, logo feedback |
| 3. Visual website | Home, fleet, vehicle, experiences, airport, corporate, weddings, about, contact, legal placeholders | All pages work on phone and desktop; speed targets met | Company details, photographs, service wording |
| 4. Booking screens | All five steps with test data, marked as a preview | Every form error and unhappy path is designed and tested | Google Maps account |
| 5. Backend | Database, sign-in, vehicle and booking management, availability, first admin screens | Role tests and the double-booking test pass | Supabase account, first real vehicles and prices |
| 6. Payments | Stripe test mode, deposits, webhooks, refunds, emails | Every payment test in the booking document passes | Stripe and Resend accounts, cancellation terms |
| 7. Dashboards | Customer, full admin and reports, then driver and partner | Each role sees only its own records | Partner terms |
| 8. Testing | Full test run, real iPhone Safari, security review, speed work | No serious issues open | An iPhone and an hour |
| 9. Launch | Production settings, domain, monitoring, backups | Launch checklist in SECURITY.md complete | Licences, insurance, legal texts, domain |

Moved from the brief: basic admin screens for vehicles and bookings arrive in phase 5, not 7, because request-first booking needs staff to accept requests.

The visual website could be shown publicly after phase 3 with an enquiry form. Choose the council and check the name with it first.

## Repository setup

- Rename the default branch to `main` (owner, in GitHub settings), then require a pull request and passing checks.
- Feature branches go directly into `main`. A separate development branch is not needed while previews exist for each pull request.
- Codex automatic review is on.

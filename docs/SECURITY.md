# Security, privacy and UK requirements

Status: built and tested for bookings are staff two-step sign-in, permission checks, private links, limits on requests and sign-in, and signed payment messages. Uploaded files and a content security policy are still to come. Nothing here is a claim of legal compliance.

## Controls

- **Sign-in:** Supabase Auth with secure cookies. Two-step sign-in is required for everyone who works here, chauffeurs and partners included. Customers use an emailed link that works once and lasts 20 minutes, then stay signed in for 30 days on that device.
- **Permission:** checked in the data layer and again by Row Level Security. Tested for every role.
- **Input:** validated on the server. Prices, roles and statuses from the browser are ignored.
- **Keys:** the website's server uses the Supabase secret key only to call the database functions listed at the end of the migration. It has no rights on tables, so a leaked key could not read them directly. It could still call those functions and manage sign-in accounts, so replace it at once if it leaks. The browser gets no Supabase key at all.
- **Limits:** on sign-in, registration, quotes, address search and contact forms. Address search also has a spending cap.
- **Guests:** open a booking through an emailed, expiring link. A reference alone shows nothing. The link is signed, ends 30 days after the journey and opens one booking. Changing `LINK_SECRET` ends every link.
- **Files:** type and size checked, renamed, stored privately. Driver documents open through short-lived links.
- **Payments:** Stripe holds card data. Webhook signatures are verified.
- **Audit:** price changes, refunds, role changes, document checks and booking overrides are recorded and cannot be edited.
- **Browser:** content security policy, no third-party scripts beyond Stripe and maps without approval.
- **Repository:** public, so secret scanning and push protection should be turned on in GitHub.

## Privacy

Collect the least needed. Pickup addresses and travel patterns are sensitive. Before launch: privacy notice, retention periods, lawful bases, agreements with suppliers, ICO registration check, a way to answer access and deletion requests, and cookie consent if analytics are added.

## Before real customers

- [ ] Council's answer on "taxi" in the name on vehicles, and a trade mark check
- [ ] Private hire operator licence from the chosen Welsh council
- [ ] Driver licences and checks
- [ ] Vehicle licences, including the council's rules on doors, age and fuel, and which supercars it will accept
- [ ] Commercial passenger and public liability insurance
- [ ] VAT position and partner contracts
- [ ] Booking records kept as the licensing authority requires
- [ ] Terms, cancellation policy and privacy notice reviewed by a professional
- [ ] Rights to every photograph
- [ ] Independent security review

Sources are in [MASTER_PLAN.md](MASTER_PLAN.md).

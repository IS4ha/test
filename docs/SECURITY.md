# Security, privacy and UK requirements

Status: proposed. Nothing here is a claim of legal compliance.

## Controls

- **Sign-in:** Supabase Auth with secure cookies. Two-step sign-in is required for administrators and dispatchers.
- **Permission:** checked in the data layer and again by Row Level Security. Tested for every role.
- **Input:** validated on the server. Prices, roles and statuses from the browser are ignored.
- **Keys:** the Supabase secret key bypasses Row Level Security, so it is used only in webhooks, scheduled jobs and named admin tasks. The browser gets only the publishable key.
- **Limits:** on sign-in, registration, quotes, address search and contact forms. Address search also has a spending cap.
- **Guests:** open a booking through an emailed, expiring link. A reference alone shows nothing.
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

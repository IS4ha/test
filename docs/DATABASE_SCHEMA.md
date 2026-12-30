# Database schema

Status: the booking core is written and tested in `supabase/migrations`. The rest is still a proposal.

## Built so far

`user_roles`, `partners`, `drivers`, `driver_vehicles`, `settings`, `vehicles`, `bookings`, `booking_events`, `vehicle_blocks`, `driver_blocks`, `payments`, `outbox`, `audit_log` and `rate_limits`. What differs from the full design, and why:

- **No one can touch a table from outside.** Row Level Security is on with no policies, and neither visitors, signed-in people nor the website's own key have any rights on tables. The website calls a short list of database functions. Each one checks the person's role again and returns only what that role may see: a chauffeur never gets a price or email address, and a partner never gets anything about the customer. This replaces the role hook and per-role policies described below.
- **Customers have no password.** They prove they own their email address with a link that works once. So there is no `profiles` table and no customer role.
- **Stops, extras and the offer live on the booking** until there are price rules. Once an offer is made its price is not edited.
- **The assignment is on the booking:** chauffeur, partner and the partner's share in pence, fixed when assigned.
- **A partner has one share for all their cars.** Different shares per car, and past agreements, are not built. Changes are in `audit_log`.
- **One payment row for each Stripe session** does the job of `stripe_events`: a repeated message finds the row and changes nothing. A refund is recorded on the same row.
- **Licence and insurance are dates typed by an administrator.** Uploaded documents are not built.
- **Not built:** price rules, discounts, documents, corporate accounts.

## Conventions

UUID keys, `created_at` and `updated_at` everywhere, money in pence with a currency, times as `timestamptz`. Bookings are never deleted, only cancelled. Row Level Security is on for every table and denies by default.

## Tables

**People and access**
- `profiles`: one per sign-in; name, phone, contact preferences.
- `user_roles`: user, role (`customer`, `driver`, `partner`, `dispatcher`, `admin`), optional partner. Written only by an administrator.
- `corporate_accounts`, `corporate_members`: later phase.

**Supply**
- `operating_locations`: area, licensing authority, timezone.
- `partners`: company, status, contact.
- `commission_agreements`: partner, optional vehicle, type (percentage or fixed), value, valid from and to. Each partner can differ, and history is kept.
- `vehicles`: owner type (`company` or `partner`), partner, manufacturer, model, category, **passenger seats excluding the driver**, luggage, description, `booking_mode` (`request` or `instant`), status (`draft`, `published`, `retired`), `is_demo`.
- `vehicle_images`, `vehicle_services`.
- `drivers`: profile, partner, status. `driver_vehicles`: who may drive what.
- `documents`: licence, insurance or MOT for a driver or vehicle; expiry date, verified by, private file path.

**Selling**
- `services`: airport, wedding, corporate, hourly, long distance.
- `price_rules`: see [BOOKING_SYSTEM.md](BOOKING_SYSTEM.md). `extras`, `discounts`.
- `quotes`: journey, full price breakdown, expiry. Never edited after creation.
- `bookings`: reference, customer or guest contact, quote, status, passengers, notes.
- `booking_stops`: ordered pickup, stops and destination.
- `booking_events`: every status change, by whom and when.
- `assignments`: booking, vehicle, driver, agreed commission.

**Availability**
- `vehicle_blocks`, `driver_blocks`: resource, time range, kind (`hold`, `booking`, `maintenance`, `unavailable`), booking, hold expiry.

**Money and operations**
- `payments`, `refunds`: Stripe identifiers, amount, status.
- `partner_earnings`: worked out from the commission stored on the assignment.
- `stripe_events`: event ID as a unique key, so no event is handled twice.
- `outbox`: emails to send, attempts. `audit_log`: sensitive administrator actions, add only.

## Preventing double bookings

The database refuses overlaps, whatever the application does:

```sql
create extension if not exists btree_gist;

alter table vehicle_blocks
  add constraint vehicle_blocks_no_overlap
  exclude using gist (vehicle_id with =, during with &&);
```

`driver_blocks` has the same rule. The range covers the journey plus travel and preparation time. A constraint cannot look at the clock, so an expired hold still blocks: the function that creates a hold first removes expired holds for that vehicle in the same transaction, and a scheduled job clears the rest.

## Access

| | Customer | Driver | Partner | Dispatcher | Administrator |
| --- | --- | --- | --- | --- | --- |
| Published vehicles | read | read | read | read | all |
| Bookings | own | assigned | own vehicles, without customer payment details | all | all |
| Documents | none | own | own | read | all |
| Price rules | none | none | none | read | all |
| Commission and earnings | none | none | own | none | all |
| Audit log | none | none | none | none | read |

A Supabase access-token hook adds the role to the sign-in token and policies read it. Tokens last a while, so removing someone's role also ends their sessions, and sensitive administrator actions check the table directly. Roles are never stored in user-editable metadata.

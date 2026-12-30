# Booking system

Status: requests, staff offers, test payments, refunds, emails, chauffeurs and staff cancellation are built and tested on a development computer. They switch on only when the services in [SETUP.md](SETUP.md) are connected. Instant booking and price rules are still proposed. When staff cancel a paid booking they type the refund themselves, because there are no cancellation terms yet.

`expired` may still move to `confirmed` in one case: the customer paid in time or late, Stripe's message arrived after the clean-up, and the car is still free. If the car has gone, the payment is returned automatically.

## Customer steps

1. **Journey:** type, pickup, up to three stops, destination, date, time, passengers, large cases, return journey. Flight number for airports, hours for hourly hire.
2. **Vehicle:** cars that fit, with price. Cars that do not fit say why.
3. **Extras:** waiting time, airport meeting, occasion, requests.
4. **Your details:** account or guest.
5. **Review and pay or request.**

Built rules: times are UK time, the hour skipped when the clocks change is refused, a return must follow the first journey, and `status.ts` allows a booking to become confirmed only from "awaiting payment". Journey answers stay in the browser tab; name, email, phone and notes are not stored at all.

Then a confirmation page and email, showing the real status.

## Status

```text
draft -> requested -> awaiting_payment -> confirmed -> assigned -> in_progress -> completed
             |               |                |            |
          declined        expired         cancelled    cancelled
```

- **Request mode (launch default, approved by the owner):** the customer sends a request and pays nothing. Staff check the car and driver, accept, and the customer receives a payment link. The vehicle is held for a time set in the dashboard.
- **Instant mode (per vehicle, later):** the vehicle is held during checkout, then confirmed by payment. The hold lasts longer than the Stripe session, whose expiry is set to match.
- Only verified payment moves a booking to `confirmed`. The return page from Stripe never does.
- If payment arrives after the hold was lost, the system tries to take the slot again. If it cannot, it refunds in full, alerts staff and tells the customer. It never shows a false confirmation.

## Assignment checks

A driver and vehicle can be assigned only if both are free, the driver may drive that car, passengers and luggage fit, and licence and insurance documents are verified and valid on the journey date.

## Pricing engine

Rules are data, edited in the dashboard. **No prices are set yet.**

Each rule has a scope (vehicle, category, service, location, dates), a priority, and an amount: base, per mile, per minute, hourly with a minimum, per stop, waiting after a free allowance, extra, or minimum fare. The most specific rule wins; ties are refused when saved.

```text
base + distance + time (or hourly) + stops + waiting + extras
-> minimum fare -> discount -> VAT treatment -> total -> deposit
```

- Distance and duration come from the maps provider, on the server.
- If no complete rule exists, or the route cannot be calculated, the customer sees "Price by quote", never a guess.
- The quote stores every line, the rules used and an expiry. The booking keeps that copy, so later price changes do not alter it.
- Discounts need an authorised code or staff member and are logged.

## Payment

- Stripe Checkout, for a deposit or the full amount as configured.
- For a deposit, the card can be saved with the customer's agreement to take the balance later. UK banks may still ask the customer to approve that payment, so a payment link is the fallback.
- Webhooks: check the signature on the raw body, record the event ID, then act. Safe to receive twice or out of order.
- Refunds follow the cancellation terms, which the owner must supply.

## Tests that must pass

Two people taking the last car at once; double webhooks; payment after a hold expires; the hour when clocks change; journeys past midnight; one passenger too many; expired insurance; a price changed mid-booking; partial refund; another customer's booking reference in the address bar.

## Records the council will ask for

Welsh councils set operator conditions. Swansea's, for example, ask for these before each journey starts, kept for six months: date and time, pickup, destination, customer's name, vehicle licence number, driver, and fare. So a booking cannot move to "driver on the way" until all of them are filled in, and none can be deleted. Conwy's executive conditions also ask for a written contract at least 24 hours ahead. Confirm the list with the chosen council.

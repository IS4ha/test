# Master plan

Status: proposed on 30 December 2026, waiting for approval.

## The product

Customers book extraordinary vehicles, always with a driver, for airport transfers, business, weddings, occasions, hourly hire and long journeys. Vehicles may be owned by SuperTaxi or supplied by independent partners. The first release is the website and booking platform; driver and partner tools follow on the same foundations.

## Settle before launch

These come from research on 30 December 2026. They are not legal advice: confirm each with a licensing solicitor and the licensing authority.

1. **The name.** In London, [section 31 of the Private Hire Vehicles (London) Act 1998](https://www.legislation.gov.uk/ukpga/1998/34/section/31) makes it an offence to advertise private hire vehicles using "taxi", "cab" or a similar word, *including as part of another word*. "SuperTaxi" appears to be caught. For the rest of England, [government guidance](https://www.gov.uk/government/publications/taxi-and-private-hire-vehicle-licensing-best-practice-guidance/taxi-and-private-hire-vehicle-licensing-best-practice-guidance-for-licensing-authorities-in-england) says private hire vehicles should not carry signs with those words. Take advice before spending on the logo, domain or vehicle branding. The name will live in one configuration file so it can change.
2. **Supercars in London.** A vehicle licensed for private hire in London for the first time must be [zero emission capable](https://tfl.gov.uk/info-for/taxis-and-private-hire/emissions-standards-for-phvs): 50 g/km CO2 or less with 10 electric miles, or 75 g/km or less with 20. Most petrol supercars would not qualify. Other areas set their own vehicle rules.
3. **Two-seat cars.** With a driver, a two-seat Lamborghini or Ferrari carries one passenger and little luggage. The booking engine must count seats *after* the driver.
4. **Licensing.** Chauffeur work generally needs [private hire licensing](https://www.gov.uk/government/publications/private-hire-vehicle-licensing-guidance-note/private-hire) for the operator, the driver and the vehicle. Wedding hire may be treated differently in some areas; check locally.
5. **VAT.** Since 2 January 2026 most private hire operators [can no longer use the reduced-margin VAT scheme](https://www.gov.uk/government/publications/revenue-and-customs-brief-8-2025-vat-tour-operators-margin-scheme-supplies-by-private-hire-vehicle-or-taxi-operators/vat-tour-operators-margin-scheme-supplies-by-private-hire-vehicle-or-taxi-operators). Whether SuperTaxi sells the journey itself or acts as an agent for partners changes the VAT due, the contracts and the database's commission records. Ask an accountant.
6. **Insurance.** Commercial passenger insurance for high-value vehicles needs a broker's quote before any price is set.

## Decisions for the owner

| Decision | Recommendation | Why |
| --- | --- | --- |
| Design direction | Approve "headlights in the dark" | It is distinct, and it works before real photography exists |
| Taking bookings at launch | **Approved 30 December 2026:** request first, confirmed by a person, then pay; instant booking later, per vehicle | Partner cars are not under our control, and a wrong confirmation costs more than a short wait |
| Payment | Deposit when the booking is confirmed, balance before the journey, amounts set in the dashboard | Protects both sides, and nothing is charged for a car we cannot supply |
| Maps | Google Maps Platform | Strong UK address and airport search. Paid by use, so set a budget cap |
| Operating area | One licensing area first | Each area has its own rules |

## Information needed

Company name and number, address, phone and email, operating area, operator licence, confirmed vehicles with photographs you have the right to use, prices, cancellation terms, support hours, and any social accounts.

## Tools checked on 30 December 2026

| Tool | Result |
| --- | --- |
| GitHub `is4ha/test` | Works. Public. No `main` branch yet |
| Figma | Connected, full seat. File "SuperTaxi design" holds the proposed screens. No earlier SuperTaxi designs were supplied |
| Context7 | Works. Used for Next.js, Supabase and Stripe |
| 21st.dev | Search works. The free plan allows 2 component copies a day |
| UI/UX Pro Max | Works. Its type suggestion (Bodoni Moda) was used; its palette was not, because the brief sets one |
| Playwright | Works in Chromium. Real iPhone Safari needs a physical iPhone |
| Codex | Cannot run in cloud threads. Reviews pull requests on GitHub: switched on, and it reviewed the first version of this plan with no serious findings |

## How Codex takes part

The brief asks for `/codex:` commands inside Claude Code. Those work only on the owner's own computer. Instead Codex reviews every pull request on GitHub, following the "Code Review Rules" in `AGENTS.md`. [OpenAI's guide](https://learn.chatgpt.com/docs/third-party/github.md) says these reviews flag only the two most serious levels of problem, so Claude still reviews and tests everything itself. Codex reviews a pull request when it opens, not after later pushes, so comment `@codex review` after significant changes.

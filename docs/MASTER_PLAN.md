# Master plan

Status on 30 December 2026: the homepage look and "request first, then pay" are the owner's choices, and SuperTaxi starts in Wales. The visual website is built as a preview. The rest of this plan is still proposed.

## The product

Customers book extraordinary vehicles, always with a driver, for airport transfers, business, weddings, occasions, hourly hire and long journeys. Vehicles may be owned by SuperTaxi or supplied by independent partners. The first release is the website and booking platform; driver and partner tools follow on the same foundations.

## Settle before launch

These come from research on 30 December 2026. They are not legal advice: confirm each with a licensing solicitor and the licensing authority.

1. **Which council.** Licensing in Wales is decided council by council, under the [1976 Act](https://www.legislation.gov.uk/ukpga/1976/57/part/II), and their rules differ a lot. Choosing one is the first step, because the answers below depend on it.
2. **The name.** London's ban on advertising private hire with the word "taxi" does not apply in Wales, so the name looks much safer than first thought for a website. Vehicles are different:
   - A [1980 law](https://legislation.gov.uk/ukpga/1980/34/section/64/enacted) bans "taxi", "cab" or "hire" on roof signs of private hire cars, even inside a longer word.
   - [Cardiff](https://www.cardiff.gov.uk/media/1281/Private_Hire_Vehicle_Licence_Conditions/pdf/j014._Private_Hire_Vehicle_Licence_Conditions.pdf) allows a company name containing "Taxi" on the car if "Private Hire" is shown as well.
   - [Swansea](https://www.swansea.gov.uk/privatehireconditions) does not allow "taxi" on private hire vehicles at all.
   - Moving into London later would bring back [the London ban](https://www.legislation.gov.uk/ukpga/1998/34/section/31).

   Keep the name off vehicles until the council confirms, and check trade marks. The name lives in one file, `web/src/config/site.ts`, so it can change.
3. **Supercars.** Two-seat, two-door cars do not fit normal rules everywhere. Cardiff's standard conditions ask for four doors and minimum rear space, first licensing under 25 months old, and up to ten years of use for prestige cars. Cardiff also has separate conditions for special-event vehicles, which may be a route. Conwy's executive rules require every seat to be reached through a side door without folding a seat. Four-door performance cars, SUVs and luxury saloons are the easier start.
4. **Weddings are the best first use for supercars.** A vehicle is outside this licensing [while it is used in connection with a wedding](https://legislation.gov.uk/id/ukpga/1976/57/section/75). Insurance is still needed, and proms, birthdays and other trips are not covered by that exception.
5. **Two-seat cars carry one passenger.** The booking engine counts seats *after* the driver. The website already does.
6. **Licensing.** Outside those exceptions, the operator, the driver and the vehicle all need a licence, normally from the same council. Swansea, for example, wants the date and time, pickup, destination, customer's name, vehicle, driver and fare recorded *before* each journey and kept for six months. The booking records are designed to hold these.
7. **Newport and electric cars.** [Newport's policy](https://www.newport.gov.uk/sites/default/files/media/media-documents/Taxi%20and%20private%20hire%20vehicle%20policy.pdf) requires vehicles newly licensed after 1 January 2027 to be electric, hydrogen or on approved renewable fuel. Check before buying a car to license there.
8. **VAT.** Since 2 January 2026 most private hire operators [can no longer use the reduced-margin VAT scheme](https://www.gov.uk/government/publications/revenue-and-customs-brief-8-2025-vat-tour-operators-margin-scheme-supplies-by-private-hire-vehicle-or-taxi-operators/vat-tour-operators-margin-scheme-supplies-by-private-hire-vehicle-or-taxi-operators). Whether SuperTaxi sells the journey itself or acts as an agent for partners changes the VAT due, the contracts and the database's commission records. Ask an accountant.
9. **Insurance.** Commercial passenger insurance for high-value vehicles needs a broker's quote before any price is set.

## Decisions for the owner

| Decision | Recommendation | Why |
| --- | --- | --- |
| Homepage look | **Chosen 30 December 2026:** a mix, mostly design D | See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) for what came from each design |
| Taking bookings at launch | **Approved 30 December 2026:** request first, confirmed by a person, then pay; instant booking later, per vehicle | Partner cars are not under our control, and a wrong confirmation costs more than a short wait |
| Payment | Deposit when the booking is confirmed, balance before the journey, amounts set in the dashboard | Protects both sides, and nothing is charged for a car we cannot supply |
| Maps | Google Maps Platform | Strong UK address and airport search. Paid by use, so set a budget cap |
| Operating area | **Wales** (chosen 30 December 2026). Still to choose: the council to be licensed by | Each council has its own rules on vehicles, signs and records |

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

# Design system

Status: chosen by the owner on 30 December 2026: "a mix of everything, mostly D". The working website in `web/` is the reference.

## Where each part came from

| From | What we took |
| --- | --- |
| **D, combined** | The overall layout and order, the car over the headline, fine lettering, ivory fleet cards, and the centred phone header with a calendar button |
| **A, Midnight Premiere** | The black studio supercar, its roof crossing the letters, and one sweep of light over the bodywork |
| **B, Private Arrival** | The chauffeur opening the door, moved up to second place, the ivory booking bar, and the leather interior |
| **C, Collection** | Sunlit concrete pictures of the fleet, light lettering, and browsing by category on the fleet page |
| **Claude's design** | Experiences as a list on ivory, labelled booking fields, saying why a car does not fit, the honest "Example vehicle" tag, the ST monogram, Manrope, and a reserve button that stays in reach on phones |

Changed from D: the private jet picture is gone (it promised something we do not offer), there is much more space between sections, the brand story is written out, and cards show passengers and luggage.

Screenshots of the working site: [homepage on a computer](design/homepage-desktop.png), [homepage on a phone](design/homepage-iphone.png), [fleet](design/fleet-desktop.png), [menu](design/menu-iphone.png), [choosing a car](design/booking-2-iphone.png), [checking a request](design/booking-3-iphone.png). The earlier canvas and the Figma file show the first proposal and are kept for history only.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `obsidian` | #080808 | Page background |
| `black` | #101010 | Chauffeur section |
| `charcoal` | #191919 | Closing section, selected choice |
| `graphite` | #242424 | Tracks, dividers |
| `gold` | #C6A66B | Tiny details only: the full stop, the selected state, one thin line, focus outlines |
| `ivory` | #F3F0E9 | Text on dark, main buttons, booking bar, fleet cards, and one light section per page |
| `grey` | #929292 | Placeholders and hints |

Two supporting text tones, #C9C6BF (body on dark) and #A8A8A8 (labels), keep long text comfortable. Error and success colours will be chosen with the forms in phase 2 and never used without words.

## Type

- **Red Hat Display Light (300)** for headlines and vehicle names, 20 px and up.
- **Manrope** for everything else. Body 16 px, minimum 13 px. Inputs are 16 px so iPhones do not zoom in.
- The opening headline fills the width: 10.7% of the screen on wide screens, 16.4% on phones. Headline and car share one measure (`--u` in `globals.css`), so the roof always meets the letters.
- Both are free Google Fonts, served from our own site.

## Layout

8 px steps. 1280 px content width, 20 px phone margins. Square corners. Hairlines instead of shadows. Touch targets 44 px or more, main buttons 52 to 56 px. Respect the iPhone safe areas.

## Components

Button (main, second, text), field, journey-type tabs, booking panel, vehicle card (large, standard, selectable, unavailable with the reason), step progress, sticky action bar, navigation, full-screen phone menu, experience row, footer. Built in `web/src/components`. 21st.dev is a source of ideas and behaviour; everything is restyled to these tokens.

## Homepage

Order: opening scene with booking bar, chauffeur and brand story, fleet, experiences on ivory, what to expect, closing request, footer.

- **Computer:** booking bar inside the first screen at 1440 by 900.
- **Tablet:** the same scene, booking bar in two or three columns.
- **Phone:** headline on two lines, car running off the right edge, two buttons in thumb reach. Booking opens as its own page with one Continue button. The fleet swipes sideways with the next card showing.

## Motion

- Opening scene: the car comes out of the dark over 2.2 seconds while one sweep of light crosses it, once.
- Sections: one entrance, 900 ms. Controls: 200 ms.
- With reduced motion on, everything is shown in place.
- Hero video, when it exists: silent, under 3 MB on phones, with a still image first.

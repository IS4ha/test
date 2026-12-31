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

## Second version, same day

The owner asked for it to be improved. What changed:

- **New pictures** for the SUV, the saloon, the interior and all six experiences, made in Figma to match the supercar. No people in the new ones: generated people looked drawn.
- **Experiences** became a gallery of tall pictures that open as you point at them, and swipe on phones. The opening behaviour is adapted from "Hover Expand Gallery" on 21st.dev, rebuilt with links and no script.
- **Wales** has its own full-width picture section. The closing section sits over the interior picture.
- **Depth while scrolling**: the headline sinks behind the car, and large pictures drift slightly.
- **Experience pages** open with their own large picture.

## Third version, 31 December

The owner asked for more animation, a smoother feel, and more videos and pictures. Added: six short films, a full-screen film section, a section of close-ups, a coast road for Wales, and mist around the opening car.

- The four new pictures (headlight, leather, umbrella, coast) were made in Figma. Like all the others they are computer-made examples, to be replaced with licensed photographs before launch.
- `web/film/stills.py` makes the sea, rain and passing-light films from the still pictures. `web/film/drive.py` renders the tunnel and the wheel in Blender, and `web/film/join.sh` turns those frames into films. No stock footage is used.

Screenshots of the working site: [homepage on a computer](design/homepage-desktop.png), [homepage on a phone](design/homepage-iphone.png), [weddings](design/weddings-desktop.png), [booking on a phone](design/booking-iphone.png), [booking on a computer](design/booking-desktop.png). [Figma](https://www.figma.com/design/dnHfEgIl37ukOLNJCAvE2W) has the current screens on the page "Website (current)" and the pictures on "Example pictures". The site leads; Figma is a copy of it.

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

Order: opening scene with booking bar, chauffeur and brand story, tunnel film, fleet, details, experiences on ivory, Wales, what to expect, closing request, footer.

- **Computer:** booking bar inside the first screen at 1440 by 900.
- **Tablet:** the same scene, booking bar in two or three columns.
- **Phone:** headline on two lines, car running off the right edge, two buttons in thumb reach. Booking opens as its own page with one Continue button. The fleet swipes sideways with the next card showing.

## Booking screens

Five steps: journey, vehicle, extras, details, review. Then the status screens in `/reserve/example`.

- One clear button per step. On phones it stays at the bottom of the screen.
- Questions appear only when they matter: flight number for airports, hours for hourly hire, ribbons for weddings.
- An answer is judged once the person has left the field, and the message says how to fix it.
- A car that cannot take the group stays visible, dimmed, with the reason.
- The word "booked" appears only after payment. Every example screen carries a gold "Example screen" band.

## Motion

- Opening scene: the car comes out of the dark over 2.2 seconds while one sweep of light crosses it, once. The headline rises word by word, then the gold full stop, then the words and buttons.
- Scrolling: the headline moves behind the car and large pictures drift. This uses the browser's own scroll timeline, so browsers without it show a still page.
- Sections: one entrance, 900 ms. Items in a row follow one another by 90 ms. Pictures ease back into place.
- Between pages: a 400 ms fade. The phone menu fades both ways, and its links follow one another.
- Booking steps: onwards slides in from the right, back from the left, 450 ms. The gold progress line fills. New questions and explanations rise into place, and ticks draw in order.
- Controls: 200 ms, and buttons give slightly when pressed. Lines under links and tabs draw from the left.
- Films and mist loop quietly. Every one is in reach of a 44 px pause button, and one press stops them all and is remembered. A film loads only when it is nearly in view and stops when it leaves.
- The tunnel film opens from a window to the full screen as you scroll, and its three lines arrive one at a time. The close-ups move at different speeds.
- A pass of light crosses a car picture when you point at it, and once on phones as it scrolls by.
- A mouse wheel glides (Lenis, loaded only for a mouse on the public pages). Phones and tablets keep their own scrolling.
- Only position, size and transparency move, so phones stay smooth. The first page never waits for a script to appear.
- With reduced motion or data saving on, everything is shown in place and no film is downloaded unless someone presses play.
- Films are silent, under 2 MB each, with a still picture first.

# Design system

Status: proposed. The owner has also asked for homepage ideas from ChatGPT and Codex, so the direction stays open until both have been compared.

- Editable canvas: https://claude.ai/artifact/2PyVxhpoRnRvAS5s5pHXLb (private to the owner)
- Screenshots: [desktop homepage](design/homepage-desktop.png), [iPhone homepage](design/homepage-iphone.png), [menu](design/menu-iphone.png), [booking step 1](design/booking-1-iphone.png), [booking step 2](design/booking-2-iphone.png), [design system](design/design-system.png)
- Figma: https://www.figma.com/design/dnHfEgIl37ukOLNJCAvE2W (all six screens, as editable layers)

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `obsidian` | #080808 | Page background |
| `black` | #101010 | Cards, vehicle stages |
| `charcoal` | #191919 | Booking panel, selected card |
| `graphite` | #242424 | Tracks, dividers |
| `gold` | #C6A66B | The main action, the selected state, one thin line. Nothing else |
| `ivory` | #F3F0E9 | Text on dark; background of one light section per page |
| `grey` | #929292 | Placeholders and hints |

Two supporting text tones, #C9C6BF (body on dark) and #A8A8A8 (labels), keep long text comfortable. Error and success colours will be chosen with the forms in phase 2 and never used without words.

## Type

- **Bodoni Moda 400** for headlines and vehicle names, 24 px and up. Its thin strokes vanish below that, so never in forms or dashboards.
- **Manrope 400, 500, 600** for everything else. Body 16 px, minimum 13 px. Inputs are 16 px so iPhones do not zoom in.
- Display: 52 to 130 px on wide screens, 63 px at 390. Section headings 40 to 72 px.
- Both are free Google Fonts, served from our own site.

## Layout

8 px steps. 1200 px content width, 20 px phone margins. Square corners. Hairlines instead of shadows. Touch targets 44 px or more, main buttons 52 to 56 px. Respect the iPhone safe areas.

## Components

Button (main, second, text), field, journey-type tabs, booking panel, vehicle card (large, standard, selectable, unavailable with the reason), step progress, sticky action bar, navigation, full-screen phone menu, experience row, footer. 21st.dev is a source of ideas and behaviour; everything is restyled to these tokens.

## Homepage, desktop

Headline across the full width, car beneath it, booking panel within the first screen on most laptops. Then the fleet, experiences on ivory, a short brand statement, service promises, footer.

## Homepage and booking, iPhone

Designed separately, not squeezed. Headline on two lines, car edge to edge, one gold button in thumb reach. The fleet swipes sideways with the next card showing. Booking is one question per screen with a fixed bottom button, and unsuitable cars say why.

The desktop canvas page also reflows to phone width, but the separate iPhone frames are the intended phone design.

## Motion

- Hero: headlights come up over about 2 seconds, once.
- Sections: one entrance, 600 to 1100 ms, easing out. Controls: 200 ms.
- Only opacity and transform are animated. With reduced motion on, everything is shown in place.
- Hero video, when it exists: silent, under 3 MB on phones, with a still image first.

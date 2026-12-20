# DESIGN.md — Mersoul'lina

Mail-room application (incoming mail) for Startup Village, Tunis and La Charguia sites.
Reference mockup: "Mersoul'lina - Maquettes" (18 screens). When in doubt, the mockup wins.
The interface is in French: the labels quoted below are the texts shown on screen.

## 1. Principles

- **Clarity first.** Each screen shows the information needed, no more. Little text, readable figures, icons.
- **Startup Village brand.** Colors and font follow the Startup Village identity (logo and website): navy, blue, yellow, green, pink, and Montserrat.
- **Flat and colorful, like the logo.** White pages, white cards with a thin line, square-ish corners (6–8 px). Each module has one color of the logo: reception blue, pickups yellow, outgoing green, incidents pink. The parallelogram blocks of the logo are used as numbers and markers. No glow, no gradient, no big decorative number without context.
- **Alive, not static.** Motion serves meaning (bars that fill up, a signature that draws itself, a scan that sweeps). Everything is disabled with `prefers-reduced-motion`.
- **A restrained, polished interface.** No emoji, no identical cards, no floating bubbles, no grid of 4 identical numbers without hierarchy.
- **Navigation at the top.** White bar: Startup Village logo, menu entries with the square of their module color, site switch (Tunis / La Charguia), notifications, avatar.

## 2. Colors

### Startup Village brand colors (read from the logo)

| Color | Value | Use |
|---|---|---|
| Navy | `#033958` | ink: titles, text, dark buttons |
| Blue | `#16AEE5` | accents, charts, focus, start of the age gauge |
| Yellow | `#FCB332` | reminders, second series of charts |
| Green | `#6CBB61` | picked up, success |
| Pink | `#EE265D` | to return, danger |

The brand blue is too light for white text (contrast 2.5:1): on a blue background, text is navy (4.75:1). Main buttons are navy with white text.

| Role | Value |
|---|---|
| Ink (text, dark buttons) | `#033958` |
| Secondary text | `#4E6878` (contrast ≥ 4.5:1 on the background) |
| Body text on cards | `#1E3F55` |
| Primary (main action, active tab) | `#033958` |
| Light blue (secondary data, accents) | `#8FD6F2` |
| Link | `#0A6E9E` |
| Dark panels (summary, people to serve) | flat navy `#033958` |
| Module tints (tiles) | blue `#E7F6FD` · yellow `#FFF6E4` · green `#EDF7EB` · pink `#FDEAF0` |
| Lines, field background | `#E3EAEF` · `#F3F6F8` |
| Page background | white |

### Mail statuses (`MailStatus`)

| Status | Background | Text |
|---|---|---|
| Received ("Reçu") | `#E6EDF2` | `#33536A` |
| Notified ("Notifié") | `#DCF1FB` | `#0A6E9E` |
| Reminded ("Relancé") | `#FEF0D3` | `#8A5A00` |
| Picked up ("Retiré") | `#E3F3E0` | `#2F7A2A` |
| To return ("À retourner") | `#FDE1E9` | `#B8164A` |
| Returned ("Retourné") | `#E6EDF2` | `#4E6878` |

### Age (reminders)

0–2 days `#16AEE5` · D+3 `#FCB332` · D+7 `#F7942B` · D+10 `#F2643F` · D+15 `#EE265D`

Never carry meaning through color alone: always a label or an icon next to it.

## 3. Typography

- **Font: Montserrat**, the Startup Village font, for everything (loaded with `next/font/google`).
- **Titles, key figures:** Montserrat 700–800, letter spacing −0.02em.
- **Text, tables, forms:** Montserrat 400–600.
- Page title 40 px · card title 19 px · text 14–15 px · captions 12.5 px.
- **Minimum 12 px.** Figures in `font-variant-numeric: tabular-nums`.
- Table headers: 12 px, uppercase, letter spacing 0.04em, `#4E6878`.

## 4. Components

- **Panel**: white, 1 px line `#E3EAEF`, radius 8 px, no blur.
- **Navigation bar**: white, full width, line at the bottom. Active entry navy (radius 6 px), the others with a small square of their module color.
- **Button**: radius 6 px. Primary navy, secondary white with a navy outline. Small size 13 px.
- **Logo blocks**: the four parallelograms of the logo (`LogoBlocks`), and numbered blocks for the steps of the reception.
- **Illustrations**: small flat drawings in the logo colors (parcel, envelope, phone with QR code, damaged parcel), always next to a text that says the same thing.
- **Status badge**: pill with a colored dot, see the status table.
- **Secondary tabs** (Administration): white, active tab navy.
- **Segmented control**: 7 jours / 30 jours, Normale / Urgente, Standard / Confidentiel.
- **Field**: height 52 px, light gray background, line at the bottom that turns brand blue when typing, icon on the left, 12.5 px label above.
- **Table**: no vertical borders, horizontal rule `rgba(3,57,88,.08)`, translucent white hover, selected row 10% primary blue.
- **Avatar**: round with initials, 5 tints from the brand colors (blue, yellow, green, pink, navy).
- **Icons**: 1.8 px stroke, 24 px, rounded ends (in-house icon set).
- **Horizontal gauge**: rounded bar 8–14 px, `ml-grow` animation.
- **QR code**: on a white background, rounded corners, "usage unique" notice.
- **Floating action bar**: ink background, appears when mails are selected (grouped handover).

## 5. Layout

- Maximum width 1400 px, 20 px margins, 12-column grid, 16 px gap.
- Typical screen order: title + primary action, key figures, chart or main list, tasks to handle, recent table.
- The primary action button is always at the top right (Nouveau courrier, Exporter en CSV).

## 6. Motion

`ml-rise` (bars), `ml-grow` (gauges), `ml-draw` (signature, strokes), `ml-pop` (appearance), `ml-scan` (scanning), `ml-dot` and `ml-flap` (logo), tile hover: slight 4 px lift.
Durations from 0.25 s (hover) to 1.6 s (strokes). Nothing loops without a reason.

## 7. Logo

The Startup Village logo (`public/brand/startup-village.png`) in the navigation bar and on the login page. The login page shows the photo of the Cothinking space, cut on a slant like the logo blocks (`public/brand/cothinking.jpg`).

## 8. Screens (18)

| Group | Screens |
|---|---|
| Access and overview | Login · Dashboard · Mail |
| Follow-up | Mail detail · Reminders and uncollected mail · Outgoing mail |
| Reception | New mail (5 steps) · Scanning (domiciliation) · Email to the member |
| Pickup | Scan the QR code · Handover and signature · Proof of handover |
| Companies | Companies and members (CSV import) |
| Administration | Team and rights · Sites and delays · Locations and carriers · Incidents · Audit log |

Mapping to the specification: REC (New mail, Scanning), NOT (Email, Detail), RET (Scan, Handover, Proof), REL (Reminders, Sites), SOR (Outgoing), DASH (Dashboard), ADM (Team, Companies, Locations, Incidents, Audit).

## 9. Do not

- No bubble view of locations and no 3D room: the location is chosen with fill tiles.
- No text under 12 px, no contrast under 4.5:1.
- No glow effect, no big numbers without a label.
- No new status colors: reuse the table in §2.
- A confidential document shows neither a photo nor a description (business rule, to be respected in the interface too).

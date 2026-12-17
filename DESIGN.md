# DESIGN.md — Mersoul'lina

Mail-room application (incoming mail) for Startup Village, Tunis and La Charguia sites.
Reference mockup: "Mersoul'lina - Maquettes" (18 screens). When in doubt, the mockup wins.
The interface is in French: the labels quoted below are the texts shown on screen.

## 1. Principles

- **Clarity first.** Each screen shows the information needed, no more. Little text, readable figures, icons.
- **Restrained glassmorphism.** Translucent glass panels on a lavender background. No glow, no garish purple gradient, no big decorative number without context.
- **Alive, not static.** Motion serves meaning (bars that fill up, a signature that draws itself, a scan that sweeps). Everything is disabled with `prefers-reduced-motion`.
- **A restrained, polished interface.** No emoji, no identical cards, no floating bubbles, no grid of 4 identical numbers without hierarchy.
- **Navigation at the top.** Glass bar: logo, 8 entries, site switch (Tunis / La Charguia), notifications, avatar.

## 2. Colors

| Role | Value |
|---|---|
| Ink (text, dark buttons) | `#14142B` |
| Secondary text | `#55577A` (contrast ≥ 4.5:1 on the background) |
| Body text on glass | `#2A2B45` |
| Indigo (primary action, data) | `#5B5FEF` |
| Lavender (secondary data, accents) | `#A9ABFF` |
| Link | `#3B3DB8` |
| Page background | `#ECEDF6` + two lavender halos (top left, right) |

### Mail statuses (`MailStatus`)

| Status | Background | Text |
|---|---|---|
| Received ("Reçu") | `#E7E8F2` | `#3A3B5C` |
| Notified ("Notifié") | `#E2E3FC` | `#4046C8` |
| Reminded ("Relancé") | `#FBEBCB` | `#8A5A0B` |
| Picked up ("Retiré") | `#DDF1E4` | `#22663E` |
| To return ("À retourner") | `#F9DEDE` | `#A12C2C` |
| Returned ("Retourné") | `#E7E8F2` | `#55577A` |

### Age (reminders)

0–2 days `#5B5FEF` · D+3 `#E0A93B` · D+7 `#D68C1E` · D+10 `#E2693D` · D+15 `#E04848`

Never carry meaning through color alone: always a label or an icon next to it.

## 3. Typography

- **Titles, key figures:** Bricolage Grotesque, 700, letter spacing −0.02 to −0.035em.
- **Text, tables, forms:** Schibsted Grotesk, 400–700.
- Page title 40 px · card title 19 px · text 14–15 px · captions 12.5 px.
- **Minimum 12 px.** Figures in `font-variant-numeric: tabular-nums`.
- Table headers: 12 px, uppercase, letter spacing 0.04em, `#55577A`.

## 4. Components

- **Glass panel `.g`**: white gradient 66% → 32%, `backdrop-filter: blur(28px) saturate(170%)`, 75% white border, inner highlight, shadow `0 18px 44px rgba(20,20,43,.09)`, radius 28 px.
- **Navigation bar**: glass, radius 22 px. Active entry as an ink pill. Indigo badge for counters (Courriers 37, Relances 8).
- **Button**: pill. Primary indigo, dark ink, secondary glass. Small size 13 px.
- **Status badge**: pill with a colored dot, see the status table.
- **Secondary tabs** (Administration): glass pill, active tab ink.
- **Segmented control**: 7 jours / 30 jours, Normale / Urgente, Standard / Confidentiel.
- **Field**: height 52 px, radius 14 px, icon on the left, 12.5 px label above.
- **Table**: no vertical borders, horizontal rule `rgba(20,20,43,.08)`, translucent white hover, selected row 10% indigo.
- **Avatar**: round with initials, 5 pastel tints (lavender, peach, mint, sand, lilac).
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

An envelope whose flap draws an M; the lavender dot at the top right means "a mail for us". Ink badge, 32% radius, slow animation of the dot and the flap.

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

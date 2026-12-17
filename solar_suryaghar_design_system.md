---
name: "Solar Suryaghar Design System"
description: "Trustworthy, modern, conversion-focused design system for Solar Suryaghar, an Indian rooftop solar energy company in West Bengal."
---

## Overview

Solar Suryaghar's design system embodies reliability, transparency, and environmental stewardship for Indian homeowners, businesses, and industrial property owners. Rooted in a **Corporate / Modern** aesthetic with natural warmth, the visual language pairs dominant forest and solar greens with crisp off-white surfaces and selective solar-yellow accents. Generous whitespace, restrained corner radii, subtle tonal layering, and clear typographic hierarchy ensure high readability and strong conversion focus across desktop, tablet, and mobile viewports.

## Colors

Green dominates the visual identity to convey clean energy and dependability, while Solar Yellow (`#F5C542`) is reserved selectively for high-priority highlights and primary calls to action. All foreground/background pairs meet WCAG AA contrast requirements.

- **Primary (`#147D45`) & Deep Forest (`#103B2A`):** Core brand greens for primary actions, headers, trust bands, and high-impact conversion sections.
- **Solar Yellow (`#F5C542`):** Selective accent for key CTAs, badges, and solar highlights, paired with `#18251E` dark text.
- **Surfaces (`#F7F9F5`, `#FFFFFF`, `#EAF4EC`):** Off-white page ground, pure white cards/forms, and light green tonal containers.
- **Semantic Status (`#16834A`, `#C63D3D`):** Strictly reserved for validation, confirmation, and error feedback, always paired with icons and clear text.

```yaml
colors:
  primary: "#147D45"
  on-primary: "#FFFFFF"
  primary-container: "#EAF4EC"
  on-primary-container: "#103B2A"
  deep-forest: "#103B2A"
  on-deep-forest: "#FFFFFF"
  solar-yellow: "#F5C542"
  on-solar-yellow: "#18251E"
  surface: "#F7F9F5"
  on-surface: "#18251E"
  on-surface-variant: "#647168"
  surface-container-lowest: "#FFFFFF"
  surface-container: "#EAF4EC"
  surface-container-high: "#DAE6D9"
  outline: "#E1E8E1"
  outline-variant: "#C3C8C0"
  error: "#C63D3D"
  on-error: "#FFFFFF"
  error-container: "#FFEDEA"
  on-error-container: "#410002"
  success: "#16834A"
  on-success: "#FFFFFF"
  success-container: "#EAF4EC"
  on-success-container: "#103B2A"
```

## Typography

Headings use **Manrope** (semibold and bold) for confident, architectural clarity. Body copy, form labels, and data tables use **Inter** (regular, medium, and semibold) for effortless legibility across financial figures, disclaimers, and multi-step forms. All numeric estimates use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Manrope"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Manrope"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  display-md:
    fontFamily: "Manrope"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Manrope"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Manrope"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
```

## Layout & Spacing

The layout uses a **Fixed-Max-Width Grid** (max 1280px) on desktop with a 12-column structure and 24px gutters, adapting cleanly to 8 columns on tablet (`md:`) and a single-column **Fluid Grid** with 16px page margins on mobile. A strict 4px/8px base unit governs all internal component padding and section rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-sm: 48px
  section-lg: 72px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **Tonal Layers** and **Low-Contrast Outlines** rather than heavy drop shadows. White cards (`#FFFFFF`) sit on the off-white ground (`#F7F9F5`) or light green sections (`#EAF4EC`) with crisp `1px` borders (`#E1E8E1`) and subtle ambient shadows (`0 4px 16px rgba(16, 59, 42, 0.06)`) reserved for floating controls, sticky headers, and interactive quotation cards. No glassmorphism or backdrop blur is used.

## Shapes

Restrained, architectural corner radii keep the interface approachable yet authoritative. Cards and form containers use `12px` (`md`), inputs and buttons use `8px` (`DEFAULT`), and pill badges or floating WhatsApp controls use `9999px` (`full`).

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and understated. Interactive hover and focus transitions complete within `150ms`, while accordion expansions and wizard step transitions take `250ms` with a smooth decelerating curve. Nothing loops or animates purely for decoration.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Trustworthy, plain-spoken, and transparent. Copy explains rooftop solar clearly without technical jargon, buzzwords, or unverified claims.
- **Capitalisation:** Title Case for headings, navigation items, and primary CTAs; Sentence case for body copy, form labels, helper text, and disclaimers.
- **Button and action labels:** Action-oriented verb phrases naming the outcome (e.g., "Get Your Free Solar Quote", "Book a Free Site Visit", "Continue to Electricity Details").
- **Disclaimers & data safety:** All savings, capacity, pricing, and subsidy figures are clearly marked as illustrative demonstration estimates subject to site inspection and official scheme rules.
- **Numbers & currency:** Indian Rupee (`₹`) with Indian comma grouping where applicable, `kW` for capacity, `kWh` for energy, and `sq. ft.` for rooftop area.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Accordion** → `@components/accordion.html` — `accordion-single`, `accordion-group`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`

# Loom.com Design System  
**Live extraction** (loom.com)  
Source: production CSS custom properties (`--lns-*`, `--thd-*`) + computed styles on real elements.  
Date: 2026-12-16

## 1. Overview & philosophy

Loom’s marketing site is friendly, light, and product-forward. It uses a custom type pairing (Charlie Display for headlines, Charlie Text for everything else) and a clear blue primary action color. The system is dual-theme capable (light/dark tokens exist) but the public site is light-first. Surfaces are white or very light grey; hierarchy comes from type weight and a single confident blue rather than heavy contrast or decoration.

**What not to copy**: the large, centered hero headlines with near-1:1 line-height, and the very pill-shaped marketing CTAs. These work for a recorder product landing page but feel oversized in denser product UI.

## 2. Design tokens

### Colors (raw)

| Token / Role                  | Value                     | Notes |
|-------------------------------|---------------------------|-------|
| Primary CTA background        | `rgb(24, 104, 219)` / `#1868DB` | Observed on “Get Loom for free” |
| `--thd-color-blue-80`         | `#1558bc`                | Darker blue |
| `--thd-color-blue-50`         | `#4d8ced`                | Mid blue |
| Heading text                  | `rgb(16, 18, 20)`        | Near-black |
| Body text                     | `rgb(41, 42, 46)`        | Dark grey |
| Muted / nav text              | `rgb(125, 129, 138)`     | Medium grey |
| `--thd-color-black`           | `#101214`                | Core dark |
| `--thd-color-grey-20`         | `#f0f1f2`                | Light surface |
| `--thd-color-grey-60`         | `#7d818a`                | Mid grey |
| `--lns-themeLight-color-body` | `hsla(228,6%,17%,1)`     | Body text token |
| Secondary button bg           | `rgb(233, 242, 254)`     | Light blue tint |
| `--lns-color-info`            | `hsla(215,80.25%,47.65%,1)` | Info blue |

### Typography tokens

- **Display / headings**: `"Charlie Display", sans-serif`
- **Body / UI**: `"Charlie Text", sans-serif`
- Base size: 16px / 24px
- Weights observed: 400 (body/UI), 700 (headings + primary CTAs)

### Size scale (observed)

| Element     | Size       | Weight | Line-height | Tracking | Family            |
|-------------|------------|--------|-------------|----------|-------------------|
| h1          | 36.3px    | 700    | 37.4px     | normal   | Charlie Display  |
| h2          | 28.8px    | 700    | 32.9px     | normal   | Charlie Display  |
| h3          | 22.5px    | 700    | 28.6px     | normal   | Charlie Display  |
| Body / p    | 16px      | 400    | 24px       | normal   | Charlie Text     |
| Nav         | 16px      | 400    | 24px       | normal   | Charlie Text     |
| Primary CTA | ~14px     | 700    | —          | normal   | Charlie Text     |

### Spacing & radius tokens

- `--lns-space-xsmall`: `calc(0.5 * 0.5rem)`
- `--thd-space-fixed-sm`: `0.5rem`
- `--thd-space-fixed-xl`: `2rem`
- `--thd-space-fixed-4xl`: `3.5rem`
- Section padding observed: `80px 0`
- `--lns-radius-175`: `calc(1.75 * 0.5rem)`
- `--lns-radius-250`: `calc(2.5 * 0.5rem)`
- `--lns-radius-xlarge`: `calc(3 * 0.5rem)`
- Marketing buttons: `9999px` (full pill)

### Shadows

- `--lns-shadow-small`: `0 calc(0.5 * 0.5rem) calc(1.25 * 0.5rem) hsla(0, 0%, 0%, 0.05)`
- `--lns-shadow-medium`: `0 calc(0.5 * 0.5rem) calc(1.25 * 0.5rem) hsla(0, 0%, 0%, 0.1)`
- `--thd-shadow-nav`: multi-layer soft nav shadow

## 3. Typography in practice

Charlie Display is reserved for headings and carries weight 700 with tight, almost 1:1 line-height on the largest sizes. Charlie Text handles body, navigation, and buttons. Primary CTAs step up to weight 700 while secondary/nav stay at 400.

Live samples:
- Hero h1 (“One video is worth a thousand words”): 36.3px / 700 / Charlie Display / `rgb(16, 18, 20)`
- Body: 16px / 400 / Charlie Text / `rgb(41, 42, 46)`
- Primary button: ~14px / 700 / Charlie Text / white on `#1868DB`

## 4. Layout & density patterns

- Light white canvas with large vertical section padding (80px observed).
- Header is relatively tall.
- Content is mostly full-width with centered hero treatment.
- Density is low-to-medium; generous whitespace around the hero and CTAs.
- Dual-theme tokens exist but the public site stays in light mode.

## 5. Component recipes

### Primary button (“Get Loom for free”)
- Background: `rgb(24, 104, 219)` / `#1868DB`
- Color: `#ffffff`
- Padding: ~14px 21px (lg) or ~7px 14px (md)
- Border-radius: `9999px`
- Font-weight: 700
- Font-size: ~14px
- Border: none

### Secondary / light button
- Background: `rgb(233, 242, 254)`
- Color: near-black
- Same pill radius and similar padding
- Font-weight: 700

### Navigation button / Sign In
- Transparent or very light background
- Pill radius
- Weight 400
- Padding: `4px 16px`

## 6. Interaction & states

- Primary buttons use solid blue fill with white text; no heavy borders.
- Hover/active states exist in tokens (`--lns-themeLight-color-primaryActive`, highlight overlays) but are subtle.
- Focus styles use thicker outlines (`thd-focus-thick`).
- Shadows are soft and low-contrast when present (nav, small elevation).

## 7. Application / feel checklist

- Light white/off-white canvas
- Custom pairing: Charlie Display (headings) + Charlie Text (UI)
- Single confident blue primary (`#1868DB`)
- Full-pill CTAs
- High weight contrast (700 vs 400)
- Soft, low-opacity shadows
- Friendly, approachable, product-focused atmosphere
- Dual-theme token infrastructure under the hood

**Feel summary**: Clean, modern, and approachable. The blue CTA is the clear visual anchor; type does most of the hierarchy work.

## 8. Unique elements & what makes the site distinctive

### Custom type pairing
Loom does not use a public system font or Inter/SF Pro. It pairs **Charlie Display** (headlines) with **Charlie Text** (everything else). This creates a soft, slightly rounded, human feel that is immediately recognizable and less “generic SaaS” than most competitors.

### Product-as-hero treatment
The hero centers on the idea of video itself (“One video is worth a thousand words”) and the page contains multiple embedded video players. The design system is built to showcase the product in motion rather than static screenshots. This is core to Loom’s identity.

### Extreme pill consistency
Almost every interactive element (primary CTAs, secondary buttons, nav items, chips) uses a full `9999px` border-radius. This creates a soft, friendly, almost toy-like quality that matches the “record a quick video” mental model.

### Atlassian-adjacent but independent tokens
The site mixes `--lns-*` (Loom Design System) tokens with `--thd-*` (Atlassian/Team) tokens. This hybrid is unique — Loom inherits some Atlassian infrastructure while maintaining its own color and type language.

### Light-first with dual-theme readiness
While the public marketing site is firmly light, a full set of dark-theme tokens (`--lns-themeDark-*`) exists in production CSS. The system was clearly designed for both contexts even if marketing stays light.

### Soft elevation language
Shadows are extremely light and multi-layered (especially the nav shadow). Elevation is suggested more than stated, keeping the overall feel airy rather than layered or card-heavy.

### Blue as the single accent
Unlike many modern sites that use multiple accent colors or gradients, Loom relies almost entirely on one blue (`#1868DB` and close relatives). The secondary button is simply a light tint of the same blue. This restraint is a defining characteristic.

**Signature combination**: Charlie Display + Charlie Text + full-pill blue CTAs + video-first hero + soft light canvas = Loom’s distinctive personality.  

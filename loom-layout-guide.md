# Loom Design System — Application / Layout Guide  
**How to apply Loom’s visual language to a new website**  
Based on live extraction of loom.com (2026-12-16)

This guide separates **raw tokens** (what Loom uses) from **application rules** (how to use them on a new site). Use it to keep the friendly, light, video-forward feel without copying marketing-specific density.

## 1. Overview & philosophy for new sites

Loom’s system feels approachable, clear, and product-first. When applying it:

- Stay light-first unless you have a strong reason for dark.
- Let type weight and the single blue do most of the hierarchy work.
- Keep interactions soft and pill-shaped.
- Prioritize clarity and speed of understanding over decoration.

**Do not copy**: extremely tight hero line-heights, full-bleed marketing sections, or oversized centered headlines. Adapt density to your content.

## 2. Design tokens (reference)

### Colors
| Role              | Value              | Usage |
|-------------------|--------------------|-------|
| Primary           | `#1868DB`         | Primary buttons, links, key accents |
| Primary hover     | `#1558bc`         | Darker blue for hover/active |
| Heading text      | `#101214`         | Headlines |
| Body text         | `#292a2e`         | Body, UI text |
| Muted text        | `#7d818a`         | Secondary nav, captions |
| Light surface     | `#f0f1f2`         | Cards, secondary backgrounds |
| Secondary button  | `#e9f2fe`         | Light blue tint buttons |
| White             | `#ffffff`         | Canvas, text on primary |

### Typography
- **Headings**: `"Charlie Display", sans-serif` — weight 700
- **Body / UI**: `"Charlie Text", sans-serif` — weight 400 (700 for primary CTAs)
- Base: 16px / 24px

### Radius
- Buttons, chips, nav items: `9999px` (full pill)
- Cards / containers: `12px`–`16px` (or use `--lns-radius-xlarge` ≈ 24px if you want larger)

### Spacing scale (recommended application)
| Token     | Value   | Use |
|-----------|---------|-----|
| xs        | 4px    | Tight gaps |
| sm        | 8px    | Icon gaps, small padding |
| md        | 16px   | Default padding |
| lg        | 24px   | Card padding |
| xl        | 32px   | Section gaps |
| 2xl       | 48px   | Large section padding |
| 3xl       | 64px   | Hero vertical padding |
| 4xl       | 80px   | Major section padding (Loom marketing uses this) |

## 3. Typography in practice (application)

| Style          | Size   | Weight | Line-height | Family            | Tracking | Use case |
|----------------|--------|--------|-------------|-------------------|----------|----------|
| Display        | 48–56px| 700    | 1.05–1.1   | Charlie Display  | -0.02em | Hero headlines |
| H1             | 36–40px| 700    | 1.1        | Charlie Display  | normal   | Page titles |
| H2             | 28–32px| 700    | 1.15       | Charlie Display  | normal   | Section heads |
| H3             | 22–24px| 700    | 1.25       | Charlie Display  | normal   | Subheads |
| Body Large     | 18px   | 400    | 1.5        | Charlie Text     | normal   | Lead paragraphs |
| Body           | 16px   | 400    | 1.5        | Charlie Text     | normal   | Default text |
| Small          | 14px   | 400    | 1.4        | Charlie Text     | normal   | Captions, meta |
| Button         | 14–16px| 700    | 1          | Charlie Text     | normal   | Primary CTAs |

**Rule**: Only primary actions use weight 700 in Charlie Text. Everything else stays 400.

## 4. Layout & density patterns

### Content width
- Max content width: 1120–1200px
- Side padding: 24px (mobile) → 48px (desktop)
- Center content; avoid full-bleed text

### Section rhythm
- Hero: 80–120px vertical padding
- Standard sections: 64–80px vertical padding
- Tight sections (features, lists): 48px
- Gap between sections: 0 (use padding instead)

### Grid
- 12-column grid
- Gutter: 24px
- Card grids: 2 or 3 columns on desktop, 1 on mobile

### Density
- Marketing-style pages: low density (Loom’s 80px sections)
- Product/app pages: medium density (48–64px sections)
- Never go tighter than 16px internal padding on interactive elements

## 5. Component recipes

### Primary button
```
background: #1868DB;
color: #ffffff;
padding: 12px 24px;
border-radius: 9999px;
font-family: "Charlie Text";
font-weight: 700;
font-size: 15px;
border: none;
```
Hover: background `#1558bc`

### Secondary button
```
background: #e9f2fe;
color: #101214;
padding: 12px 24px;
border-radius: 9999px;
font-weight: 700;
```

### Ghost / nav button
```
background: transparent;
color: #292a2e;
padding: 8px 16px;
border-radius: 9999px;
font-weight: 400;
```

### Card
```
background: #ffffff;
border-radius: 16px;
padding: 24px;
box-shadow: 0 4px 12px hsla(0,0%,0%,0.05);
```
Optional light border: `1px solid #f0f1f2`

### Input
```
border: 1px solid #d0d3d8;
border-radius: 9999px; /* or 12px if you prefer less pill-like */
padding: 12px 16px;
font-family: "Charlie Text";
```
Focus: border-color `#1868DB`

## 6. Interaction & states

- **Hover**: darken primary blue; lighten secondary backgrounds slightly
- **Active**: use `#1558bc` or a 10% darker shade
- **Focus**: 2–3px outline in `#1868DB` at 40% opacity (or thicker ring)
- **Disabled**: reduce opacity to 40%, no pointer events
- Keep all transitions 150–200ms ease

## 7. Application / feel checklist

- [ ] Light white/off-white background
- [ ] Charlie Display only on headings (700)
- [ ] Charlie Text everywhere else
- [ ] Primary actions are solid `#1868DB` pills with white text + weight 700
- [ ] Secondary actions are light blue pills
- [ ] Full pill radius on all buttons and chips
- [ ] Soft, low-opacity shadows only
- [ ] Generous vertical padding (especially hero)
- [ ] Single blue accent — no extra accent colors
- [ ] Clear hierarchy through type size + weight, not color

## 8. Unique Loom qualities to preserve

- Custom Charlie type pairing (do not substitute Inter or system fonts if you want the feel)
- Single confident blue as the only accent
- Extremely consistent pill shapes
- Soft, almost invisible elevation
- Friendly, non-corporate tone in spacing and type

## 9. What to adapt for a new website

| Loom marketing                     | Recommended for new site          |
|------------------------------------|-----------------------------------|
| 36px hero with 1.03 line-height   | 48–56px with 1.1 line-height     |
| 80px+ section padding everywhere  | 64px standard, 80px only for hero|
| Full-width centered everything    | Constrained content width        |
| Video-first hero                  | Use only if your product is video|
| Very large pill CTAs              | Keep pill, reduce padding slightly if density is higher |

---

**Quick start CSS variables** (paste into your site):

```css
:root {
  --color-primary: #1868DB;
  --color-primary-hover: #1558bc;
  --color-text-heading: #101214;
  --color-text-body: #292a2e;
  --color-text-muted: #7d818a;
  --color-surface: #f0f1f2;
  --color-secondary-btn: #e9f2fe;
  --font-display: "Charlie Display", sans-serif;
  --font-body: "Charlie Text", sans-serif;
  --radius-pill: 9999px;
  --radius-card: 16px;
  --space-section: 80px;
  --space-section-tight: 48px;
}
```

Use this guide as the source of truth when building new pages so the Loom language stays consistent without becoming a direct clone.  

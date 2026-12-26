# DESIGN.md — My Assessment Performance (MAP)

Direction reference for all UI work in `MAP/`. Keep new screens and edits aligned with these decisions.

## Design Read & Dials
Reading this as: internal basketball athlete-tracking dashboard for coaches, admins, teachers, and players, in a dark maroon-and-gold athletic aesthetic.
- **Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 1`
- **ENERGY 2:** confident sports identity without loud neon or decorative glow everywhere.
- **RHYTHM 2:** consistent functional structure across screens, with visual breaks between data summaries, filters, and detail views.
- **MOTION 1:** crisp hover/focus states and lightweight transitions only. Avoid animating layout properties (`width`, `height`) on persistent shells that wrap heavy data views.

## Core Palette (`@theme` in `app/styles/base.css`)
- **Background:** `#1B070B` (`--color-map-bg`)
- **Surface:** `#2A0B12` (`--color-map-surface`)
- **Card:** `#38101A` (`--color-map-card`)
- **Primary Core:** Maroon `#5C1120` / `#8C162A` / `#B82538`
- **Single Accent:** Gold `#F5C518` (`--color-map-gold`)
- **Foreground:** Cream `#FAF0E6` (`--color-map-cream`), secondary `#EAD7CE` / `#D4B4B9`
- **Semantic Status Only:** Green `#2ECC71` (good/present/saved), Amber `#F59E0B` (warning/sick/excused), Red `#E8445A` / `#FCA5A5` (absent/error/destructive).

Rules:
- Keep grade or category strips inside the maroon/gold/cream family. Do not use rainbow gradients or unrelated neon colors.
- Do not use gradient text for view headings. Use solid `#FAF0E6` or `#F5C518`.
- Avoid `backdrop-blur` on persistent chrome (`#topbar`) over heavy tables or card grids.

## Typography
- **Display / Headings:** `Barlow Condensed` (`--font-display`) and `Bebas Neue` (`--font-bebas`) for athletic scoreboard legibility.
- **Body / Controls:** `Inter` (`--font-sans`).
- **Numbers:** use `tabular-nums` in tables, percentages, and stat rows so columns align cleanly.
- **Tracking:** keep uppercase label tracking restrained (`0.8px` to `1.6px`), not `3px+` across every element.

## Icons & Visual Elements
- **No decorative emoji in UI** (no Unicode emojis in titles, tabs, buttons, dropdown options, or badges).
- Use thin inline SVG icons (`strokeWidth="2"`, `aria-hidden="true"`) when an icon genuinely helps scanning an action (calendar, edit, delete, close, lock, save, preview). When the label alone is clear, omit the icon.
- Keep icon-only buttons accessible with `aria-label`.

## Language, Copy & Empty States
- **UI language:** English across all labels, buttons, filters, dropdown placeholders, toasts, validation messages, and empty states.
- **No em dashes (`—`)** in UI copy. Use commas, colons, periods, or parentheses.
- **Empty states:** always explain *why* it is empty and what the user can do next (e.g., `"No training sessions yet. Click + Session to add one."`).
- **Real data only:** never display invented metrics, fake activity feeds, or fabricated trends.

## Performance & Layout Rules
- Do not animate `width` on `#sidebar` (use `transition-transform` so mobile still slides smoothly while desktop avoids repeated full-page reflows).
- Keep `content-visibility: auto` on repeating heavy card grids (`.pcard`).
- Debounce responsive `Chart.js` canvases (`resizeDelay: 120`) and load CDN `Chart.js` with `defer` (guarding `Chart.defaults` in `public/js/core/config.js`).

# Accessibility

Target: WCAG 2.2 level AA. The dashboard is dense, but every value must be readable,
reachable by keyboard and understandable without colour.

## Colour and contrast

- Text tokens on cards (`#141416`): `text-1` 16.7:1, `text-2` 7.2:1, `text-3` 5.5:1.
  Data colours used as text: water 10.2, ok 12.2, ai 6.2, warn 8.6, crit 4.9, rain 5.0.
  All of these meet AA for normal text.
- `text-4` (`#71717A`, 3.8:1) and `data-off` (`#52525B`) are used only for non-text marks.
- **Status is never colour alone.** `StatusLabel` pairs an icon *shape* with a word.
  Heatmap states use distinct shapes (dot, square, hatching, wedge, underline).
  Line series carry legends, and dashed lines mark forecasts.
- Focus rings use `outline` (not box-shadow), so they remain visible in forced-colours mode.

## Keyboard

- A **skip link** ("Skip to content") is the first tab stop and moves focus to `<main>`.
- `/` focuses search. Arrow keys move through results, Enter opens one, Escape closes.
- **Segmented controls** are ARIA radio groups with one tab stop and arrow keys to change the
  selection.
- **Popovers and menus** (health, weather, notifications, language, widget actions) open with
  Enter or Space and close with Escape. Focus returns to the trigger.
- The **mobile drawer** is a modal dialog with a focus trap. Escape or the backdrop closes it.
- The **irrigation heatmap** grid is focusable. Arrow keys move the active cell, its value is
  announced through a live region, and Enter drills into the day.
- **Tables** use real `<table>`, `<th scope="col">` and clickable rows backed by real buttons
  or links.
- Focus is always visible: a 2px `data-water` outline with an offset, never removed.

## Screen readers

- Landmarks: a labelled `<aside>` for the sidebar, a labelled `<nav>` for the bottom nav, `<header>` and `<main id="main">`.
  Each card is a `<section aria-labelledby>` pointing at its title.
- **Charts.** Every chart SVG has `role="img"` (the heatmap uses `role="grid"`) and an `aria-label`. Sparklines without a label are `aria-hidden`. `ChartFrame` adds a text
  summary (`aria-describedby`) and a **table view** toggle with the exact data.
- Status words, units and sources are real text, not images. Decorative icons are
  `aria-hidden`.
- Loading skeletons are a `role="status"` region with a visually hidden "Loading…" text. Error states use `role="alert"` with a retry button.
- `<html lang>` follows the selected language (`en` / `kk`), so Kazakh text is pronounced
  correctly.

## Motion

All transitions are 120–220ms state changes. `prefers-reduced-motion: reduce` disables
them. There is no autoplaying or continuous animation.

## Touch and responsive

- Tested at 1920, 1440, 1280, 768, 390 and 320px with no horizontal page scrolling.
  Wide tables scroll inside their card or become stacked lists.
- Bottom-nav targets are 56px tall. The header menu button is 36×36px. Header controls,
  inputs and selects are 32px tall, and compact range toggles are 24–28px. All meet WCAG 2.2 target size (24px) but are below the 44px phone guideline, so the main phone actions sit in the bottom nav.

## Forms

Every select and input has a programmatic label (visible or `sr-only`).
Radio groups have `aria-label`. Buttons with icons only have `aria-label` and `title`.

## Verification performed

- Automated browser runs (Playwright, Chromium) over all 14 routes at six widths in
  English and Kazakh. Each run checks for page-level horizontal overflow and console errors.
- Scripted interaction checks: keyboard skip link, segmented arrow keys, search shortcut,
  drawer focus/Escape, touch target heights.
- Contrast ratios computed from the token values (table above).

## Known gaps

- No automated axe-core audit in CI yet.
- No manual testing with NVDA, JAWS or VoiceOver yet.
- Heatmap cells at 320px are 6–8px, which is below touch-target size. On phones use the
  day drill-down list or the table view instead.

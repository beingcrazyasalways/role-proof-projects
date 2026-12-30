# Design System Lab, UI/UX Demo

A design system you can operate, not just look at. Single static HTML file, no build step, no backend. Open `index.html` in any browser.

Honesty note: this is a static demo. Sample projects and table rows are seeded demo data and labelled as such in the page. Nothing is sent to a server. Token choices are saved only in the visitor browser (localStorage).

## What works (feature list)

1. Sidebar navigation with five sections: Overview, Components, Tokens, Accessibility, Export. Collapses to a top grid on phones.
2. Component gallery with nine families: buttons (primary, secondary, soft, danger, disabled), cards, inputs, badges, alerts, a native modal dialog, an arrow-key tablist, a filterable table, and a validated form.
3. Empty states: table filter with no matches, and a no-notifications pattern, each with a clear next step.
4. Live design tokens: accent, background, surface and ink colour pickers, plus radius, spacing and base text size sliders. Every component updates in the same frame.
5. Five one-tap presets (Editorial red, Ocean calm, Forest, Sharp mono, Soft plum), a surprise accent picker, and reset to defaults.
6. Live swatches with automatically chosen readable text colour on each swatch.
7. Accessibility audit panel with ten checks computed live: body, card, muted, accent and on-accent contrast ratios using the WCAG relative luminance formula, measured 44px touch targets from real page elements, focus ring, reduced motion, adjustable text size, and status not being colour alone.
8. Dark mode, high contrast text, reduced motion (also respects the operating system preference) and text size controls, all wired to the same tokens.
9. Token export as CSS variables or JSON, with copy to clipboard and file download (tokens.css / tokens.json).
10. Keyboard shortcuts: 1 to 5 switch sections, D dark mode, R reduce motion, ? opens the shortcut list, Esc closes the modal. Shortcuts pause while typing.
11. Toast feedback with a live region, skip link, visible focus rings, and phone responsive layout throughout.

## Try this in 30 seconds

1. Tokens: drag the radius slider and watch cards, buttons, inputs and the modal reshape together.
2. Pick a pale accent colour, then open Accessibility. The audit fails that pair honestly and shows the exact ratio.
3. Export: copy the CSS. That file is the real output a developer pastes into a product.

## Why it matters

A product built on tokens changes theme, density or brand in one place instead of fifty screens. The audit reading the same tokens, and failing honestly when a colour choice is weak, is how a production design system should behave.

# Visual reference breakdown (from the attached mockup)

Three screens, light grey studio backdrop, phone frames with thin dark bezels.

## Screen 1 - Dark bento dashboard
- Canvas: near-black `#0A0A0A` with a faint dot-grid texture.
- Header: stacked two-line "My / Notes", white, ~40px, 600, tight leading. Right: 44px rounded-square dark button with a 2x2 four-dot grid icon.
- Filter pills: `All` active (white 1.5px border, white text, small dark count badge "20"), `Important` and `To-do` inactive (1px `#2C2C2E`, muted `#8E8E93`), horizontal scroll.
- Bento grid, 2 columns, ~13px gutters:
  - Terracotta checklist card `#E67550`: "Plan for The Day" 18px 600, heart outline top-right; circular checkbox rows - `Buy food` checked (dark fill + strikethrough), `Gym`, `Invest` unchecked (dark ring).
  - Solar-yellow image card `#F8D856`: "Image Notes", "Edited 2m ago" muted `#5E5118`, portrait photo anchored to the bottom edge, heart top-right.
  - Full-width cream collection card `#F5EED8`: circular emoji avatar "🤔", micro-label "5 Notes", bold "My Lectures", heart right.
  - Partially visible cards below: sage `#B8E068` "List of ...", sky `#9EC5E5` "Image".
- Floating dock: black pill, glassy, centered near the bottom; left solid black 56px circle with white `+`, right translucent dark 56px circle with white mic.

## Screen 2 - Cream collaborative editor
- Sheet: warm cream `#F5EED8`, full-bleed, large top corners.
- Top bar: circular warm-beige back button (`<`); right side "Shared to" label, overlapping 32px avatar circles with cream ring, circular share/upload icon.
- Title: "Design Sprint Lecture", ~38px, 400-500, line-height 1.1, -0.02em. A circular avatar photo overlaps the title at the line break.
- Body: dark paragraph text 15-16px/1.55. "Design Sprint Phases:" in 600.
- Placeholder line: "Tap here to continue" with a small arrow before it.
- Freehand sketch block: handwritten "Empathize" with an arrow and a heart doodle.
- Inline tool pill: black `+` circle, then camera, pen, and list icons in a light translucent pill.

## Screen 3 - Selection + formatting
- Cream canvas with the surrounding content blurred behind a soft veil.
- Selection: text wrapped in bright yellow marker highlight `#FDE047`.
- Floating toolbar above the selection: three circular translucent buttons - scissors, copy, clipboard.
- Bottom dark format bar `#141414`, 24px top radius: `Aa`, circular colour swatch (yellow ring), alignment icon, and size chips `14 16 18` (16 active as a white pill).
- Below it a dark QWERTY keyboard (`#141414` surface, `#262626` keycaps).

## Exact tokens
See `SPEC.md` section 1A for all hex values, type sizes, and radii - match them exactly.

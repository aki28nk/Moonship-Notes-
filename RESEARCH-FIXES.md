# RESEARCH-FIXES.md - research for issue list #13

Scope: #13 (logo), #35/#40/#41/#44 (brush engine + pressure), #18/#20 (image fit + crop),
#46 (PDF/paged export), #16/#17 (haptics), #34 (glass), #38 (references).
Stack: Next 15 / React 19 web UI inside Capacitor 6 Android WebView. No drawing libs installed.

Effort key: S = under half a day, M = 1-2 days, L = needs a design/dev decision first.

---

## 13. Logo - moon crater surface with an "m" [M+L]

Goal: simple, unique, legible at 24px (status bar) and at 432px (splash).

**Concept A - "crater m" (recommended).** Filled moon disc; the `m` is cut out of it in
negative space as two arches; one small crater ellipse sits in the middle valley and one on
each shoulder. Reads as a moon at small sizes, as an `m` when larger.
**Concept B - "rim m".** Single monoline `m` whose strokes double as crater rims; one yellow
dot as the moon. Lighter, more editorial.
**Concept C - wordmark.** Lowercase "moonship" where the two `o`s are moon phases.
Avoid: gradients, thin strokes (disappear at 24px), detail inside the craters.

Build rules:
- One path, `fill="currentColor"`, on a 64x64 viewBox, optical margin ~4px.
- Adaptive icon: 108x108dp canvas, content inside the 66dp safe circle; background `#0A0A0A`,
  foreground cream `#F4ECD8`, single accent dot `#F5C542` (matches the existing palette).
- Test at 24, 48, 96px in one column - if it mushy-fies at 24, remove a crater, not the `m`.
- Deliver as `ic_launcher_foreground.xml` vector + regenerated PNG mipmaps (Max already has
  the regeneration flow) + `/public/logo.svg` for the web header.
- Splash: icon at 30% width, dark background, no text.

## 35 / 40 / 41 / 44 - Sketching on the page, brush tips, size picker, pressure [M/L]

**Engine choice: stamp/outline hybrid, no heavy library.**
- Capture with Pointer Events on the canvas: `pointerdown/move/up`, `setPointerCapture`,
  `touch-action: none` on the canvas, and read `event.getCoalescedEvents()` inside
  `pointermove` so fast strokes don't lose points (Android WebView delivers 60-120Hz).
- Point model: `{ x, y, pressure, t }`. Smooth with an exponential moving average
  (alpha ~0.4) before rendering; keep raw points for replay.
- Outline brushes (pen, marker): build a variable-width outline from points with
  [perfect-freehand](https://github.com/steveruizok/perfect-freehand)
  `getStroke(points, { size, thinning, smoothing: 0.5, streamline: 0.5, easing })`,
  render as one filled `Path2D`. Cheap, looks pro, handles pressure via `thinning`.
- Textured tips (pencil grain, spray, brush bristles): stamp an offscreen tip canvas along
  the path at spacing = tipSize * 0.15, jitter rotation +/-15deg and pressure-scaled alpha.
  Pre-render each tip once per size bucket, not per stamp.
- Layers: one live `<canvas>` for the stroke in progress, commit into a second bitmap canvas
  on `pointerup`. Clears the redraw cost during the stroke.
- Size picker (#41): custom control, not a slider - horizontal chip strip with px labels,
  snap points, `scroll-snap-type: x mandatory`, blurred backdrop, knob drawn as a 3D capsule
  (two-stop gradient + inner shadow), themed from the note page colour via CSS vars.

**Pressure (#44):** Android WebView exposes `event.pressure` for touch/pen, but many phones
report a constant 0.5 or 0. Detect: sample the first ~20 points; if variance < 0.02, fall
back to velocity-based width `w = base * (1 - clamp(speed / vMax) * 0.5)`. Real stylus
pressure works out of the box on the S Pen class of devices. Don't claim pressure support
until this detection exists - otherwise every stroke is flat.

**Persistence:** strokes stored as JSON per block `{ points, tip, size, color, opacity }`,
re-rendered on load; export flattens to PNG. Cap points per stroke (e.g. 4k) and merge
consecutive near-identical points to keep note size sane.

## 18 / 20 - Image notes: full photo + in-app crop [M]

- #18 is a CSS bug, not a feature: use `object-fit: contain` (or intrinsic aspect with
  `max-height`) for the full-photo view, `cover` only for card thumbnails. Check the card
  mini-menu cutout (#4) separately - it should use the same cropped square as the card.
- #20 crop: [react-easy-crop](https://github.com/ValentinH/react-easy-crop) - touch-friendly,
  zoom + pan, aspect presets (free, 1:1, 4:3, 16:9, note card), small. Output via a canvas
  crop with `imageSmoothingQuality: "high"`, max side 2048px, encode JPEG 0.85 (webp is
  slower to encode on low-end phones for little gain).
- EXIF: decode with `createImageBitmap(blob, { imageOrientation: "from-image" })` so
  sideways phone photos don't come out rotated; fall back to a manual EXIF read if the
  WebView version lacks it.
- Keep the original blob; store the crop rect, not just the cropped result, so it's re-editable.

## 46 - Export as uneditable PDF or paged images [U+M]

Two honest paths:
1. **Paged images (recommended for v1).** Render each page of the note to a canvas
   (existing DOM -> `html2canvas` at 2x devicePixelRatio), then share or save via
   `@capacitor/filesystem` + `@capacitor/share`. Uneditable by definition, no PDF deps,
   works offline. Zip with `jszip` if multi-page.
2. **Real PDF.** Same canvas pages, embedded with [pdf-lib](https://pdf-lib.js.org)
   (`A4` or note page size, one `embedJpg` per page) - text becomes vector-less images,
   which is exactly the "uneditable" requirement; keep file size in check at 2x, JPEG q0.8.
   jsPDF does the same job with less control; prefer pdf-lib.
Pitfall: `html2canvas` drops `backdrop-filter` and some CSS gradients - render the export
against a flat note-page colour, not the glass chrome. Test a note with images + sketches.

## 16 / 17 - Haptics on everything + toggle [U]

Use [@capacitor/haptics](https://capacitorjs.com/docs/apis/haptics) (Android: Impact Light/Medium/Heavy,
Notification Success/Warning/Error, and `selectionStart/Changed/End`).
Mapping: tap = Light, long-press/delete = Warning, undo/restore = Success, AI failure = Error,
brush-size snap / tab switch = SelectionChanged. Central `haptic(kind)` helper that reads the
setting; one toggle row in Settings persisted with the rest. Respect the toggle in every call
site (grep, don't trust memory). Android also needs `VIBRATE` permission (the plugin adds it).

## 34 - Glass / frosted elements [M]

```css
.glass {
  background: color-mix(in srgb, var(--surface) 55%, transparent);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  backdrop-filter: blur(18px) saturate(140%);
  border: 1px solid color-mix(in srgb, white 12%, transparent);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.12), 0 8px 24px rgba(0,0,0,.25);
}
```
Plus a 2-3% noise overlay (tiny base64 PNG) so it doesn't look like flat translucency.
Use on: sheets, the mini menu, the snackbar, the editor header only.
**Caveat:** `backdrop-filter` is the most expensive thing you can put on an Android WebView;
it re-blurs every frame when the layer moves. Never animate a glass element's position or
size - animate opacity/scale on a cheap layer, or drop the blur while animating. Provide
`@supports not (backdrop-filter: blur(1px))` fallback to an opaque surface, and test on a
low-end device before shipping. Verify WebView support on the target Android version.

## 38 - References used

- perfect-freehand (variable-width strokes from pressure): https://github.com/steveruizok/perfect-freehand
- Pointer Events (pressure, coalesced events): https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent
- `touch-action` for canvas drawing: https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action
- react-easy-crop: https://github.com/ValentinH/react-easy-crop
- pdf-lib: https://pdf-lib.js.org
- html2canvas: https://html2canvas.hertzen.com
- Capacitor Haptics: https://capacitorjs.com/docs/apis/haptics
- CSS `backdrop-filter`: https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter
- Material Design 3 motion/easing (for #22/#23/#24): https://m3.material.io/styles/motion

## Suggested order

1. #18 `object-fit` fix (S, immediate win) · 2. Logo concept A vectors (M) · 3. Glass recipe on
sheets/menu (M) · 4. Haptics helper + toggle (S/M) · 5. Image crop (M) · 6. PDF export via
paged images (M) · 7. Brush engine + pressure detection + size picker (L, the big one).

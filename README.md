# RONIN — Creative & Digital Studio (concept landing)

Concept landing page for **RONIN**, an independent creative & digital studio from Tokyo.
Designed in Figma, built as a static site: plain HTML + CSS + JS, no build step.

## Features
- **Exact 1920 desktop layout**: from 1200px up the page is a proportional canvas (1rem = 10px at 1920px), so the layout matches the Figma frame 1:1 at any desktop width.
- **Fluid tablet & mobile layouts**: below 1200px sections reflow into a responsive layout with no horizontal overflow.
- **Preloader**: 浪人 brush kanji, real asset loading counter, katana slash that cuts the screen open.
- **WebGL2 sakura petals**: instanced petals tumbling in 3D that react to the cursor (wind and repel) and to scroll velocity.
- **GSAP + ScrollTrigger + Lenis motion**: smooth scroll, masked line reveals, clip-path image reveals, parallax, swaying sakura branches, velocity-driven marquee, counters, process timeline, magnetic buttons, custom cursor and interactive services list with a polaroid preview.
- Respects `prefers-reduced-motion`.

## Fonts
Headings use **Druk Wide Bold** when it is installed locally (commercial font, not shipped).
Otherwise the self-hosted **Zalando Sans Expanded Black** is used, with tuned tracking.
To ship Druk Wide, add the licensed `.woff2` to `assets/fonts/` and a matching `@font-face` rule in `assets/css/fonts.css`.
Body text uses Inter; kanji use Yuji Boku and Noto Sans JP (subsets only).

## Run locally
```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Structure
```
index.html
assets/css/  fonts.css, style.css
assets/js/   main.js (motion), petals.js (WebGL), vendor/ (gsap, ScrollTrigger, lenis)
assets/img/  WebP artwork exported from Figma
assets/fonts/ self-hosted woff2 subsets
```

# RachnaSutra AI - logo and brand specification (v1.0)

**Repo / product:** shahvatsalofficial/rachnasutra (RachnaSutra AI). Files: Google Drive, Work / Open-Source / RachnaSutra AI (svg, png, jpeg, ico, brand-kit.html). Task: T12 in the ClickUp task pack.

## Concept
Rachna = composition, structure. Sutra = thread, and also a short rule. The mark is a rounded screen frame with a **stitched (dashed) seam**, like a sewn label, holding an **R drawn as one continuous line**. The leg of the R is a **sand-coloured thread** that unspools in a soft S-curve and ends in a **bead**. It reads at 16 px, feels friendly and precise, and keeps the rust brand colour already used in the reports. No tick marks, magnifiers, rulers or robot clichés.

## Files (all SVG sources have text converted to outlines; no font needed)
| File | Use |
|---|---|
| logo-mark.svg | Full-colour mark (gradient Rust to Ember, white R, Sand thread) |
| logo-mark-on-dark.svg | Inverted mark for dark backgrounds (Sand to Glow square, dark R, Rust thread) |
| logo-mark-mono.svg | One colour via currentColor (print, stamps) |
| logo-mark-white.svg | White knock-out mark for Rust or photo backgrounds |
| logo-horizontal-light.svg / -dark.svg / -white.svg | Mark + wordmark lockups |
| favicon.svg, favicon.ico (16/32/48), apple-touch-icon-180.png | Small sizes: heavier strokes, no stitches or bead |
| icon-maskable.svg, icon-192.png, icon-512-maskable.png | PWA and Android (content inside the 80 percent safe zone) |
| social-card.svg / .png / .jpg 1200x630, github-social-preview 1280x640 | Open Graph, Twitter, GitHub |
| png/ and jpeg/ | Transparent PNG marks at 256, 512, 1024; lockups at 600 and 1200; JPEG on Paper, white, Deep, Rust |

## Colours (same tokens as the report themes)
| Name | Hex | Use | Contrast |
|---|---|---|---|
| Rachna Rust | #8A3B12 | Primary; links and buttons on light | 7.42:1 on Paper; white on Rust 7.73:1 |
| Thread Ember | #C2571A | Gradient end; large graphics only | 4.49:1 on white (graphics, not body text) |
| Sutra Sand | #F6C9A8 | Thread accent; light mark on dark | 12.31:1 on Deep |
| Glow | #F0A070 | Accent text on dark | 8.87:1 on Deep |
| Ink | #1D1B19 | Text on light | 16.46:1 on Paper |
| Paper | #FBFAF8 | Light background | |
| Deep | #141210 | Dark background, Mix hero, code panels | |
| Fog | #F2EEE8 | Text on dark | 16.17:1 on Deep |
Mark gradient: 135 degrees, #8A3B12 to #C2571A. Never use Rust text on Deep (2.42:1); use Glow. Severity colours (critical, high, medium, low, info) are separate and never used for the logo.

## Wordmark
"Rachna" Inter Bold 700 in Ink (light) or Fog (dark); "Sutra" Inter Regular 400 in Rust (light) or Glow (dark); tracking -0.6 at 34 px; all white for the white lockup. One word, capital R and S. In text write "RachnaSutra AI", never "Rachnasutra" or "RACHNASUTRA".

## Themes: Auto, Light, Dark, Mix
Auto follows the device. Light = Paper background, Ink text, Rust accents. Dark = Deep background, Fog text, Glow accents. **Mix** = dark header, summary and code panels (Deep) over a light Paper reading area. Use the light logo on Light and Mix content and the dark logo on Dark and on the Mix header. The choice is remembered on the device.

## Usage rules
- Clear space: one quarter of the mark height on every side. Minimum: mark 16 px (favicon version below 24 px), horizontal logo 96 px wide.
- Allowed backgrounds: Paper, white, Ink, Deep, Rust (white version). Not on busy photos or on red or orange.
- Do not rotate, stretch, outline, add shadows, recolour, change the R, stitches, thread or bead, or put text inside the frame.
- Alt text: "RachnaSutra AI"; empty alt when the name is written next to it.

## Apply it (acceptance)
1. README header: `<picture>` with light and dark horizontal logos.
2. GitHub Pages: inline SVG header logo that follows the theme, favicon set, Open Graph card, a /brand page with downloads, colours and rules, theme switch (Auto, Light, Dark, Mix), mobile-first.
3. HTML reports: logo in the top bar, favicon as a data URI, four themes, one-colour logo in print.
4. CLI: plain-text banner on --version (honours NO_COLOR).
5. npm page, GitHub social preview, VS Code extension icon, GitHub Action branding.
6. shahvatsal.com/open-source/rachnasutra uses the same files.
7. Checks: crisp at 16, 32, 64, 256 px; right on light, dark and mix; colour-blind simulation; SVG valid, no external references, no scripts.
Licence: project licence (Apache-2.0). Forks should use their own name and logo.

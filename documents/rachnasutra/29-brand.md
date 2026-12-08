# Brand

The logo is a rounded screen with a stitched seam, an R drawn as one line, and a sand thread that ends in a bead. These files are the v2 brand. Do not redraw them.

## Where each file goes

| File | Use |
|---|---|
| [Mark](../../assets/logo.svg) | Light header, and the small mark next to the name |
| [Dark mark](../../assets/logo-mark-on-dark.svg) | Dark header and the Mix header |
| [Light lockup](../../assets/logo-horizontal-light.svg) | README and other light pages |
| [Dark lockup](../../assets/logo-horizontal-dark.svg) | README and other dark pages |
| [One colour](../../assets/logo-mark-mono.svg) | Print. It uses the text colour |
| [Favicon](../../assets/favicon.svg) | Browser tab. Heavier strokes, no stitches or bead |
| [Apple touch icon](../../assets/apple-touch-icon.png) | Home screen |
| [Maskable icon](../../assets/icon-512-maskable.png) | Android and PWA |
| [Social card](../../assets/social-card.png) | Link previews, 1200 by 630 |
| [GitHub social image](../../assets/social-preview.png) | GitHub preview, 1280 by 640 |

The full rules, colours and clear-space notes are in the [brand spec](../../docs/brand/brand-spec.md).

## Rules

- Light pages use the light lockup. Dark pages use the dark lockup. Mix uses the dark mark on the dark header and the light page below it. The docs theme button cycles Light, Dark, Mix.
- A simulation of protanopia, deuteranopia and tritanopia (Machado 2009) keeps white on Rust, Sand on Deep, and Glow on Deep above 4.5:1. Normal-vision ratios are 7.73, 12.31 and 8.87. The test is `test/brand.test.mjs`.
- Leave clear space of one quarter of the mark height on every side.
- Do not rotate, stretch, recolour, add a shadow, or change the R, the stitches, the thread or the bead.
- Alt text is "RachnaSutra AI". Leave the alt empty when the name is already written next to the mark.
- Forks use their own name and their own logo.

# YLMB-100 Interactive Trifold Invitation

A responsive static-site recreation of the supplied two-sided A4 landscape invitation.

## Physical panel layout

The supplied PDF is two pages in A4 landscape (297 × 210 mm). Each side is divided into three equal vertical panels, each 99 × 210 mm:

- Outside (PDF page 1): **5 | 6 | 1** from left to right. Panel **1**, at the right edge, is the front cover; panel **6**, at the centre, is the back cover.
- Inside (PDF page 2): **2 | 3 | 4** from left to right. Panel **2** is the reverse of front cover **1**.

`Invitation.pdf` is the artwork source. PDF.js renders each complete PDF side as one continuous image, and the fold faces reveal aligned regions of that image. The fold joints do not add borders or gaps.

## Interactive fold sequence

1. **Closed:** show only front cover **1**.
2. **First opening:** open the front flap to reveal **2 | 5**.
3. **Fully opened:** open the second fold to reveal **2 | 3 | 4**.
4. **Closing:** fold the centre flap back, fold the front cover shut, then automatically turn over to show only back cover **6**.

This is a physical trifold sequence, not a conventional sequential page-turn book. CSS 3D transforms animate the two hinged folds.

## Replace the artwork

The app loads `Invitation.pdf` from the repository root automatically. A replacement two-page PDF can also be selected with the **Choose Invitation PDF** control. PDF.js renders the complete pages locally in the browser; there is no upload endpoint or server-side processing.

Expected PDF order: outside **5 | 6 | 1** on page 1, inside **2 | 3 | 4** on page 2.

## Run locally

Run a local web server in this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. A local server is needed for the PDF.js worker if you use the PDF replacement option. The bundled WebP artwork works without a runtime PDF file.

## Publish with GitHub Pages

The repository is a plain static site. To publish it, open **Settings → Pages** in this repository, choose **Deploy from a branch**, select **main** and **/(root)**, then save. GitHub Pages will publish `index.html` and the `assets/` folder without a build step.

## Controls

- **Open invitation:** reveal panels 2 | 5.
- **Unfold completely:** reveal panels 2 | 3 | 4.
- **Back:** reverse one fold.
- **Turn over:** inspect panel 6 while closed.
- Keyboard: left arrow back, right arrow or Enter forward, R reset.
- Optional synthesized fold sound can be enabled at the top right.

No framework, build step, or third-party flipbook library is required. PDF.js is loaded from cdnjs to render the source invitation PDF.

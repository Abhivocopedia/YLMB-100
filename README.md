# YLMB-100 Interactive Trifold Invitation

A responsive static-site recreation of the supplied two-sided A4 landscape invitation.

## Physical panel layout

The supplied PDF is two pages in A4 landscape (297 × 210 mm). Each side is divided into three equal vertical panels, each 99 × 210 mm:

- Outside (PDF page 1): **1 | 5 | 6** from left to right.
- Inside (PDF page 2): **2 | 3 | 4** from left to right.

The six panel faces are bundled as optimized WebP images in `assets/`, so the invitation opens immediately without requiring the PDF at runtime.

## Interactive fold sequence

1. **Closed:** front cover **1**. Use **Turn over** to inspect back cover **6**.
2. **First opening:** the front flap swings left, revealing **2 | 5**.
3. **Fully opened:** the centre flap swings right, revealing **2 | 3 | 4**.

This is a physical trifold sequence, not a conventional sequential page-turn book. CSS 3D transforms animate the two hinged folds.

## Replace the artwork

The app also supports loading a two-page PDF from the on-screen **Choose Invitation PDF** control. The browser uses PDF.js to render both pages and crops each side into three equal vertical panels. The PDF is processed locally in the browser; there is no upload endpoint or server-side processing.

Expected PDF order: outside **1 | 5 | 6** on page 1, inside **2 | 3 | 4** on page 2.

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

No framework, build step, or third-party flipbook library is required. PDF.js is loaded from cdnjs only for replacing the brochure PDF.

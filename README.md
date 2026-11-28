# YLMB-100 Interactive Trifold Invitation

A responsive, static-site trifold invitation using the supplied two-sided A4 landscape PDF.

## Physical panel layout

The provided PDF has two pages in A4 landscape orientation (297 × 210 mm). Each page is divided into three equal vertical panels:

- Outside side (PDF page 1): **1 | 5 | 6** from left to right.
- Inside side (PDF page 2): **2 | 3 | 4** from left to right.
- Each panel: **99 × 210 mm**.

## Interactive fold sequence

1. **Closed:** front cover panel **1**. Use **Turn over** to inspect back cover panel **6**.
2. **First opening:** the front cover swings left and reveals **2 | 5**.
3. **Fully open:** the centre flap swings right and reveals **2 | 3 | 4**.

This is a two-fold trifold interaction, not a conventional sequential page-turn book. The folds are animated with CSS 3D transforms. PDF.js renders the two PDF pages in the browser and crops their six equal thirds into the panel faces.

## Load the PDF

The app automatically looks for a file named Invitation.pdf beside index.html. If it is not present, choose the PDF using the on-screen **Choose Invitation PDF** control. The PDF is processed locally in the browser; no upload endpoint or server-side processing is used.

The app expects a two-page A4 landscape PDF with the outside panels ordered 1 | 5 | 6 on page 1 and the inside panels ordered 2 | 3 | 4 on page 2.

## Run locally

```bash
python3 -m http.server 8000
```

Open http://localhost:8000. A local web server is required for PDF fetching and the PDF.js worker; do not open the page directly with a file:// URL.

## Controls

- **Open invitation:** reveal panels 2 | 5.
- **Unfold completely:** reveal panels 2 | 3 | 4.
- **Back:** reverse one fold.
- **Turn over:** inspect panel 6 while the invitation is closed.
- Keyboard: left arrow back, right arrow or Enter forward, R reset.
- Optional synthesized fold sound can be enabled from the top-right control.

No framework, build step, or third-party flipbook library is required. PDF.js is loaded from cdnjs.

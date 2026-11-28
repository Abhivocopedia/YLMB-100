# YLMB-100 Interactive Trifold Invitation

A responsive static-site recreation of the supplied two-sided A4 landscape invitation.

## Physical panel layout

The supplied PDF is two pages in A4 landscape (297 × 210 mm). Each side is divided into three equal vertical panels, each 99 × 210 mm:

- Outside (PDF page 1): **5 | 6 | 1** from left to right. Panel **1**, at the right edge, is the front cover; panel **6**, at the centre, is the back cover.
- Inside (PDF page 2): **2 | 3 | 4** from left to right. Panel **2** is the reverse of front cover **1**.

`Invitation.pdf` is the artwork source. PDF.js crops each of its six equal panels independently from the original PDF. The six packaged WebP crops act as an instant fallback while the PDF loads. No added panel borders or gaps are used.

## Interactive fold sequence

1. **Closed:** show only front cover **1**.
2. **First opening:** open the front flap to reveal **2 | 5**.
3. **Fully opened:** open the second fold to reveal **2 | 3 | 4**.
4. **Closing:** fold the centre flap back, fold the front cover shut, then automatically turn over to show only back cover **6**.

This is a physical trifold sequence, not a conventional sequential page-turn book. CSS 3D transforms animate the two hinged folds.

## Replace the artwork

The app loads `Invitation.pdf` from the repository root automatically. PDF.js renders both complete pages locally in the browser; there is no upload endpoint or server-side processing.

Expected PDF order: outside **5 | 6 | 1** on page 1, inside **2 | 3 | 4** on page 2.

## Run locally

Run a local web server in this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. The PDF.js library and worker load from CDN; the browser fetches `Invitation.pdf` from the same site.

## Publish with GitHub Pages

The repository is a plain static site. To publish it, open **Settings → Pages** in this repository, choose **Deploy from a branch**, select **main** and **/(root)**, then save. GitHub Pages will publish `index.html` and the `assets/` folder without a build step.

## Controls

- **Tap 1:** open the front cover and reveal panels 2 | 5.
- **Tap 2:** unfold to panels 2 | 3 | 4.
- **Tap 3:** fold both flaps shut, then automatically turn over to panel 6.
- Swipe right or the Back control reverses one fold before the final close.
- Keyboard: left arrow back, right arrow or Enter forward, R reset.
- The landing view contains only the invitation; there are no sound controls or synthesized sounds.

No framework, build step, or third-party flipbook library is required. PDF.js is loaded from cdnjs to render the source invitation PDF.

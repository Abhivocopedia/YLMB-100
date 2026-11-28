# YLMB-100 Interactive Trifold Invitation

A responsive static-site recreation of the supplied two-sided A4 landscape invitation, with a two-stage physical trifold opening.

## Exact panel map

The supplied `Invitation.pdf` is A4 landscape (297 × 210 mm), two pages, with three equal vertical panels on each side. Each panel is 99 × 210 mm.

- Outside artwork (PDF page 1, left to right): **1 | 5 | 6**.
- Inside artwork (PDF page 2, left to right): **2 | 3 | 4**.
- Closed state: front cover **1**, reverse/back cover **6** (use **Turn over** to inspect the reverse).
- First opening: **2 | 5**.
- Fully unfolded: **2 | 3 | 4**.

The six panel images are cropped from the supplied PDF and encoded as local WebP assets. The app has no runtime PDF dependency.

## Run locally

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>.

## Controls

- **Open invitation**: reveal panels 2 | 5.
- **Unfold completely**: reveal panels 2 | 3 | 4.
- **Back**: reverse one fold.
- **Turn over**: view outside back cover panel 6 while closed.
- Keyboard: `←` back, `→` or `Enter` forward, `R` reset.
- Optional synthesized fold sound can be enabled from the top-right control.

No framework, build step, or third-party flipbook library is required.

# Responsive UI/UX audit — 29 December 2026

## Resolved findings

### src/app/studio.css

- src/app/studio.css:86 — fixed mobile hero height clipped its content by 35–90 px; photo height is bounded and copy now determines section height.
- src/app/studio.css:28 — inconsistent mobile page gutters; main sections, collection headings, newsletter and footer now share a gutter token.
- src/app/studio.css:79 — category headings overflowed at 701–768 px; tablet type, text wrapping and arrow sizing now fit the cards.
- src/app/studio.css:82 — tablet story photo stopped above the end of the text column; it now fills the grid row.
- src/app/studio.css:103 — narrow heading/link row wrapped the shopping link awkwardly; mobile heading and link now stack.
- src/app/studio.css:106 — two-line collection titles caused uneven metadata positions; mobile title rows now reserve equal height.
- src/app/studio.css:108 — newsletter and sort text was below 16 px on phones; increased to avoid automatic field zoom.
- src/app/studio.css:112 — empty bag CTA was clipped in 812×375 landscape; the empty panel now scrolls inside the drawer.
- src/app/studio.css:109 — small phone wishlist targets; raised to 44 px minimum.

### src/components/account/account.css

- src/components/account/account.css:366 — broad paragraph rule removed the account-switch gap; restored a scoped 24 px margin.
- src/components/account/account.css:988 — account inputs used 14 px text on phones; increased to 16 px and aligned mobile content padding.

### src/app/collections/[slug]/page.tsx

- src/app/collections/[slug]/page.tsx:12 — collection filter state could carry into a different collection; keyed the view by collection slug.

### src/components/storefront/Storefront.tsx

- src/components/storefront/Storefront.tsx:528 — New arrivals included any badge, including Bestseller; now matches the New badge explicitly.
- Added explicit dimensions to gallery, thumbnail, quick-add, search and brand images; retained native lazy loading where appropriate.

### src/components/account/AuthForm.tsx

- Replaced the older campaign image with the current studio model for visual continuity. Added image dimensions and disabled email spellcheck.

## Validation

- `npm run lint` and `npm run typecheck`.
- `node scripts/check-responsive.mjs`: 40 checks, no findings or page exceptions.
- Widths: 320, 360, 390, 700, 701, 768, 938, 1024, 1051, 1280, 1440 and 1920 px.
- Pages: home, all products, Strike product, sign in, signup, checkout entry, size guide, contact and wishlist at 320/768/1440 px; home at the remaining widths.
- Menu, search, empty bag and quick-add at 320×640, 812×375 and 768×600; checked scroll reachability, Escape and focus return.
- Collection navigation clears a selected category; New arrivals contains only the three New products.
- Existing studio checks still pass: galleries, loaded images, pointer effect, reduced motion, mobile navigation and horizontal overflow.
- Before/after screenshots and detailed responsive verification: `output/ui-audit/`.

Review reference: [Web Interface Guidelines](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md).

This is a presentation and navigation update. The existing production catalog-preview mode and commerce integration boundaries remain unchanged. Authentication and payment submissions were not exercised against production customer data.


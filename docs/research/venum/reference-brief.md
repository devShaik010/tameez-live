# Venum → Tameez storefront reference

Source inspected: https://row.venum.com/ on 27 December 2026.

## Evidence

- `source-desktop.png`: Chromium 1440 × 1000 full page, after dynamic Storyblok content settled.
- `source-mobile.png`: same source at 390 × 844.
- `source-rendered.txt`: visible rendered text, for section inventory.
- Original page HTML inspected directly; custom headings use Alternate Gothic ATF and body declares Assistant.

## Observed structure

1. Black announcement strip.
2. Transparent header over campaign image: left menu, centered white brand logo, right search/account/wishlist/cart icons. Becomes sticky on scrolling beyond announcement.
3. Large full-bleed campaign hero, approximately 680 px tall at desktop, restrained bottom-left outline CTA. Current campaign is winter apparel with integrated image typography.
4. White new arrivals carousel with portrait imagery, quick-add affordance, red New labels, prices and color thumbnails.
5. Equipment/men/women/kids category tabs and large image tiles.
6. Full-width equipment campaign with centered CTA.
7. Sports tiles and collection tiles, each in horizontal carousels.
8. Custom glove personalization feature.
9. Community products, delivery/payment/service reassurance, wholesale strip and black multicolumn footer with newsletter.

## Adaptation

Tameez uses its own existing brand logo and boxing-glove imagery from `public/intro` and `public/images/coming-soon`. No Venum logos, apparel imagery, production bundles or trademarks are used in the implementation. The campaign, catalog and copy are authored for Tameez. The source supplies hierarchy, shopping patterns, campaign scale and contrast rather than a pixel-exact reproduction of its current seasonal campaign.

## Frontend boundaries

Catalog is local typed data. Shopping bag, wishlist and preferences persist locally. Checkout is a review flow pending backend integration; no payment is collected, no order is placed, no account is authenticated, and newsletter details remain on device. Product prices/specifications, service policies and launch inventory require business confirmation before commerce launch.

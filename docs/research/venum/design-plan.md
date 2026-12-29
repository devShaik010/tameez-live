# Tameez storefront design and route map

## Reference and adaptation

Source: https://row.venum.com/ inspected 2026-12-27. Workflow: https://github.com/JCodesMore/ai-website-cloner-template, portable clone-website skill vendored with its license. Existing Next.js project retained rather than discarding authored Tameez assets and project setup.

The source's commerce hierarchy is retained: announcement and navigation, immersive campaign, new/bestselling products, collection campaigns, sports, brand story, service strip and footer. Existing Tameez imagery replaces Venum branding and licensed athlete/collaboration campaigns. Product cards and shopping flows are editable React components.

## Design system

Ink #111211, paper #ffffff, combat red #db3029, neutral #f2f2ef, secondary #777777, dividers #e6e6e3. Barlow Condensed 600–900 display and Poppins 400–700 body/utility. Condensed typography reflects Venum's observed Alternate Gothic treatment; the loaded font pair fits Tameez's existing identity rather than copying proprietary fonts.

Signature: the existing red-and-blue Tameez gloves become a full-height campaign against an ink-dark ring, paired with an oversized MADE FOR THE FIGHT statement. Product sections are quiet, white and grid based to let the brand's colorful gloves lead.

Desktop: 4 product columns, paired campaigns, three discipline panels; mobile: 2 product columns, stacked campaigns and discipline panels, compact header and full-screen menu. Search, product quick view and bag use overlays; Escape closes overlays and dialog focus is contained.

## Source to local

| Reference pattern | Tameez destination | Owner |
| --- | --- | --- |
| `/` campaign storefront | `/` | `src/components/storefront/Storefront.tsx` |
| Collection browsing | `/collections/[slug]` | same shared storefront |
| Product buying flow | `/products/[slug]` | same shared storefront + `src/lib/catalog.ts` |
| Favorites | `/wishlist` | same shared storefront |
| Bag / checkout | bag drawer and `/checkout` | same shared storefront |
| Help and brand pages | `/pages/[slug]` | same shared storefront |

Layout and global style owned by root app files. All images originate from the project's existing `public/intro` and `public/images/coming-soon` assets. Source screenshots are reference evidence only, never embedded as the site implementation.

## Launch boundaries

Frontend preview only. Local cart and wishlist, frontend checkout review, no payment/order execution. Newsletter preferences stay on this device. Product pricing, features and commercial policies are draft content for brand approval before launch.

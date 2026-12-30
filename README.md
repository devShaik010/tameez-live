# Tameez Live UI

Next.js / React / TypeScript customer website. This project contains the UI only. It runs from the bundled product catalog without a database, authentication service, API routes or mail service.

```sh
npm install
npm run dev
```

Open http://localhost:3000. No environment variables or database setup are required.

## UI and integration boundary

The existing storefront, product galleries, search, filters, bag, wishlist, account screens and login/signup/password forms are retained with their existing styles. Bag and wishlist interactions are saved in browser storage. Arabic/English switching and form validation remain frontend behavior.

Login, signup, password reset, profile/address saving, tracking, newsletter subscriptions and order creation are disconnected. Submitting a form does not send or store credentials, create an account/order or claim success. The UI displays a localized unavailable message. Account-dependent screens retain their existing signed-out presentation; their components remain available for future integration.

A separate FastAPI project will provide backend services. Its endpoints and authentication contract have not been supplied yet, so this project does not assume URLs, credentials or session behavior. `src/lib/ui.ts` holds display helpers and UI data types; `AccountContext` accepts account display data without implementing authentication.

Next.js page rendering, metadata and the language preference reader support the UI. There are no application API handlers or server mutation actions.

## Checks

```sh
npm run check                # lint, TypeScript, Arabic messages and production build
npm run smoke                # UI interactions and absence of backend requests; site must be running
npm run check:localization    # Arabic/English pages and forms; site must be running
npm run check:responsive      # responsive layouts and dialogs; site must be running
```

Browser checks require Playwright Chromium (`npx playwright install chromium`). Set `STOREFRONT_URL`, `LOCALE_TEST_URL` or `RESPONSIVE_TEST_URL` to the matching local site when using a different port. Captures are written under ignored `output/`.

## Build and run

```sh
npm run build
npm run start
```

The optional Dockerfile builds and serves the standalone Next.js frontend. It contains no database, migration or mail stages. The application uses the logo and optimized images under `public/`; retired research and prototype assets have been removed.

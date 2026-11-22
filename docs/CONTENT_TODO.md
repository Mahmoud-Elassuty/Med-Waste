# Content and asset checklist

Items below need confirmation or approved replacements before launch. Paths name the source that stores, renders, or expects each item.

## Claims to verify

- Verify before launch: `claim_heroLicensedPickups` (“licensed pickups”) — confirm the operator license and pickup scope. Key: `client/src/lib/i18n/en.ts`; rendered by `client/src/pages/public/HeroSection.tsx`.
- Verify before launch: `claim_heroCertifiedSupplies` (“certified safety supplies”) — confirm the certification and which supplies it covers. Key: `client/src/lib/i18n/en.ts`; rendered by `client/src/pages/public/HeroSection.tsx`.
- Verify before launch: `claim_homeShopCertifiedSupplies` (“Certified supplies”) — confirm the supplies certification. Key: `client/src/lib/i18n/en.ts`; rendered by `client/src/pages/public/HomeSections.tsx`.
- Verify before launch: `claim_homeShopMinistryCompliant` (“Ministry-compliant”) — confirm the exact compliance claim. Key: `client/src/lib/i18n/en.ts`; rendered by `client/src/pages/public/HomeSections.tsx`.
- Verify before launch: `claim_homeShop48HourDelivery` (“within 48 hours”) — confirm the delivery time and service area. Key: `client/src/lib/i18n/en.ts`; rendered by `client/src/pages/public/HomeSections.tsx`.
- Verify before launch: `claim_homePartnersEyebrow` (“Trusted by healthcare facilities”) — use only after partner names/logos and the endorsement are approved. Key: `client/src/lib/i18n/en.ts`; rendered by `client/src/pages/public/HomeSections.tsx` when approved partner data exists.
- Verify before launch: `claim_packagesManifestSubline` (“Every collection ends with a signed digital manifest”) — confirm that every collection produces a signed digital manifest. Key: `client/src/lib/i18n/en.ts`; rendered by `client/src/pages/public/Packages.tsx`.

## Placeholders and demo content

- Replace or approve the Home tagline “From pickup to proof.” in `client/src/lib/i18n/en.ts` (`tagline`); displayed in `client/src/pages/public/HeroSection.tsx`.
- Replace the plan prices after approval; `client/src/content/packages.ts` is marked `// Prices pending final approval`.
- Review the demo product names, descriptions, prices, and stock before launch; `client/src/content/products.ts` is marked `// DEMO DATA`.
- Provide approved photography for each product. `images` is currently empty for `MW-DEMO-SHARP-001`, `MW-DEMO-BAG-001`, and `MW-DEMO-LABEL-001` in `client/src/content/products.ts`; the fallback illustrations are in `client/src/pages/public/HomeSections.tsx`.
- Review the neutral waste-stream descriptions, handling guidance, container labels, and color values before launch. All six color fields currently use `pending-content-review`; source: `client/src/content/wasteTypes.ts` (`// CONTENT REVIEW REQUIRED before launch`).
- Replace the obvious public contact placeholders in `client/src/content/site.ts`: address `Egypt`, phone `+20 000 000 0000`, email `hello@example.com`, and hours `Sat–Thu`. Social destinations are `#` placeholders. Each field is marked `// PLACEHOLDER`; replace only with approved values.
- Add the approved operator license text to `site.license` in `client/src/content/site.ts`, or leave it undefined. The footer renders no license line while it is undefined.
- The footer’s “Licensing details pending verification” and “Placeholder contact details. Replace before launch.” notices are development-only. Strings: `client/src/lib/i18n/en.ts`; visibility: `client/src/components/brand/Footer.tsx`.
- Legal and manifest verification routes are still placeholder pages (“Coming in a later phase”): route registrations are in `client/src/routes/router.tsx`; placeholder content is in `client/src/pages/public/RoutePlaceholder.tsx`.
- The optional AI launcher has no action yet; implementation and feature flag are in `client/src/pages/public/HeroSection.tsx`.

## Assets needed or awaiting approval

- Supply an approved WebM ambient hero video at `client/public/media/hero.webm` (referenced by `client/src/pages/public/HeroSection.tsx`). This file is currently missing.
- Confirm the supplied MP4 is approved for use: `client/public/media/hero.mp4` (2,905,640 bytes, about 2.91 MB; below the 6 MB target). It is referenced by `client/src/pages/public/HeroSection.tsx`.
- Supply an optimized approved poster at `client/public/media/hero-poster.jpg` or approve re-encoding the supplied one. Current file: 2,129,412 bytes (about 2.13 MB), above the 300 KB target; it is eagerly loaded by `client/src/pages/public/HeroSection.tsx`. Social metadata now points to `client/public/logo-mark.svg`.
- Supply approved WebP product images at `client/public/products/sharps-container.webp`, `client/public/products/infectious-bags.webp`, and `client/public/products/warning-labels.webp`; these paths are selected by `client/src/content/products.ts` when the images are provided.
- Provide approved partner names, logo files, and optional destination URLs in `client/src/content/partners.ts`. The list is empty, so the Partners section is omitted until approved data is available.

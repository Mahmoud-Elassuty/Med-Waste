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
- The customer dashboard deliberately uses “Issued” and “verifiable” language, but the public Packages page still says “signed digital manifest” in `claim_packagesManifestSubline`; keep this public copy pending the same verification above.
- Verify the public About story, milestones, principles, team-introduction copy, and “Built in Egypt” statement before launch. Their `claim_` keys are in `client/src/content/about.ts` and `client/src/lib/i18n/en.ts`; rendered by `client/src/pages/public/About.tsx`.
- Confirm that “Replies on working days” is an approved response-time statement. Key: `claim_contactReplyDays` in `client/src/lib/i18n/en.ts`; rendered by `client/src/pages/public/Contact.tsx`.

## Placeholders and demo content

- Replace or approve the Home tagline “From pickup to proof.” in `client/src/lib/i18n/en.ts` (`tagline`); displayed in `client/src/pages/public/HeroSection.tsx`.
- Replace the plan prices after approval; `client/src/content/packages.ts` is marked `// Prices pending final approval`.
- Review the demo product names, descriptions, prices, and stock before launch; `client/src/content/products.ts` is marked `// DEMO DATA`.
- Five newer demo products currently use generated category illustrations instead of supplier photos; see empty `images` arrays in `client/src/content/products.ts`.
- Replace the supplied stock product photos with approved supplier photos before launch. The seven current images are decorative-only demo assets in `client/public/products/`; their product mapping is in `client/src/content/products.ts`.
- Complete the source URL, license, author, and attribution fields for every supplied product photo in `docs/IMAGE_CREDITS.md`.
- Have all waste-stream descriptions, examples, handling guidance, notes, and container functions reviewed by a qualified infection-control or medical-waste professional before launch. All six waste color fields remain `pending-content-review`; source: `shared/src/wasteGuide.ts` (`// CONTENT REVIEW REQUIRED before launch`).
- Obtain an official reference for container color codes before replacing `pending-content-review` in `shared/src/wasteGuide.ts`.
- Define a facility-specific policy for pharmaceutical and cytotoxic waste handling before launch.
- Verify before launch that the address, phone, email, and hours in `client/src/content/site.ts` are approved public details. Contact values remain synthetic placeholders. Social destinations remain `#` placeholders and need approved URLs.
- Add the approved operator license text to `site.license` in `client/src/content/site.ts`, or leave it undefined. The footer renders no license line while it is undefined.
- Terms, Privacy, and Medical Waste Policy remain placeholder pages (“Coming in a later phase”): route registrations are in `client/src/routes/router.tsx`; placeholder content is in `client/src/pages/public/RoutePlaceholder.tsx`. Public manifest verification is implemented as a mock API lookup and must be connected to the real manifest service in the backend phase.
- Confirm that the six supplied team portraits, names, titles, bios, and external links in `client/src/content/team.ts` are approved for public display.
- Have the waste guide content reviewed by a qualified professional before enabling the B9 assistant on a public deployment. The assistant uses the same guide data from `shared/src/wasteGuide.ts` and is limited to informational answers.

## Assets needed or awaiting approval

- Confirm the supplied MP4 is approved for use: `client/public/media/hero.mp4` (4,566,658 bytes, about 4.57 MB; below the 6 MB target). It is used by `client/src/pages/public/HeroSection.tsx`.
- Complete the source URL, license, author, and attribution fields for `client/public/shop-banner.jpg`; it is copied from the supplied `docs/design/shop banner.jpg` and used as the Shop banner background.
- The hero uses `client/public/media/hero-poster.webp` as its video poster, reduced-motion fallback, About image, and social preview. The original JPEG is retained under `scripts/assets/` as the reproducible source and is not copied into the public build.
- Create an approved WebM encode for `client/public/media/hero.mp4` in the media pipeline. The current MP4 remains the only hero video source; no ffmpeg encode was made during this pass.
- Provide approved partner names, logo files, and optional destination URLs in `client/src/content/partners.ts`. The list is empty, so the Partners section is omitted until approved data is available.

# Waste Guide detail page

## Done

- Replaced the temporary `/waste-guide/:key` route with a responsive, data-driven detail page for the six waste streams.
- Added the reference layout: photo hero, breadcrumb and risk chip, sorting lists, four handling steps, related supply cards, and the information note.
- Used the supplied Sharps and infectious photos for the hero and matching product cards. Supply cards keep the existing cart behavior and use the current product data.
- Added page tests for the Sharps design content, route-specific image/content, cart add action, and axe accessibility.
- Product cards now resolve each stream's `suggestedProducts` SKUs; the available Sharps container and infectious bags are not cross-recommended. Warning labels are tagged for both matching streams.
- Four-step instructions now vary by waste type and are driven by localized keys. The handling note below the sorting lists also comes from that waste type's content.
- Left the navbar, logo, and footer files and layout unchanged.

## In progress

- None.

## Blocked

- None.

## Approximate

- The hero container and warning-label supply image are code-drawn SVG illustrations because no standalone product images for these exact product cards are present in `client/src/content/products.ts` or `client/public/products/`.
- The design gives detailed `Goes here` / `Never here` examples for Sharps only. Other stream detail pages use their existing category caption and a general separation reminder until their examples are reviewed.

## Next

- Provide a standalone warning-label product photo if the supplies row needs to match the reference photography exactly.
- Review category-specific sorting examples for the other five streams before launch.

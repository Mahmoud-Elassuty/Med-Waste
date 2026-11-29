# B6 — shop and orders

Branch: `codex/b6-shop`, started from clean `main` at commit `1d9867b`.

The public catalog reads active products from PostgreSQL. Customers can place and list their own supply orders; guests can place orders with contact details without signing in. Checkout remains a simulation: no card data or payment provider is involved. Administrators can list, create, edit and remove products, view orders, and confirm, deliver or cancel an order.

Order creation aggregates repeated cart lines, reads current product prices, atomically decrements each product's stock with `UPDATE ... WHERE stock >= quantity`, allocates a number from `Counter`, and persists item snapshots and status history in one transaction. Any failure rolls back every stock decrement. Cancellation runs under an order row lock and restores stock exactly once. The shared `transitionOrder` controls administrator state changes.

Product image data URLs are limited to PNG, JPEG and WebP at 500 KiB each. The API checks the declared and detected type, uploads the bytes with the Supabase secret key to the public `product-images` bucket, and saves the resulting URL. The migration creates the bucket with matching type and size limits. Browser clients have no upload policy or secret key. Bundled `/products/...` images remain supported.

Verification: `npm run check:shop -w server` creates temporary data, uploads an image, reads the catalog, races two guest orders against one remaining item, cancels the successful order, checks the audit history and restored stock, then removes its temporary records and image. The yearly order counter can retain harmless number gaps after this check.

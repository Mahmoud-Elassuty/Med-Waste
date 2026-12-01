import { expect, test } from '@playwright/test';

test('public pages load catalog data from the real API', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'MedWaste', level: 1 })).toBeVisible();
  await page.goto('/packages');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('[data-testid="package-plan-card"][data-plan-code="standard"]')).toBeVisible();
  await page.goto('/shop');
  await expect(page.locator('[data-product-sku="MW-DEMO-SHARP-001"]')).toBeVisible();
  await page.goto('/waste-guide/sharps');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('guest can adjust a real cart and place a demo order', async ({ page }) => {
  await page.goto('/shop');
  const product = page.locator('[data-product-sku="MW-DEMO-SHARP-001"]');
  await expect(product).toBeVisible();
  await product.getByRole('button', { name: /Add to cart:/ }).click();
  const cart = page.getByRole('dialog');
  await expect(cart).toBeVisible();
  await cart.getByRole('button', { name: /Increase quantity/ }).first().click();
  await expect(cart.getByRole('group', { name: /Sharps Container, 5 L quantity/ }).getByRole('status')).toHaveText('2');
  await cart.getByRole('link', { name: 'Checkout' }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await page.getByRole('textbox', { name: 'Contact name' }).fill('B8 Guest');
  await page.getByRole('textbox', { name: 'Facility name' }).fill('B8 Clinic');
  await page.getByRole('textbox', { name: 'Email' }).fill('b8-guest@example.com');
  await page.getByRole('textbox', { name: 'Phone' }).fill('+201000000001');
  await page.getByRole('textbox', { name: 'Delivery address' }).fill('12 Clinic Street');
  await page.getByRole('textbox', { name: 'City' }).fill('Cairo');
  await page.getByLabel('Name on card').fill('B8 Guest');
  await page.getByLabel('Card number').fill('4242424242424242');
  await page.getByLabel('Expiry (MM/YY)').fill('12/35');
  await page.getByLabel('CVC').fill('123');
  await page.getByRole('button', { name: 'Place demo order' }).click();
  await expect(page.getByRole('heading', { name: 'Your order has been placed' })).toBeVisible();
});

test('contact form reaches the real inquiry endpoint', async ({ page }) => {
  await page.goto('/contact');
  await page.getByRole('textbox', { name: 'Full name' }).fill('B8 Visitor');
  await page.getByRole('textbox', { name: 'Facility' }).fill('B8 Clinic');
  await page.getByRole('textbox', { name: 'E-mail' }).fill('b8-contact@example.com');
  await page.getByRole('textbox', { name: 'Your message' }).fill('Please contact our B8 test clinic.');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status')).toContainText('Message sent');
});

test('protected routes preserve the requested destination', async ({ page }) => {
  await page.goto('/app/pickups');
  await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fpickups/);
});

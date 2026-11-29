-- The API uploads with the Supabase secret key. Browsers receive only public image URLs.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-images', 'product-images', true, 512000, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 512000,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

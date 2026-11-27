import { copyFile, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'client', 'public');
const maxBytes = 200 * 1024;

async function replaceWithOptimized(source, encode) {
  const temporary = `${source}.optimized`;
  try {
    const before = await stat(source);
    const result = await encode(temporary);
    if (result.size < before.size) {
      await copyFile(temporary, source);
      console.log(`${path.relative(root, source)}: ${before.size} -> ${result.size} bytes`);
    } else {
      console.log(`${path.relative(root, source)}: kept original (${before.size} bytes; optimized output was ${result.size})`);
    }
  } finally {
    await unlink(temporary).catch(() => {});
  }
}

const poster = path.join(root, 'scripts', 'assets', 'hero-poster-source.jpg');
const posterOutput = path.join(publicDir, 'media', 'hero-poster.webp');
const posterInfo = await sharp(poster).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 78, effort: 5 }).toFile(posterOutput);
console.log(`client/public/media/hero-poster.webp: ${posterInfo.width}×${posterInfo.height}, ${posterInfo.size} bytes`);

for (const relative of ['shop-banner.jpg', 'about-corridor.webp']) {
  const file = path.join(publicDir, relative);
  try {
    const metadata = await stat(file);
    if (metadata.size <= maxBytes) {
      console.log(`${path.join('client/public', relative)}: skipped (${metadata.size} bytes)`);
      continue;
    }
    await replaceWithOptimized(file, (temporary) => relative.endsWith('.webp')
      ? sharp(file).webp({ quality: 78, effort: 5 }).toFile(temporary)
      : sharp(file).jpeg({ quality: 78, mozjpeg: true }).toFile(temporary));
  } catch (error) {
    if (error?.code === 'ENOENT') {
      console.log(`${path.join('client/public', relative)}: not present`);
      continue;
    }
    throw error;
  }
}

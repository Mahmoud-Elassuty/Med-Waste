import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const source = await readFile(new URL('../client/public/logo-new.png', import.meta.url));

const png = await sharp(source).resize(256, 256).png().toBuffer();
const output = `// Generated from client/public/logo-new.png by scripts/generate-manifest-logo.mjs.\nexport const manifestLogoPngBase64 = '${png.toString('base64')}';\n`;
await writeFile(new URL('../shared/src/manifestLogo.ts', import.meta.url), output);
console.log(`Generated manifest logo (${png.length} bytes).`);

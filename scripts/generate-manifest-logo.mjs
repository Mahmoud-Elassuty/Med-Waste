import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const source = await readFile(new URL('../client/public/logo-mark.svg', import.meta.url), 'utf8');
const colored = source.replace('fill="currentColor"', 'fill="#0a2830"');
const png = await sharp(Buffer.from(colored)).resize(320, 320).png().toBuffer();
const output = `// Generated from client/public/logo-mark.svg by scripts/generate-manifest-logo.mjs.\nexport const manifestLogoPngBase64 = '${png.toString('base64')}';\n`;
await writeFile(new URL('../shared/src/manifestLogo.ts', import.meta.url), output);
console.log(`Generated manifest logo (${png.length} bytes).`);

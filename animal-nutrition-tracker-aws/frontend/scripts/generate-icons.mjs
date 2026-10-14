import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sourceSvg = path.join(__dirname, '..', 'src', 'assets', 'icon-source.svg');
const outDir = path.join(__dirname, '..', 'public', 'icons');

const targets = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'icon-512-maskable.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
];

async function main() {
  await mkdir(outDir, { recursive: true });
  for (const { file, size } of targets) {
    const outPath = path.join(outDir, file);
    await sharp(sourceSvg).resize(size, size).png().toFile(outPath);
    console.log(`wrote ${outPath} (${size}x${size})`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

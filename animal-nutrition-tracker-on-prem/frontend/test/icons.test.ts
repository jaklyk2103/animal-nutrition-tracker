import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.join(dir, '..', 'public', 'icons');

describe('generated PWA icons', () => {
  it.each([
    ['icon-192.png', 192],
    ['icon-512.png', 512],
    ['icon-512-maskable.png', 512],
    ['apple-touch-icon.png', 180],
  ])('%s is a %ipx square PNG', async (file, size) => {
    const metadata = await sharp(path.join(iconsDir, file)).metadata();
    expect(metadata.format).toBe('png');
    expect(metadata.width).toBe(size);
    expect(metadata.height).toBe(size);
  });
});

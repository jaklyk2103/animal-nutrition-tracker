import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.join(dir, '..');
const distDir = path.join(frontendRoot, 'dist');
const manifestPath = path.join(distDir, 'manifest.webmanifest');
const swPath = path.join(distDir, 'sw.js');

describe('PWA build output', () => {
  beforeAll(() => {
    execSync('npm run build', { cwd: frontendRoot });
  }, 60_000);

  it('produces a manifest and service worker', () => {
    expect(existsSync(manifestPath)).toBe(true);
    expect(existsSync(swPath)).toBe(true);
  });

  it('manifest declares the expected name, display mode, and icons', () => {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    expect(manifest.name).toBe('Animal Nutrition Tracker');
    expect(manifest.display).toBe('standalone');
    const iconSrcs = manifest.icons.map((icon: { src: string }) => icon.src);
    expect(iconSrcs).toEqual(
      expect.arrayContaining(['/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-512-maskable.png'])
    );
    const maskableIcon = manifest.icons.find((icon: { purpose?: string }) => icon.purpose === 'maskable');
    expect(maskableIcon).toBeDefined();
  });

  it('service worker precache manifest does not reference the API origin', () => {
    const swContent = readFileSync(swPath, 'utf-8');
    expect(swContent).not.toContain('execute-api');
    expect(swContent).not.toContain('amazonaws.com');
  });

  it('service worker registers no runtime caching routes', () => {
    const swContent = readFileSync(swPath, 'utf-8');
    for (const strategy of ['NetworkFirst', 'NetworkOnly', 'CacheFirst', 'StaleWhileRevalidate']) {
      expect(swContent).not.toContain(strategy);
    }
    expect(swContent.match(/registerRoute\(/g)).toHaveLength(1); // NavigationRoute only
  });
});

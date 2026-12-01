import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASEMAP } from './basemap';

describe('BASEMAP config', () => {
  it('uses the verified OpenFreeMap dark style over HTTPS on the declared origin', () => {
    expect(BASEMAP.styleUrl).toBe('https://tiles.openfreemap.org/styles/dark');
    expect(BASEMAP.styleUrl.startsWith('https://')).toBe(true);
    expect(BASEMAP.origins).toEqual(['https://tiles.openfreemap.org']);
    expect(BASEMAP.styleUrl.startsWith(BASEMAP.origins[0] ?? '')).toBe(true);
  });

  it('carries the provider attribution naming OpenFreeMap, OpenMapTiles and OpenStreetMap', () => {
    expect(BASEMAP.attributionText).toBe('OpenFreeMap © OpenMapTiles Data from OpenStreetMap');
    expect(BASEMAP.attributionHtml).toContain('https://www.openstreetmap.org/copyright');
    expect(BASEMAP.attributionHtml).toContain('https://www.openmaptiles.org/');
    expect(BASEMAP.dataCredit).toBe('© OpenStreetMap contributors');
  });

  it('sets the timeout and the zoom range of Requirement 3.2', () => {
    expect(BASEMAP.timeoutMs).toBe(10000);
    expect(BASEMAP.minZoom).toBe(5);
    expect(BASEMAP.maxZoom).toBe(12);
  });

  it('contains no API key or token', () => {
    const urls = [BASEMAP.styleUrl, ...BASEMAP.origins];
    for (const url of urls) {
      expect(url).not.toMatch(/[?&](key|token|access_token|apikey)=/i);
    }
    const source = readFileSync(resolve(__dirname, 'basemap.ts'), 'utf8');
    expect(source).not.toMatch(/import\.meta\.env/);
    expect(source).not.toMatch(/(?:api[_-]?key|access[_-]?token)\s*[:=]/i);
  });
});

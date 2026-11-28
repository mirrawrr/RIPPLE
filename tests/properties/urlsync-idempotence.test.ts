/**
 * Task 5.3: URL normalisation is idempotent and round-trips (design: loop prevention (3);
 * supports Properties 13 and 19). Lives under tests/ because src/ must not import fast-check.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SCENARIO_DEFAULTS } from '../../src/config/constants';
import { buildSyncedSearch, decodeUrlScenario, needsWrite } from '../../src/state/urlSync';
import { arbValidScenarioInput } from '../generators';

describe('URL sync normalisation properties', () => {
  // **Validates: Requirements 1.4, 1.5**
  it('buildSyncedSearch is idempotent and leaves nothing to write', () => {
    fc.assert(
      fc.property(arbValidScenarioInput, fc.string(), (s, raw) => {
        const once = buildSyncedSearch(raw, s);
        expect(buildSyncedSearch(once, s)).toBe(once);
        expect(needsWrite(once, s)).toBe(false);
      }),
    );
  });

  // **Validates: Requirements 1.4, 6.10**
  it('decoding a normalised search returns the same scenario with no corrections', () => {
    fc.assert(
      fc.property(arbValidScenarioInput, (s) => {
        const r = decodeUrlScenario(buildSyncedSearch('?mode=demo&q=1', s), SCENARIO_DEFAULTS);
        expect(r.scenario).toEqual(s);
        expect(r.corrections).toEqual([]);
      }),
    );
  });
});

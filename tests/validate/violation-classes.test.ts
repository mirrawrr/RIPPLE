/**
 * Task 2.4: gap-filling tests for the schema and build-pipeline violation classes.
 * Existing coverage lives in tests/schema/schema.test.ts and tests/validate/validate-dataset.test.ts;
 * this file adds only: wrong type, missing field (as reported by the validator), future date against
 * today's date, a non-string schemaVersion, and the CLI "no output directory" assertion.
 * SYNTHETIC FIXTURES ONLY.
 * **Validates: Requirements 4.3, 4.11, 4.14, 9.3, 17.2, 18.5**
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  COLLECTION_SPECS,
  SUPPORTED_SCHEMA_VERSIONS,
  validateRawDataset,
  type RawDataset,
  type Violation,
} from '../../scripts/validate-dataset.ts';
import { DependencyShareSchema, HistoricalObservationSchema, SourceRecordSchema } from '../../src/data/schema';
import {
  syntheticDataset,
  syntheticObservationPerDay,
  syntheticShare,
  syntheticSourceRecord,
} from '../fixtures/dataset/synthetic.ts';

const REPO = fileURLToPath(new URL('../..', import.meta.url));
const BAD = resolve(REPO, 'tests', 'fixtures', 'validate', 'bad');
const VERSION = SUPPORTED_SCHEMA_VERSIONS[0];

function raw(overrides: Record<string, unknown[]> = {}, version: unknown = { schemaVersion: VERSION, buildDate: syntheticDataset.buildDate }): RawDataset {
  const collections: Record<string, unknown[]> = {};
  for (const spec of COLLECTION_SPECS) {
    collections[spec.key] = overrides[spec.key] ?? [...(syntheticDataset[spec.key] as unknown[])];
  }
  return { version, collections };
}
const has = (vs: Violation[], recordId: string, field: string): boolean =>
  vs.some((v) => v.recordId === recordId && v.field === field);

describe('wrong type (Req 4.3, 4.11)', () => {
  it('schemas reject values of the wrong JSON type', () => {
    expect(HistoricalObservationSchema.safeParse({ ...syntheticObservationPerDay, value: '123.5' }).success).toBe(false);
    expect(HistoricalObservationSchema.safeParse({ ...syntheticObservationPerDay, sourceRecordIds: 'test-source-1' }).success).toBe(false);
    expect(DependencyShareSchema.safeParse({ ...syntheticShare, chokepointTransitImportSharePercent: '50' }).success).toBe(false);
    expect(SourceRecordSchema.safeParse({ ...syntheticSourceRecord, title: 42 }).success).toBe(false);
    expect(SourceRecordSchema.safeParse(null).success).toBe(false);
  });

  it('validator names the record and field for wrong-typed values', () => {
    const vs = validateRawDataset(
      raw({
        historicalObservations: [{ ...syntheticObservationPerDay, value: '123.5' }],
        dependencyShares: [{ ...syntheticShare, sourceRecordIds: 'test-source-1' }],
      }),
    ).violations;
    expect(has(vs, 'test-obs-day', 'value')).toBe(true);
    expect(has(vs, 'test-share-1', 'sourceRecordIds')).toBe(true);
  });

  it('validator reports a non-string schemaVersion', () => {
    const vs = validateRawDataset(raw({}, { schemaVersion: 1, buildDate: '2020-03-01' })).violations;
    expect(vs.some((v) => v.file === 'schema-version.json' && v.field === 'schemaVersion')).toBe(true);
  });
});

describe('missing field (Req 4.3, 4.11)', () => {
  it('validator names the record and the missing field', () => {
    const { value: _v, ...noValue } = syntheticObservationPerDay;
    void _v;
    const { licence: _l, ...noLicence } = syntheticSourceRecord;
    void _l;
    const vs = validateRawDataset(raw({ historicalObservations: [noValue], sourceRecords: [noLicence] })).violations;
    expect(has(vs, 'test-obs-day', 'value')).toBe(true);
    expect(has(vs, 'test-source-1', 'licence')).toBe(true);
  });
});

describe('future date (Req 4.14)', () => {
  it('without a version file, dates later than today are reported against the supplied today', () => {
    const vs = validateRawDataset(
      { collections: { sourceRecords: [{ ...syntheticSourceRecord, publicationDate: '2030-01-01', retrievalDate: '2030-01-02' }] } },
      { today: '2020-03-01' },
    ).violations;
    expect(vs.some((v) => v.recordId === 'test-source-1' && v.field === 'publicationDate' && v.message.includes('later than buildDate 2020-03-01'))).toBe(true);
    expect(has(vs, 'test-source-1', 'retrievalDate')).toBe(true);
  });

  it('a date equal to buildDate is accepted', () => {
    const vs = validateRawDataset(raw({ sourceRecords: [{ ...syntheticSourceRecord, publicationDate: '2020-03-01' }] })).violations;
    expect(vs.filter((v) => v.field === 'publicationDate')).toEqual([]);
  });
});

describe('integration: CLI on the known-bad fixture (Req 17.2, 18.5)', () => {
  it('exits non-zero, prints the offending record ids, and creates no output directory or file', () => {
    const work = mkdtempSync(join(tmpdir(), 'r24-'));
    try {
      cpSync(BAD, join(work, 'data'), { recursive: true });
      const script = join(REPO, 'scripts', 'validate-dataset.ts');
      const res = spawnSync(process.execPath, [script, '--data-dir', 'data'], { cwd: work, encoding: 'utf8' });
      const out = res.stdout + res.stderr;
      expect(res.status).not.toBe(0);
      expect(out).toContain('bad-obs-dangling');
      expect(out).toContain('bad-edge-dangling');
      expect(readdirSync(work)).toEqual(['data']);
      expect(readdirSync(join(work, 'data')).sort()).toEqual(readdirSync(BAD).sort());
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });
});

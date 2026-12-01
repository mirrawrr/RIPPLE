/**
 * Curated_Dataset Zod schemas (design: "Key module interfaces" and "Data Models").
 *
 * One source of truth for TypeScript types (via z.infer) and runtime validation,
 * shared by the build-time validator (Task 2.2) and the dataset loader (Task 2.4).
 *
 * Identifiers are generic branded strings, not closed enums, so a new chokepoint,
 * commodity or economy is additive (Req 17). No chokepoint, commodity or figure
 * is named here. Cross-record rules (reference resolution, 'verified' status
 * gating, build-date ordering, graph-edge endpoints, share/qualitative overlap)
 * belong to scripts/validate-dataset.ts, not to this file.
 */
import { z } from 'zod';
// Explicit .ts extension: scripts/validate-dataset.ts loads this file under Node's type stripping.
import { CLASS_LABELS, DEMO_DATA_NOTICE, DEMO_DATASET_KIND } from '../config/constants.ts';

/* ---------- Primitives ---------- */

/** Identifier pattern: starts alphanumeric, then letters, digits, `.`, `_`, `:`, `-`. */
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;

const idString = z
  .string()
  .min(1, 'identifier must not be empty')
  .regex(ID_PATTERN, 'identifier must start with a letter or digit and contain only letters, digits, ".", "_", ":" or "-"');

/** ISO 8601 calendar date, YYYY-MM-DD, and a real calendar date (Req 4.4). */
const isoDate = z.iso.date();

/** https-only URL (Req 4.2). */
const httpsUrl = z
  .url()
  .refine((u) => u.startsWith('https://'), { message: 'URL must use https' });

const nonEmptyText = z.string().trim().min(1, 'must not be empty');

/* ---------- Branded identifiers ---------- */

export const DatasetIdSchema = idString.brand<'DatasetId'>();
export const ChokepointIdSchema = idString.brand<'ChokepointId'>();
export const CommodityIdSchema = idString.brand<'CommodityId'>();
export const EconomyIdSchema = idString.brand<'EconomyId'>();
export const SourceRecordIdSchema = idString.brand<'SourceRecordId'>();
export const GraphNodeIdSchema = idString.brand<'GraphNodeId'>();
export const GraphEdgeIdSchema = idString.brand<'GraphEdgeId'>();
export const MapFeatureIdSchema = idString.brand<'MapFeatureId'>();

/** Dataset-level ids. Distinct from the engine-facing `CommodityId` literal union in src/config/constants.ts. */
export type DatasetId = z.infer<typeof DatasetIdSchema>;
export type ChokepointId = z.infer<typeof ChokepointIdSchema>;
export type DatasetCommodityId = z.infer<typeof CommodityIdSchema>;
export type EconomyId = z.infer<typeof EconomyIdSchema>;
export type SourceRecordId = z.infer<typeof SourceRecordIdSchema>;
export type GraphNodeId = z.infer<typeof GraphNodeIdSchema>;
export type GraphEdgeId = z.infer<typeof GraphEdgeIdSchema>;
export type MapFeatureId = z.infer<typeof MapFeatureIdSchema>;

/* ---------- Shared shapes ---------- */

/** Allowed values; the build (Task 2.2) additionally requires 'verified'. */
export const VerificationStatusSchema = z.enum(['verified', 'unverified']);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const TimeBasisSchema = z.enum(['per-day', 'per-year']);
export type TimeBasis = z.infer<typeof TimeBasisSchema>;

export const ReferencePeriodSchema = z
  .strictObject({
    start: isoDate,
    end: isoDate,
  })
  .refine((p) => p.end >= p.start, {
    message: 'reference period end must not precede start',
    path: ['end'],
  });
export type ReferencePeriod = z.infer<typeof ReferencePeriodSchema>;

const sourceRecordIds = z.array(SourceRecordIdSchema).min(1, 'at least one source record is required');

const isLeapYear = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/* ---------- SourceRecord (Req 4.2) ---------- */

export const SourceRecordSchema = z
  .strictObject({
    id: SourceRecordIdSchema,
    publisher: nonEmptyText,
    title: nonEmptyText,
    url: httpsUrl,
    publicationDate: isoDate,
    referencePeriodStart: isoDate,
    referencePeriodEnd: isoDate,
    unit: nonEmptyText,
    retrievalDate: isoDate,
    licence: nonEmptyText,
    attributionRequirement: nonEmptyText,
    verificationStatus: VerificationStatusSchema,
    verificationDate: isoDate,
  })
  .refine((r) => r.referencePeriodEnd >= r.referencePeriodStart, {
    message: 'referencePeriodEnd must not precede referencePeriodStart',
    path: ['referencePeriodEnd'],
  });
export type SourceRecord = z.infer<typeof SourceRecordSchema>;

/* ---------- HistoricalObservation (Req 4.4, 4.13, 4.14) ---------- */

export const PeriodDayCountSchema = z
  .strictObject({
    // Positive safe integer, no universal maximum: multi-year and other non-calendar
    // periods are legitimate. The schema never infers or defaults this value; it is the
    // verified number of days the source period represents.
    days: z.number().int().safe().min(1),
    referenceYear: z.number().int().optional(),
    isLeapYear: z.boolean().optional(),
  })
  .superRefine((p, ctx) => {
    // Calendar-year case: a reference year means 365/366 matching its leap-year status (Req 4.14).
    if (p.referenceYear !== undefined) {
      const leap = isLeapYear(p.referenceYear);
      if (p.days !== (leap ? 366 : 365)) {
        ctx.addIssue({
          code: 'custom',
          path: ['days'],
          message: `days must be ${leap ? 366 : 365} for reference year ${p.referenceYear}`,
        });
      }
      if (p.isLeapYear !== undefined && p.isLeapYear !== leap) {
        ctx.addIssue({
          code: 'custom',
          path: ['isLeapYear'],
          message: `isLeapYear does not match reference year ${p.referenceYear}`,
        });
      }
    }
  });
export type PeriodDayCount = z.infer<typeof PeriodDayCountSchema>;

export const HistoricalObservationSchema = z
  .strictObject({
    id: idString,
    datasetId: DatasetIdSchema,
    chokepointId: ChokepointIdSchema,
    commodityId: CommodityIdSchema,
    verificationStatus: VerificationStatusSchema,
    value: z.number().min(0),
    unit: nonEmptyText,
    timeBasis: TimeBasisSchema,
    referencePeriodStart: isoDate,
    referencePeriodEnd: isoDate,
    periodDayCount: PeriodDayCountSchema.optional(),
    sourceRecordIds,
  })
  .superRefine((o, ctx) => {
    if (o.referencePeriodEnd < o.referencePeriodStart) {
      ctx.addIssue({
        code: 'custom',
        path: ['referencePeriodEnd'],
        message: 'referencePeriodEnd must not precede referencePeriodStart',
      });
    }
    if (o.timeBasis === 'per-year' && o.periodDayCount === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['periodDayCount'],
        message: 'periodDayCount is required for a per-year observation',
      });
    }
  });
export type HistoricalObservation = z.infer<typeof HistoricalObservationSchema>;

/* ---------- DependencyShare (Req 4.6) ---------- */

export const DependencyShareSchema = z.strictObject({
  id: idString,
  datasetId: DatasetIdSchema,
  chokepointId: ChokepointIdSchema,
  commodityId: CommodityIdSchema,
  economyId: EconomyIdSchema,
  chokepointTransitImportSharePercent: z.number().min(0).max(100),
  unit: z.literal('percent'),
  referencePeriod: ReferencePeriodSchema,
  verificationStatus: VerificationStatusSchema,
  sourceRecordIds,
});
export type DependencyShare = z.infer<typeof DependencyShareSchema>;

/* ---------- QualitativeDependency (Req 4.8): words only, strict ---------- */

export const QualitativeDependencySchema = z.strictObject({
  id: idString,
  datasetId: DatasetIdSchema,
  chokepointId: ChokepointIdSchema,
  commodityId: CommodityIdSchema,
  economyId: EconomyIdSchema,
  description: nonEmptyText,
  referencePeriod: ReferencePeriodSchema,
  verificationStatus: VerificationStatusSchema,
  sourceRecordIds,
});
export type QualitativeDependency = z.infer<typeof QualitativeDependencySchema>;

/* ---------- Graph (Req 9) ---------- */

export const GraphNodeTypeSchema = z.enum(['transport', 'commodity', 'industry', 'economy']);
export type GraphNodeType = z.infer<typeof GraphNodeTypeSchema>;

export const GraphNodeSchema = z.strictObject({
  id: GraphNodeIdSchema,
  type: GraphNodeTypeSchema,
  name: nonEmptyText,
});
export type GraphNode = z.infer<typeof GraphNodeSchema>;

export const GraphEdgeSchema = z.strictObject({
  id: GraphEdgeIdSchema,
  sourceNodeId: GraphNodeIdSchema,
  targetNodeId: GraphNodeIdSchema,
  relationshipDescription: nonEmptyText,
  sourceRecordIds,
});
export type GraphEdge = z.infer<typeof GraphEdgeSchema>;

/* ---------- MapFeature (Req 3.3, 3.5, 3.6, 4.3, 17.1) ---------- */

/*
 * Curated map features for the Explore View. Geometry is minimal GeoJSON (RFC 7946 shapes), checked
 * here without a GIS library: positions are [longitude, latitude] with finite, in-range numbers;
 * polygon rings are closed. The map is Curated-only: a feature carries no `synthetic` key and no
 * demo value (Req 22.16); that is enforced by the strict schema plus build checks D1/D5.
 */

/** The four map layers of Req 3.3. Stable ids; display names belong to the UI. */
export const MapLayerSchema = z.enum(['transit-corridor', 'coastlines-states', 'export-terminals', 'shipping-lanes']);
export type MapLayer = z.infer<typeof MapLayerSchema>;
export const MAP_LAYERS = MapLayerSchema.options;
/** The layer whose features must be flagged illustrative (Req 3.6). */
export const ILLUSTRATIVE_MAP_LAYER = 'shipping-lanes' as const satisfies MapLayer;

/** GeoJSON position: [longitude, latitude]. No altitude. */
export const MapPositionSchema = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
export type MapPosition = z.infer<typeof MapPositionSchema>;

const lineCoordinates = z.array(MapPositionSchema).min(2, 'a line needs at least 2 positions');

const linearRing = z
  .array(MapPositionSchema)
  .min(4, 'a polygon ring needs at least 4 positions')
  .refine(
    (ring) => {
      const first = ring[0];
      const last = ring[ring.length - 1];
      return first[0] === last[0] && first[1] === last[1];
    },
    { message: 'a polygon ring must be closed (first and last position equal)' },
  );

const polygonCoordinates = z.array(linearRing).min(1, 'a polygon needs at least one ring');

export const MapGeometrySchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('Point'), coordinates: MapPositionSchema }),
  z.strictObject({ type: z.literal('LineString'), coordinates: lineCoordinates }),
  z.strictObject({ type: z.literal('MultiLineString'), coordinates: z.array(lineCoordinates).min(1) }),
  z.strictObject({ type: z.literal('Polygon'), coordinates: polygonCoordinates }),
  z.strictObject({ type: z.literal('MultiPolygon'), coordinates: z.array(polygonCoordinates).min(1) }),
]);
export type MapGeometry = z.infer<typeof MapGeometrySchema>;

/**
 * A figure shown on a feature detail card (Req 3.4). Curated figures are Historical and each cites at
 * least one source; the build requires those sources to exist and be verified (Req 4.3).
 */
export const MapFigureSchema = z.strictObject({
  label: nonEmptyText,
  value: z.number(),
  unit: nonEmptyText,
  classLabel: z.literal(CLASS_LABELS.historical),
  sourceRecordIds,
});
export type MapFigure = z.infer<typeof MapFigureSchema>;

export const MapFeatureSchema = z
  .strictObject({
    id: MapFeatureIdSchema,
    name: nonEmptyText,
    featureType: nonEmptyText,
    layer: MapLayerSchema,
    geometry: MapGeometrySchema,
    figures: z.array(MapFigureSchema).optional(),
    // May be empty: the UI then shows the "no Source_Records available" notice (Req 3.5).
    sourceRecordIds: z.array(SourceRecordIdSchema),
    // Required (true) on the shipping-lanes layer (Req 3.6); optional elsewhere.
    illustrative: z.boolean().optional(),
  })
  .superRefine((f, ctx) => {
    if (f.layer === ILLUSTRATIVE_MAP_LAYER && f.illustrative !== true) {
      ctx.addIssue({
        code: 'custom',
        path: ['illustrative'],
        message: `illustrative must be true for a ${ILLUSTRATIVE_MAP_LAYER} feature`,
      });
    }
  });
export type MapFeature = z.infer<typeof MapFeatureSchema>;

/* ---------- Declarations (stable ids that records reference; Task 2.2 resolves them) ---------- */

export const DatasetDeclarationSchema = z.strictObject({
  id: DatasetIdSchema,
  name: nonEmptyText,
  description: nonEmptyText.optional(),
});
export type DatasetDeclaration = z.infer<typeof DatasetDeclarationSchema>;

export const ChokepointDeclarationSchema = z.strictObject({
  id: ChokepointIdSchema,
  name: nonEmptyText,
  description: nonEmptyText.optional(),
});
export type ChokepointDeclaration = z.infer<typeof ChokepointDeclarationSchema>;

export const CommodityDeclarationSchema = z.strictObject({
  id: CommodityIdSchema,
  name: nonEmptyText,
  description: nonEmptyText.optional(),
});
export type CommodityDeclaration = z.infer<typeof CommodityDeclarationSchema>;

export const EconomyDeclarationSchema = z.strictObject({
  id: EconomyIdSchema,
  name: nonEmptyText,
  description: nonEmptyText.optional(),
});
export type EconomyDeclaration = z.infer<typeof EconomyDeclarationSchema>;

/* ---------- Dataset and version file (Req 17.2) ---------- */

/** `schema-version.json`: unsupported values are rejected by the build (Task 2.2), not here. */
export const SchemaVersionFileSchema = z.strictObject({
  schemaVersion: nonEmptyText,
  buildDate: isoDate,
});
export type SchemaVersionFile = z.infer<typeof SchemaVersionFileSchema>;

export const CuratedDatasetSchema = z.strictObject({
  schemaVersion: nonEmptyText,
  buildDate: isoDate,
  datasets: z.array(DatasetDeclarationSchema),
  chokepoints: z.array(ChokepointDeclarationSchema),
  commodities: z.array(CommodityDeclarationSchema),
  economies: z.array(EconomyDeclarationSchema),
  sourceRecords: z.array(SourceRecordSchema),
  historicalObservations: z.array(HistoricalObservationSchema),
  dependencyShares: z.array(DependencyShareSchema),
  qualitativeDependencies: z.array(QualitativeDependencySchema),
  graphNodes: z.array(GraphNodeSchema),
  graphEdges: z.array(GraphEdgeSchema),
  mapFeatures: z.array(MapFeatureSchema),
});
export type CuratedDataset = z.infer<typeof CuratedDatasetSchema>;

/* ---------- Demo_Dataset (Req 22.10; design: Data Models, Demo_Dataset) ---------- */

/*
 * Additive and fully separate from the Curated schemas above. Every demo object is
 * strict, so a demo record carrying sourceRecordIds, verificationStatus, a date,
 * a reference period, a URL, a licence or an attribution is rejected, and a Curated
 * record carrying `synthetic` is rejected by the strict Curated schemas.
 *
 * Content rules (demo- id prefix, "(fictional)" economy names, "demo" units, multiples
 * of 10, forbidden publisher names, id separation from the Curated_Dataset) are NOT
 * enforced here. They are build check D3/D5 (Task 2.7), as the design places them.
 */

/** Demo days-in-period: a positive safe integer and nothing else (no reference year or dates). */
const DemoPeriodDayCountSchema = z.strictObject({
  days: z.number().int().safe().min(1),
});

export const DemoFlowSchema = z
  .strictObject({
    id: idString,
    synthetic: z.literal(true),
    chokepointId: ChokepointIdSchema,
    commodityId: CommodityIdSchema,
    value: z.number().min(0),
    unit: nonEmptyText,
    timeBasis: TimeBasisSchema,
    periodDayCount: DemoPeriodDayCountSchema.optional(),
    fictionalAssumption: nonEmptyText,
  })
  .superRefine((f, ctx) => {
    if (f.timeBasis === 'per-year' && f.periodDayCount === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['periodDayCount'],
        message: 'periodDayCount is required for a per-year demo flow',
      });
    }
  });
export type DemoFlow = z.infer<typeof DemoFlowSchema>;

export const DemoDependencyShareSchema = z.strictObject({
  id: idString,
  synthetic: z.literal(true),
  chokepointId: ChokepointIdSchema,
  commodityId: CommodityIdSchema,
  economyId: EconomyIdSchema,
  chokepointTransitImportSharePercent: z.number().min(0).max(100),
  fictionalAssumption: nonEmptyText,
});
export type DemoDependencyShare = z.infer<typeof DemoDependencyShareSchema>;

export const DemoDatasetSchema = z.strictObject({
  kind: z.literal(DEMO_DATASET_KIND),
  synthetic: z.literal(true),
  schemaVersion: nonEmptyText,
  datasetId: DatasetIdSchema,
  notice: z.literal(DEMO_DATA_NOTICE),
  chokepoints: z.array(ChokepointDeclarationSchema),
  commodities: z.array(CommodityDeclarationSchema),
  economies: z.array(EconomyDeclarationSchema),
  flows: z.array(DemoFlowSchema),
  dependencyShares: z.array(DemoDependencyShareSchema),
  assumptions: z.array(nonEmptyText).min(1),
});
export type DemoDataset = z.infer<typeof DemoDatasetSchema>;

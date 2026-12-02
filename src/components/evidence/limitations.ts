/**
 * The modelling limitations the Evidence_Panel lists (Req 10.8, 22.14). The sentences live in
 * src/config/constants.ts. The no-rerouting limitation carries the engine's own assumption strings
 * (ENGINE_ASSUMPTIONS) so the panel never states a competing version of them.
 */
import {
  EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES,
  EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION,
  EVIDENCE_LIMITATION_NO_LIVE_VESSEL_DATA,
  EVIDENCE_LIMITATION_NO_PREDICTION,
  EVIDENCE_LIMITATION_NO_PRICE_MODELLING,
  EVIDENCE_LIMITATION_NO_REROUTING,
  EVIDENCE_LIMITATION_STATIC_DATA,
  EVIDENCE_LIMITATION_SYNTHETIC_DATA,
  SCENARIO_EXPOSURE_DISCLAIMER,
} from '../../config/constants';
import { ENGINE_ASSUMPTIONS } from '../../engine';

/** The no-rerouting sentence of the constants, followed by the engine assumptions in brackets and a full stop. */
export const NO_REROUTING_LIMITATION = `${EVIDENCE_LIMITATION_NO_REROUTING} (${ENGINE_ASSUMPTIONS.join(', ')}).`;

/** Every limitation of Req 10.8, in the order of the requirement, ending with the Scenario_Exposure_Disclaimer. */
export const GENERAL_LIMITATIONS: readonly string[] = [
  EVIDENCE_LIMITATION_STATIC_DATA,
  EVIDENCE_LIMITATION_HYPOTHETICAL_REDUCTION,
  NO_REROUTING_LIMITATION,
  EVIDENCE_LIMITATION_NO_PRICE_MODELLING,
  EVIDENCE_LIMITATION_NO_LIVE_VESSEL_DATA,
  EVIDENCE_LIMITATION_NO_PREDICTION,
  SCENARIO_EXPOSURE_DISCLAIMER,
];

/** The Req 10.8 limitations plus "synthetic data" and "fictional economies" (Req 22.14). */
export const DEMO_LIMITATIONS: readonly string[] = [
  ...GENERAL_LIMITATIONS,
  EVIDENCE_LIMITATION_SYNTHETIC_DATA,
  EVIDENCE_LIMITATION_FICTIONAL_ECONOMIES,
];

/** A base list followed by an item's own limitations, each text once. */
export function withItemLimitations(base: readonly string[], itemLimitations: readonly string[]): string[] {
  return [...new Set([...base, ...itemLimitations])];
}

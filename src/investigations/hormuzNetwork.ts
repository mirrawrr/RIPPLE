/**
 * The Strait of Hormuz consequence network (Task 23.3; Req 23.5 to 23.8). Content only.
 *
 * Content rules: every link is a possible mechanism and is worded with "could" or "may"; no number, price,
 * correlation, investor behaviour or named actor appears; other factors are phrased as factors, not facts.
 * No verified Source_Record is packaged, so no node or link is observed and every evidence status is pending.
 * The only modelled links are maritime disruption to crude oil transit and to LNG transit: the Scenario
 * Engine computes those (a hypothetical percentage reduction in baseline transit flow).
 *
 * Gold is a separate node joined only to Financial markets, by a not-yet-established link. Keeping it apart
 * makes the absence of any link from oil, LNG or energy costs to gold visible in the drawing itself, and
 * its text states that oil disruptions do not automatically raise gold prices.
 */
import { SOURCE_UNAVAILABLE_TEXT } from '../config/constants';
import type { ConsequenceNetwork, InvestigationEvidence, NetworkEdge, NetworkNode } from './types';

const PENDING: InvestigationEvidence = { status: 'pending', sourceRecordIds: [] };

/** The gold caveat, shown on the Gold node and on its link. Exact wording is tested. */
export const GOLD_CAVEAT =
  'Oil disruptions do not automatically raise gold prices. Gold is influenced by real yields, monetary policy, currency movements and risk preferences.';

const NO_SOURCE = 'No verified source supports this link yet.';

const node = (n: Omit<NetworkNode, 'evidence'>): NetworkNode => ({ ...n, evidence: { ...PENDING } });
const edge = (e: Omit<NetworkEdge, 'evidence'>): NetworkEdge => ({ ...e, evidence: { ...PENDING } });

export const HORMUZ_NETWORK: ConsequenceNetwork = {
  nodes: [
    node({
      id: 'node-maritime',
      label: 'Maritime disruption',
      domain: 'maritime',
      classification: 'Hypothetical scenario',
      summary: 'A hypothetical reduction in ship transit through the Strait of Hormuz.',
      whyItMatters:
        'Every other step in this network starts from this assumption. It is a scenario set by the user. It is not an observed event.',
      otherFactors: [
        'How long and how widespread the disruption is',
        'Naval and diplomatic responses',
        'Whether vessels wait, reroute or sail later',
      ],
      position: { x: 0.09, y: 0.5 },
      positionNarrow: { x: 0.5, y: 0.06 },
      widthNarrow: 0.5,
    }),
    node({
      id: 'node-shipping',
      label: 'Shipping and trade',
      domain: 'trade',
      classification: 'Hypothetical scenario',
      summary: 'Vessel routing, insurance and freight arrangements.',
      whyItMatters:
        'Ships carry the energy cargoes that pass the strait. If transit were disrupted, routing, insurance and freight arrangements could change. Whether and how is an open question.',
      otherFactors: ['Availability of alternative routes', 'Insurance market conditions', 'Vessel availability', 'Policy responses'],
      position: { x: 0.29, y: 0.15 },
      positionNarrow: { x: 0.17, y: 0.21 },
    }),
    node({
      id: 'node-crude',
      label: 'Crude oil transit',
      domain: 'energy',
      classification: 'Hypothetical scenario',
      scenarioLink: 'oil',
      summary: 'The flow of crude oil shipped through the strait.',
      whyItMatters:
        'A disruption could reduce the crude oil passing through the strait. The Scenario Lab calculates a hypothetical reduction from a percentage and a duration that you set.',
      otherFactors: ['Spare pipeline or storage capacity', 'Alternative routes', 'Stock releases', 'Demand', 'Policy responses'],
      position: { x: 0.29, y: 0.5 },
      positionNarrow: { x: 0.5, y: 0.21 },
    }),
    node({
      id: 'node-lng',
      label: 'LNG transit',
      domain: 'energy',
      classification: 'Hypothetical scenario',
      scenarioLink: 'lng',
      summary: 'The flow of liquefied natural gas shipped through the strait.',
      whyItMatters:
        'A disruption could reduce the LNG passing through the strait. LNG is kept apart from crude oil because it is a different commodity with its own baseline.',
      otherFactors: ['Spare liquefaction or shipping capacity', 'Alternative supply sources', 'Storage levels', 'Demand', 'Contract terms'],
      position: { x: 0.29, y: 0.85 },
      positionNarrow: { x: 0.83, y: 0.21 },
    }),
    node({
      id: 'node-energy',
      label: 'Energy costs',
      domain: 'energy',
      classification: 'Analytical interpretation',
      summary: 'What importers and industries pay to obtain and move energy.',
      whyItMatters:
        'Reduced or delayed transit could change the cost or availability of energy for importing economies. Whether it would, and by how much, is an open question that RIPPLE does not model.',
      otherFactors: ['Stock releases', 'Demand', 'Contract and pricing terms', 'Policy responses', 'Alternative suppliers'],
      position: { x: 0.5, y: 0.5 },
      positionNarrow: { x: 0.5, y: 0.37 },
      widthNarrow: 0.5,
    }),
    node({
      id: 'node-inflation',
      label: 'Inflation and economic pressures',
      domain: 'economy',
      classification: 'Analytical interpretation',
      summary: 'Changes in the costs of goods and services, and wider economic strain.',
      whyItMatters:
        'If energy costs changed, part of the change could pass into the costs of goods and services. The size and timing depend on many factors, and RIPPLE holds no verified data on this.',
      otherFactors: [
        'How much energy production and transport use',
        'Wages and other costs',
        'Central bank and government policy',
        'Exchange rates',
      ],
      position: { x: 0.71, y: 0.2 },
      positionNarrow: { x: 0.25, y: 0.53 },
      widthNarrow: 0.44,
    }),
    node({
      id: 'node-exposure',
      label: 'Country and industry exposure',
      domain: 'exposure',
      classification: SOURCE_UNAVAILABLE_TEXT,
      summary: 'Which economies and industries depend on energy shipped through the strait.',
      whyItMatters:
        'Some economies and industries could depend more than others on energy shipped through the strait. RIPPLE holds no verified country-level data yet, so it names no economy or industry here.',
      otherFactors: ['Energy mix', 'Stocks and storage', 'Access to alternative suppliers', 'How energy-intensive an industry is'],
      position: { x: 0.71, y: 0.8 },
      positionNarrow: { x: 0.76, y: 0.53 },
      widthNarrow: 0.44,
    }),
    node({
      id: 'node-markets',
      label: 'Financial markets',
      domain: 'finance',
      classification: 'Analytical interpretation',
      summary: 'A question about how markets could respond to changes in energy costs or expectations.',
      whyItMatters:
        'Financial markets could react to changes in energy costs or to expectations about them. Which markets, in which direction and for how long are open questions. RIPPLE makes no market claim.',
      otherFactors: ['Expectations and risk preferences', 'Interest-rate and monetary policy', 'Currency movements', 'Other news at the same time'],
      position: { x: 0.91, y: 0.2 },
      positionNarrow: { x: 0.25, y: 0.69 },
      widthNarrow: 0.44,
    }),
    node({
      id: 'node-gold',
      label: 'Gold',
      domain: 'finance',
      classification: SOURCE_UNAVAILABLE_TEXT,
      summary: 'A question about one financial market. It is not a claim about a price.',
      whyItMatters: `Gold is included because it is often asked about. ${GOLD_CAVEAT}`,
      otherFactors: ['Real yields', 'Monetary policy', 'Currency movements', 'Risk preferences'],
      position: { x: 0.91, y: 0.52 },
      positionNarrow: { x: 0.25, y: 0.85 },
      widthNarrow: 0.44,
    }),
  ],
  edges: [
    edge({
      id: 'edge-maritime-shipping',
      from: 'node-maritime',
      to: 'node-shipping',
      relationship: 'hypothetical',
      mechanism: `A disruption could change how ships are routed, insured and chartered. ${NO_SOURCE}`,
      otherFactors: ['Alternative routes', 'Insurance conditions', 'Policy responses'],
    }),
    edge({
      id: 'edge-maritime-crude',
      from: 'node-maritime',
      to: 'node-crude',
      relationship: 'modelled',
      mechanism: `A disruption could reduce the crude oil passing through the strait. The Scenario Lab calculates this reduction from the percentage and duration you set. In demo mode it uses illustrative inputs. In Historical mode it shows ${SOURCE_UNAVAILABLE_TEXT}. It is a calculation, not a forecast.`,
      otherFactors: ['Spare capacity', 'Alternative routes', 'Stock releases'],
    }),
    edge({
      id: 'edge-maritime-lng',
      from: 'node-maritime',
      to: 'node-lng',
      relationship: 'modelled',
      mechanism: `A disruption could reduce the LNG passing through the strait. The Scenario Lab calculates this reduction from the percentage and duration you set. In demo mode it uses illustrative inputs. In Historical mode it shows ${SOURCE_UNAVAILABLE_TEXT}. It is a calculation, not a forecast.`,
      otherFactors: ['Spare capacity', 'Alternative supply sources', 'Storage levels'],
    }),
    edge({
      id: 'edge-shipping-energy',
      from: 'node-shipping',
      to: 'node-energy',
      relationship: 'hypothetical',
      mechanism: `Changes in routing, insurance and freight arrangements could raise or lower the cost of moving energy. ${NO_SOURCE}`,
      otherFactors: ['Freight market conditions', 'Vessel availability', 'Policy responses'],
    }),
    edge({
      id: 'edge-crude-energy',
      from: 'node-crude',
      to: 'node-energy',
      relationship: 'hypothetical',
      mechanism: `Less crude oil passing through the strait could change the cost or availability of energy for importers. ${NO_SOURCE}`,
      otherFactors: ['Spare capacity', 'Alternative routes', 'Stock releases', 'Demand'],
    }),
    edge({
      id: 'edge-lng-energy',
      from: 'node-lng',
      to: 'node-energy',
      relationship: 'hypothetical',
      mechanism: `Less LNG passing through the strait could change the cost or availability of energy for importers. ${NO_SOURCE}`,
      otherFactors: ['Spare capacity', 'Alternative supply sources', 'Storage levels', 'Demand'],
    }),
    edge({
      id: 'edge-energy-inflation',
      from: 'node-energy',
      to: 'node-inflation',
      relationship: 'hypothetical',
      mechanism: `A change in energy costs could pass into the costs of goods and services. How much, and how fast, is an open question. ${NO_SOURCE}`,
      otherFactors: ['Wages and other costs', 'Policy responses', 'Exchange rates'],
    }),
    edge({
      id: 'edge-inflation-markets',
      from: 'node-inflation',
      to: 'node-markets',
      relationship: 'hypothetical',
      mechanism: `Expectations about inflation and economic strain could influence how financial markets behave. Which markets, and how, is an open question. ${NO_SOURCE}`,
      otherFactors: ['Interest-rate and monetary policy', 'Risk preferences', 'Other news at the same time'],
    }),
    edge({
      id: 'edge-energy-exposure',
      from: 'node-energy',
      to: 'node-exposure',
      relationship: 'hypothetical',
      mechanism: `A change in energy costs or availability could matter more for some economies and industries than for others. RIPPLE holds no verified country-level data yet. ${NO_SOURCE}`,
      otherFactors: ['Energy mix', 'Stocks and storage', 'Access to alternative suppliers'],
    }),
    edge({
      id: 'edge-markets-gold',
      from: 'node-markets',
      to: 'node-gold',
      relationship: 'not-yet-established',
      mechanism: `Gold is one market that could respond to many conditions. RIPPLE has not established any link between this disruption and gold. ${GOLD_CAVEAT}`,
      otherFactors: ['Real yields', 'Monetary policy', 'Currency movements', 'Risk preferences'],
    }),
  ],
};

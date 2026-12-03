/**
 * The Strait of Hormuz case study (Task 23.2; Req 23). Content only: every visible string of the
 * investigation page and the Overview's featured card lives here.
 *
 * Content rules: no number, price, event, vessel position or named actor's intention. Quantitative
 * significance of the strait is NOT held in RIPPLE's dataset (link-only decision of Task 3.1), so it
 * appears only as an evidence-pending item with an external citation. Every item is classified, and
 * none is "Verified historical data" because no verified Source_Record is packaged yet.
 */
import { SOURCE_UNAVAILABLE_TEXT } from '../config/constants';
import type { ActiveScenario } from '../engine/types';
import { HORMUZ_NETWORK } from './hormuzNetwork';
import { NETWORK_HEADING, NETWORK_LEAD } from './networkText';
import type { Investigation, InvestigationEvidence, InvestigationItem, InvestigationClassification } from './types';

/** Route of the case-study page, under the same shell as the four Views. */
export const HORMUZ_INVESTIGATION_PATH = '/investigations/hormuz';

export const HORMUZ_TITLE = 'Strait of Hormuz: What happens when a major energy chokepoint is disrupted?';

/** The EIA publication recorded in docs/data-sources.md. Cited as a link only; no figure is copied. */
export const EIA_CHOKEPOINTS_URL = 'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints';

const PENDING: InvestigationEvidence = { status: 'pending', sourceRecordIds: [] };

const item = (id: string, classification: InvestigationClassification, text: string): InvestigationItem => ({
  id,
  text,
  classification,
  evidence: { ...PENDING },
});

/** Notice shown beside every item whose evidence is pending (Req 23.4). */
export const EVIDENCE_PENDING_TEXT = 'Evidence pending: no verified source is recorded for this statement.';

/** Notice shown once for a section when every statement in it is evidence-pending (Req 23.4). */
export const EVIDENCE_PENDING_SECTION_TEXT =
  'Evidence pending for every statement in this section: no verified source is recorded for any of them.';

/** Notice shown beside an item whose evidence is verified. */
export const EVIDENCE_VERIFIED_TEXT = 'Verified source records:';

export const SOURCE_UNAVAILABLE_CITATION_NOTE =
  `${SOURCE_UNAVAILABLE_TEXT} in RIPPLE's dataset \u2014 see the cited publication.`;

export const NEW_TAB_HINT = '(opens in a new tab)';

/** One line per label, shown at the top of the page so a reader knows what each badge means. */
export const CLASSIFICATION_LEGEND: Record<InvestigationClassification, string> = {
  'Verified historical data': 'Recorded in a cited source for a stated period.',
  'Illustrative demo': 'A fictional value used only in demo mode.',
  'Analytical interpretation': 'A question or a reading of events. It is not an established fact.',
  'Hypothetical scenario': 'An assumption set by the user or by this page. It predicts nothing.',
  [SOURCE_UNAVAILABLE_TEXT]: 'RIPPLE holds no verified source for this.',
};

export const LEGEND_HEADING = 'How to read the labels on this page';

export const BACK_TO_OVERVIEW_LABEL = 'Back to the Overview';

export const SCENARIO_SUMMARY_PREFIX = 'Current scenario:';

const SCOPE_TEXT: Record<ActiveScenario['commodityScope'], string> = {
  oil: 'crude oil',
  lng: 'LNG',
  both: 'crude oil and LNG',
};

/** Read-only summary of the Active_Scenario, built from state. The only place a number can appear on the page. */
export function scenarioSummaryText(scenario: ActiveScenario): string {
  return `${SCENARIO_SUMMARY_PREFIX} a hypothetical ${scenario.magnitudePercent}% reduction in baseline transit flow for ${scenario.durationDays} days, for ${SCOPE_TEXT[scenario.commodityScope]}.`;
}

/** Overview featured-investigation card. */
export const HORMUZ_FEATURED = {
  kicker: 'Featured investigation',
  title: HORMUZ_TITLE,
  summary:
    'Follow one hypothetical event from geography to economic questions. Every statement is labelled, and nothing is presented as established unless a verified source supports it.',
  cta: 'Open the investigation',
} as const;

export const OVERVIEW_EXPLORE_CTA = 'Open the map in Explore';
export const OVERVIEW_SCENARIO_CTA = 'Try the scenario in Scenario Lab';

export const HORMUZ_INVESTIGATION: Investigation = {
  id: 'hormuz',
  title: HORMUZ_TITLE,
  summary:
    'This page follows one hypothetical event from geography to economic questions. Every statement carries a label, and nothing is presented as established unless a verified source supports it.',
  region: { name: 'Strait of Hormuz', mapPath: '/explore' },
  network: HORMUZ_NETWORK,
  sections: [
    {
      id: 'event',
      heading: 'What is being examined?',
      accent: 'orbital',
      items: [
        item(
          'event-framing',
          'Hypothetical scenario',
          'This page examines a hypothetical disruption of transit through the Strait of Hormuz. It does not claim that any disruption is happening now.',
        ),
        item(
          'event-method',
          'Analytical interpretation',
          'The questions below are open. RIPPLE separates what is known from what is uncertain or disputed, and it does not present a possibility as a fact.',
        ),
      ],
    },
    {
      id: 'location',
      heading: 'Why does this location matter?',
      accent: 'earth',
      items: [
        item(
          'location-geography',
          SOURCE_UNAVAILABLE_TEXT,
          'The Strait of Hormuz connects the Persian Gulf with the Gulf of Oman and the Arabian Sea.',
        ),
        {
          ...item(
            'location-significance',
            SOURCE_UNAVAILABLE_TEXT,
            "How much of the world's oil and LNG transit uses the strait is not held in RIPPLE's dataset.",
          ),
          citation: { label: 'U.S. Energy Information Administration: World Oil Transit Chokepoints', href: EIA_CHOKEPOINTS_URL },
        },
      ],
      links: [
        {
          kind: 'internal',
          label: 'View the strait on the map',
          description: 'The Explore View shows the region on the interactive map.',
          path: '/explore',
        },
      ],
    },
    {
      id: 'motives',
      heading: 'What are the possible political and strategic explanations?',
      accent: 'orbital',
      lead: 'These are questions investigators ask, not claims. When verified sources become available, competing interpretations will be shown side by side with their sources.',
      items: [
        item('motives-incentives', 'Analytical interpretation', 'What incentives could lead a state to threaten transit through a strait?'),
        item('motives-naval', 'Analytical interpretation', 'How might naval security arrangements affect transit?'),
        item(
          'motives-legal',
          'Analytical interpretation',
          'Which legal or diplomatic disputes could bear on who may pass, and under what rules?',
        ),
        item(
          'motives-commercial',
          'Analytical interpretation',
          'How could shipowners, charterers and insurers respond to a perceived threat?',
        ),
      ],
    },
    {
      id: 'economy',
      heading: 'Which economic systems could be affected?',
      accent: 'economic',
      lead: 'Each item names a system that could be involved in a hypothetical disruption. None states a direction or a size.',
      items: [
        item(
          'economy-transit',
          'Hypothetical scenario',
          'Crude oil and LNG transit: shipments through the strait could be delayed, redirected or halted.',
        ),
        item(
          'economy-shipping',
          'Hypothetical scenario',
          'Shipping and freight: vessel routing, insurance and freight arrangements could change. Whether and how is an open question.',
        ),
        item(
          'economy-supply',
          'Hypothetical scenario',
          'Energy supply to importing economies: some economies could depend more than others on energy shipped through the strait. RIPPLE holds no verified country-level data yet.',
        ),
        item(
          'economy-prices',
          'Analytical interpretation',
          'Downstream prices and inflation: whether a disruption would change them, and by how much, is an open question.',
        ),
        item(
          'economy-markets',
          'Analytical interpretation',
          'Financial markets, including gold: this is an open question. Gold depends on monetary policy, real yields, currencies and risk preferences, and it has no automatic relationship with oil.',
        ),
      ],
    },
    {
      id: 'network',
      heading: NETWORK_HEADING,
      accent: 'economic',
      lead: NETWORK_LEAD,
      items: [],
      widget: 'consequence-network',
    },
    {
      id: 'known',
      heading: 'What is known, uncertain or disputed?',
      accent: 'alert',
      items: [],
      groups: [
        {
          id: 'known-group',
          title: 'Known',
          items: [
            item('known-baseline', SOURCE_UNAVAILABLE_TEXT, 'RIPPLE holds no verified transit baseline for oil or LNG yet.'),
            item('known-demo', 'Illustrative demo', 'The demo mode uses fictional values. They are not measurements.'),
          ],
        },
        {
          id: 'uncertain-group',
          title: 'Uncertain',
          items: [
            item('uncertain-occurrence', 'Analytical interpretation', 'Whether any disruption would occur, and what would cause it.'),
            item('uncertain-scale', 'Analytical interpretation', 'How large, how long and how widespread a disruption would be.'),
            item('uncertain-response', 'Analytical interpretation', 'How shippers, insurers and governments would respond.'),
            item(
              'uncertain-reach',
              'Analytical interpretation',
              'Whether and how any effect would reach prices, inflation or financial markets.',
            ),
          ],
        },
        {
          id: 'disputed-group',
          title: 'Disputed',
          items: [
            item(
              'disputed-motives',
              'Analytical interpretation',
              'Competing explanations of political and strategic motives. None is shown because no verified sources are loaded.',
            ),
            item(
              'disputed-spread',
              'Analytical interpretation',
              'Competing views on how far a disruption would spread through the economy.',
            ),
          ],
        },
      ],
    },
    {
      id: 'scenario',
      heading: 'Explore the scenario',
      accent: 'action',
      lead: 'The Scenario Lab applies a hypothetical percentage reduction in baseline transit flow. It is a calculation, not a forecast.',
      items: [
        item(
          'scenario-demo',
          'Illustrative demo',
          'Illustrative calculations use fictional demo data. They are not measurements and describe no real flow or economy.',
        ),
        item(
          'scenario-historical',
          SOURCE_UNAVAILABLE_TEXT,
          `In Historical mode the Scenario Lab shows ${SOURCE_UNAVAILABLE_TEXT} until a verified baseline is loaded.`,
        ),
      ],
      widget: 'scenario-summary',
      links: [
        {
          kind: 'internal',
          label: 'Open the Scenario Lab with illustrative demo data',
          description: 'Switches to Illustrative demo mode and keeps the scenario above.',
          path: '/scenario-lab',
          forceMode: 'demo',
        },
      ],
    },
  ],
};

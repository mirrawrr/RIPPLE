/**
 * Visible copy shared by every consequence network (Task 23.3; Req 23.5 to 23.8). No number, price or
 * correlation. The statement that links are possible mechanisms and not predictions is prominent above the network.
 */
import type { NetworkDomain, NetworkRelationship } from './types';

export const NETWORK_HEADING = 'How could the effects spread?';

export const NETWORK_LEAD =
  'The links below are possible transmission mechanisms, not predictions. Each one says how an effect could pass from one system to another, how well it is supported and what else could change the outcome.';

export const NETWORK_EMPTY_TEXT = 'No consequence network is available for this investigation yet. Nothing is drawn.';

export const NETWORK_ALL_PENDING_TEXT =
  'Evidence pending for every node and relationship in this network: no verified source is recorded for any of them.';

export const NETWORK_NONE_OBSERVED_TEXT = 'No relationship in this network is observed: none has a verified source.';

export const NETWORK_DEMO_NOTE =
  'Numbers appear only on the crude oil and LNG nodes, and only as the Scenario Lab calculates them from illustrative demo data.';

export const NETWORK_HINT =
  'Select a node to see why it may matter. Use the arrow keys to move between nodes, Enter or Space to select and Escape to clear.';

export const NETWORK_LEGEND_HEADING = 'How to read the network';
export const NETWORK_RELATIONSHIP_COLUMN = 'Relationship types (line style)';
export const NETWORK_DOMAINS_HEADING = 'Node areas (border colour)';
export const NETWORK_PENDING_TAG = 'Pending';
export const NETWORK_PENDING_TAG_MEANING = 'Pending: no verified source is recorded for the node. Its border is dashed.';

export const RELATIONSHIP_LABEL: Record<NetworkRelationship, string> = {
  observed: 'Observed',
  modelled: 'Modelled',
  hypothetical: 'Hypothetical',
  'not-yet-established': 'Not yet established',
};

export const RELATIONSHIP_LINE_STYLE: Record<NetworkRelationship, string> = {
  observed: 'Heavy solid line',
  modelled: 'Solid line',
  hypothetical: 'Dashed line',
  'not-yet-established': 'Dotted line',
};

export const RELATIONSHIP_DEFINITION: Record<NetworkRelationship, string> = {
  observed: 'Seen in a cited, verified source for a stated period.',
  modelled: 'Calculated by the Scenario Lab from a percentage you set. It is a calculation, not a forecast.',
  hypothetical: 'A possible mechanism. No verified source supports it yet.',
  'not-yet-established': 'A question RIPPLE cannot yet answer. No link is claimed.',
};

export const DOMAIN_LABEL: Record<NetworkDomain, string> = {
  maritime: 'Maritime',
  trade: 'Trade',
  energy: 'Energy',
  economy: 'Economy',
  finance: 'Finance',
  exposure: 'Exposure',
};

export const DETAIL_EMPTY_HEADING = 'Nothing selected';
export const DETAIL_EMPTY_TEXT = 'Select a node or a relationship to read why it may matter, what else could change the outcome and how well it is supported.';
export const DETAIL_WHY = 'Why this may matter';
export const DETAIL_RELATIONSHIPS = 'Relationships';
export const DETAIL_FACTORS = 'Other factors that could change the outcome';
export const DETAIL_EVIDENCE = 'Evidence';
export const DETAIL_SCENARIO = 'Scenario link';
export const DETAIL_MECHANISM = 'Possible mechanism';
export const DETAIL_SHOW_EVIDENCE = 'Show evidence';
export const DETAIL_SHOW_RELATIONSHIP = 'Show relationship';
export const DETAIL_SHOW_NODE = 'Show node';

export const SCENARIO_DAILY_NAME = 'Hypothetical daily flow reduction';
export const SCENARIO_CUMULATIVE_NAME = 'Hypothetical cumulative flow reduction';
export const SCENARIO_OUT_OF_SCOPE_TEXT = 'This commodity is outside the current scenario. Change the scenario scope in the Scenario Lab to include it.';
export const SCENARIO_DEMO_NOTE = 'Calculated by the Scenario Lab from fictional demo data. It is not a measurement or a forecast.';
export const SCENARIO_HISTORICAL_NOTE = 'No numbers are shown here until a verified baseline is loaded.';
export const SCENARIO_OPEN_LAB = 'Open the Scenario Lab';
export const SCENARIO_TRY_DEMO = 'Try the Scenario Lab with illustrative demo data';
export const SCENARIO_LOADING_TEXT = 'Loading data';

export const TEXT_LIST_SUMMARY = 'Read the network as a text list';
export const TEXT_LIST_NODES = 'Nodes';
export const TEXT_LIST_EDGES = 'Relationships';

/** Phrases for a relationship seen from one of its nodes. */
export const OUTGOING_PREFIX = 'May lead to';
export const INCOMING_PREFIX = 'Could be affected by';

/**
 * Task 9.1: ScenarioControls. Node environment (no DOM library): markup via renderToString, state
 * behaviour via the real provider reducer that the controls dispatch to.
 */
import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  CONTROL_LABELS,
  HYPOTHETICAL_REDUCTION_STATEMENT,
  SCENARIO_DEFAULTS,
} from '../config/constants';
import { ModeProvider } from '../state/ModeProvider';
import { ScenarioProvider } from '../state/ScenarioProvider';
import {
  createInitialScenarioState,
  scenarioActions,
  scenarioReducer,
  type ScenarioAction,
  type ScenarioState,
} from '../state/scenarioReducer';
import { ScenarioControls, ScenarioControlsView, controlErrorAnnouncement } from './ScenarioControls';

const noop = () => {};
const viewHtml = (state: ScenarioState) =>
  renderToString(
    <ScenarioControlsView
      scenario={state.scenario}
      drafts={state.drafts}
      errors={state.errors}
      onMagnitude={noop}
      onDuration={noop}
      onScope={noop}
      onReset={noop}
    />,
  );
const run = (...actions: ScenarioAction[]) => actions.reduce(scenarioReducer, createInitialScenarioState());
const MAG_ERR = `${CONTROL_LABELS.magnitudePercent} must be a whole number from 0 to 100.`;
const DUR_ERR = `${CONTROL_LABELS.durationDays} must be a whole number from 1 to 365.`;

describe('ScenarioControls markup', () => {
  const html = renderToString(
    <ModeProvider>
      <ScenarioProvider>
        <ScenarioControls />
      </ScenarioProvider>
    </ModeProvider>,
  );

  it('renders the exact labels bound to their controls, with defaults 25 / 7 / both', () => {
    expect(html).toMatch(new RegExp(`<label for="([^"]+)">${CONTROL_LABELS.magnitudePercent}</label>`));
    expect(html).toMatch(new RegExp(`<label for="([^"]+)">${CONTROL_LABELS.durationDays.replace(/[()]/g, '\\$&')}</label>`));
    expect(html).toContain(`<legend>${CONTROL_LABELS.commodityScope}</legend>`);
    expect(html).toMatch(/type="text"[^>]*value="25"|value="25"[^>]*type="text"/);
    expect(html).toMatch(/type="text"[^>]*value="7"|value="7"[^>]*type="text"/);
    expect(html).not.toContain('aria-invalid');
  });

  it('has a scope radio group with oil, lng and both, "both" checked', () => {
    expect(html).toContain('<fieldset');
    expect((html.match(/type="radio"/g) ?? []).length).toBe(3);
    for (const v of ['oil', 'lng', 'both']) expect(html).toMatch(new RegExp(`type="radio"[^>]*value="${v}"`));
    expect(html).toMatch(/value="both"[^>]*checked|checked[^>]*value="both"/);
    expect((html.match(/checked/g) ?? []).length).toBe(1);
  });

  it('shows the Hypothetical Class_Label beside each of the three controls', () => {
    expect((html.match(/data-class="Hypothetical"/g) ?? []).length).toBe(3);
    // Each label is adjacent to its control, not in the heading or statement.
    expect(html).toMatch(/<\/label> <span class="class-label"[^>]*>Hypothetical<\/span><br\/><input/);
    expect(html).toMatch(/<\/fieldset> <span class="class-label"[^>]*>Hypothetical<\/span>/);
  });

  it('always shows the exact hypothetical-reduction statement', () => {
    expect(HYPOTHETICAL_REDUCTION_STATEMENT).toBe(
      'Disruption magnitude is a hypothetical percentage reduction in baseline transit flow, not a measured reduction in physical capacity. This scenario does not predict any event.',
    );
    expect(html).toContain(HYPOTHETICAL_REDUCTION_STATEMENT);
    expect(viewHtml(run(scenarioActions.setMagnitude('x')))).toContain(HYPOTHETICAL_REDUCTION_STATEMENT);
  });

  it('has a native reset button', () => {
    expect(html).toMatch(/<button type="button">Reset scenario<\/button>/);
  });
});

describe('ScenarioControls state behaviour (through the provider reducer)', () => {
  it('valid magnitude, duration and scope update the Active_Scenario', () => {
    const s = run(scenarioActions.setMagnitude('40'), scenarioActions.setDuration('30'), scenarioActions.setScope('lng'));
    expect(s.scenario).toEqual({ magnitudePercent: 40, durationDays: 30, commodityScope: 'lng' });
    expect(run(scenarioActions.setScope('oil')).scenario.commodityScope).toBe('oil');
    expect(run(scenarioActions.setScope('lng'), scenarioActions.setScope('both')).scenario.commodityScope).toBe('both');
  });

  it('invalid entry keeps the rejected text, retains the last valid value, and shows aria-invalid and aria-describedby with the exact message', () => {
    const s = run(scenarioActions.setMagnitude('40'), scenarioActions.setMagnitude('abc'));
    expect(s.scenario.magnitudePercent).toBe(40);
    expect(s.errors.magnitudePercent).toBe(MAG_ERR);
    const html = viewHtml(s);
    expect(html).toContain('value="abc"');
    expect(html).toContain('aria-invalid="true"');
    const id = /aria-describedby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`<p id="${id}" class="control-error">${MAG_ERR}</p>`);
    // Duration is untouched.
    const dur = viewHtml(run(scenarioActions.setDuration('400')));
    expect(dur).toContain('value="400"');
    expect(dur).toContain(DUR_ERR);
  });

  it('announces the exact error text', () => {
    const s = run(scenarioActions.setMagnitude('101'));
    expect(controlErrorAnnouncement(s.errors)).toBe(MAG_ERR);
    expect(controlErrorAnnouncement(createInitialScenarioState().errors)).toBe('');
    expect(readFileSync('src/components/ScenarioControls.tsx', 'utf8')).toMatch(/planErrorAnnouncement\(previousErrors\.current, errors\)/);
  });

  it('the next valid entry clears the message, aria-invalid and aria-describedby', () => {
    const bad = run(scenarioActions.setMagnitude('abc'));
    expect(viewHtml(bad)).toContain('aria-invalid="true"');
    const good = scenarioReducer(bad, scenarioActions.setMagnitude('55'));
    const html = viewHtml(good);
    expect(good.scenario.magnitudePercent).toBe(55);
    expect(html).not.toContain('aria-invalid');
    expect(html).not.toContain('aria-describedby');
    expect(html).not.toContain('control-error');
    expect(controlErrorAnnouncement(good.errors)).toBe('');
  });

  it('reset restores 25 / 7 / both and clears errors and rejected drafts', () => {
    const s = run(
      scenarioActions.setMagnitude('abc'),
      scenarioActions.setDuration('0'),
      scenarioActions.setScope('oil'),
      scenarioActions.reset(),
    );
    expect(s.scenario).toEqual(SCENARIO_DEFAULTS);
    expect(s.errors).toEqual({});
    expect(s.drafts).toEqual({});
    const html = viewHtml(s);
    expect(html).toContain('value="25"');
    expect(html).toContain('value="7"');
    expect(html).not.toContain('aria-invalid');
  });
});

describe('ScenarioControls wiring', () => {
  const src = readFileSync('src/components/ScenarioControls.tsx', 'utf8');

  it('dispatches only through the provider and never touches the URL, validation or storage', () => {
    expect(src).toMatch(/useScenario\(\)/);
    expect(src).not.toMatch(/useSearchParams|useNavigate|history\.|location\.|window\.|localStorage|sessionStorage/);
    expect(src).not.toMatch(/validateIntegerInRange|validateCommodityScope/);
  });

  it('uses native fieldset, legend, labels and radio inputs', () => {
    expect(src).toMatch(/<fieldset/);
    expect(src).toMatch(/<legend>/);
    expect(src).toMatch(/htmlFor=/);
    expect(src).toMatch(/type="radio"/);
  });
});

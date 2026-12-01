/**
 * Task 9.1 accessibility correction: control errors reach the shell's single live region, each
 * rejection is announceable (even identical text), and a control only clears its own announcement.
 * Node environment (effects do not run): behaviour is checked through the pure announcer state,
 * the real reducer, the pure planner the component uses, and source structure for the wiring.
 */
import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CONTROL_LABELS } from '../config/constants';
import { ModeProvider } from '../state/ModeProvider';
import { ScenarioProvider } from '../state/ScenarioProvider';
import {
  createInitialScenarioState,
  scenarioActions as A,
  scenarioReducer,
  type ScenarioAction,
  type ScenarioState,
} from '../state/scenarioReducer';
import {
  AnnouncerProvider,
  INITIAL_ANNOUNCEMENT,
  announceNext,
  clearOwn,
  useAnnounce,
  type AnnouncementState,
  type Announcer,
} from './AnnouncerContext';
import { LiveRegion } from './LiveRegion';
import { ScenarioControls, planErrorAnnouncement } from './ScenarioControls';

const MAG_ERR = `${CONTROL_LABELS.magnitudePercent} must be a whole number from 0 to 100.`;

/** Mirrors what AppShell does (same pure helpers) and what ScenarioControls' effect does with a plan. */
function harness() {
  let live: AnnouncementState = INITIAL_ANNOUNCEMENT;
  const history: AnnouncementState[] = [];
  const announcer: Announcer = {
    announce: (m) => {
      live = announceNext(live, m);
      history.push(live);
      return live.seq;
    },
    clear: (seq) => {
      live = clearOwn(live, seq);
    },
  };
  let state: ScenarioState = createInitialScenarioState();
  let own: number | undefined;
  const dispatch = (action: ScenarioAction) => {
    const next = scenarioReducer(state, action);
    const plan = planErrorAnnouncement(state.errors, next.errors);
    state = next;
    if (plan.kind === 'announce') own = announcer.announce(plan.text);
    else if (plan.kind === 'clear' && own !== undefined) announcer.clear(own);
  };
  return { announcer, dispatch, live: () => live, history };
}

describe('announcer state', () => {
  it('first invalid entry announces the exact error text', () => {
    const h = harness();
    h.dispatch(A.setMagnitude('abc'));
    expect(h.live().text).toBe(MAG_ERR);
    expect(h.history).toHaveLength(1);
  });

  it('consecutive identical rejections each announce, with distinct seq', () => {
    const h = harness();
    h.dispatch(A.setMagnitude('abc'));
    h.dispatch(A.setMagnitude('abd')); // different input, identical error text
    h.dispatch(A.setMagnitude('abe'));
    expect(h.history.map((s) => s.text)).toEqual([MAG_ERR, MAG_ERR, MAG_ERR]);
    expect(new Set(h.history.map((s) => s.seq)).size).toBe(3);
  });

  it('repeating the very same raw input is not a new rejection event', () => {
    const h = harness();
    h.dispatch(A.setMagnitude('abc'));
    h.dispatch(A.setMagnitude('abc'));
    expect(h.history).toHaveLength(1);
  });

  it('a valid correction clears its own error announcement', () => {
    const h = harness();
    h.dispatch(A.setMagnitude('abc'));
    h.dispatch(A.setMagnitude('55'));
    expect(h.live().text).toBe('');
  });

  it('reset clears its own error announcement', () => {
    const h = harness();
    h.dispatch(A.setDuration('999'));
    expect(h.live().text).not.toBe('');
    h.dispatch(A.reset());
    expect(h.live().text).toBe('');
  });

  it('an unrelated announcement made after the control error survives the clear', () => {
    for (const unrelated of ['Explore', 'Corrected URL parameters: mode reset to historical', 'Demo mode on']) {
      const h = harness();
      h.dispatch(A.setMagnitude('abc'));
      h.announcer.announce(unrelated); // view change / URL correction / mode change
      h.dispatch(A.setMagnitude('55')); // valid correction clears the field error
      expect(h.live().text).toBe(unrelated);
      h.dispatch(A.setMagnitude('abc'));
      h.announcer.announce(unrelated);
      h.dispatch(A.reset());
      expect(h.live().text).toBe(unrelated);
    }
  });

  it('plans nothing for the same errors object (re-render) or when nothing was in error', () => {
    const s = scenarioReducer(createInitialScenarioState(), A.setMagnitude('abc'));
    expect(planErrorAnnouncement(s.errors, s.errors)).toEqual({ kind: 'none' });
    const ok = scenarioReducer(createInitialScenarioState(), A.setMagnitude('40'));
    expect(planErrorAnnouncement({}, ok.errors)).toEqual({ kind: 'none' });
  });
});

describe('AnnouncerContext', () => {
  it('routes useAnnounce() to the provider sink', () => {
    const h = harness();
    let got: Announcer | undefined;
    function Probe() {
      got = useAnnounce();
      return null;
    }
    renderToString(
      <AnnouncerProvider value={h.announcer}>
        <Probe />
      </AnnouncerProvider>,
    );
    got!.announce('Hello');
    expect(h.live().text).toBe('Hello');
  });

  it('is a safe no-op outside a provider', () => {
    let got: Announcer | undefined;
    function Probe() {
      got = useAnnounce();
      return null;
    }
    renderToString(<Probe />);
    expect(() => {
      got!.clear(got!.announce('x'));
    }).not.toThrow();
  });
});

describe('ScenarioControls wiring', () => {
  it('does not announce on initial render', () => {
    const calls: string[] = [];
    const announcer: Announcer = { announce: (m) => (calls.push(m), 1), clear: () => calls.push('clear') };
    renderToString(
      <AnnouncerProvider value={announcer}>
        <ModeProvider>
          <ScenarioProvider>
            <ScenarioControls />
          </ScenarioProvider>
        </ModeProvider>
      </AnnouncerProvider>,
    );
    expect(calls).toEqual([]);
    const src = readFileSync('src/components/ScenarioControls.tsx', 'utf8');
    expect(src).toMatch(/useRef\(errors\)/); // mount-time errors are the baseline (StrictMode safe)
  });

  it('onAnnounce overrides the context sink and bypasses it', () => {
    const src = readFileSync('src/components/ScenarioControls.tsx', 'utf8');
    expect(src).toMatch(/ownSeq\.current = onAnnounce \? undefined : contextAnnounce\(plan\.text\)/);
    expect(src).toMatch(/onAnnounce\?\.\(plan\.text\)/);
    expect(src).toMatch(/if \(onAnnounce\) onAnnounce\(''\);\s*else if \(ownSeq\.current !== undefined\) contextClear/);
  });
});

describe('AppShell and LiveRegion wiring', () => {
  const shell = readFileSync('src/components/AppShell.tsx', 'utf8');

  it('keeps one LiveRegion, fed by the same state every announcement goes through', () => {
    expect((shell.match(/<LiveRegion /g) ?? []).length).toBe(1);
    expect(shell).toMatch(/<LiveRegion message=\{announcement\} nonce=\{announcementSeq\} \/>/);
    expect(shell).toMatch(/<AnnouncerProvider value=\{announcer\}>[\s\S]*<Outlet \/>[\s\S]*<\/AnnouncerProvider>/);
    expect(shell).toMatch(/announce: setAnnouncement/);
  });

  it('LiveRegion re-keys its text node on a new nonce and renders as before without one', () => {
    const a = renderToString(<LiveRegion message="Hi" nonce={1} />);
    expect(a).toContain('aria-live="polite"');
    expect(a).toContain('data-seq="1"');
    expect(a).toContain('Hi');
    const b = renderToString(<LiveRegion message="Hi" />);
    expect(b).toContain('Hi');
    expect(b).not.toContain('data-seq');
  });
});

import { Link, useLocation } from 'react-router-dom';
import { navigationTarget } from '../../state/urlSync';
import { useScenario } from '../../state/ScenarioProvider';
import { NEW_TAB_HINT } from '../../investigations/hormuz';
import type { InvestigationLink } from '../../investigations/types';
import { CallToActionLink } from '../CallToActionLink';

/** Opens the target in demo mode and keeps the Active_Scenario and unrelated parameters. */
export function DemoModeLink({ to, children, className = 'cta-primary' }: { to: string; children: string; className?: string }) {
  const { scenario } = useScenario();
  const { search } = useLocation();
  return (
    <Link className={className} to={navigationTarget(to, search, scenario, 'demo')}>
      {children}
    </Link>
  );
}

/** A call to action with a one-line description. Internal links keep the scenario and mode. */
export function InvestigationLinkView({ link }: { link: InvestigationLink }) {
  return (
    <li className="investigation-link">
      {link.kind === 'external' ? (
        <a className="cta-primary" href={link.href} target="_blank" rel="noopener noreferrer">
          {link.label} <span>{NEW_TAB_HINT}</span>
        </a>
      ) : link.forceMode === 'demo' ? (
        <DemoModeLink to={link.path}>{link.label}</DemoModeLink>
      ) : (
        <CallToActionLink className="cta-primary" to={link.path}>
          {link.label}
        </CallToActionLink>
      )}
      <span className="investigation-link-description">{link.description}</span>
    </li>
  );
}

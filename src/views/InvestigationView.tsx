import { InvestigationPage } from '../components/investigation';
import { HORMUZ_INVESTIGATION } from '../investigations/hormuz';

/** Case-study route (Task 23.2; Req 23). The page renders from content data, so another region is a new module. */
export function InvestigationView() {
  return <InvestigationPage investigation={HORMUZ_INVESTIGATION} />;
}

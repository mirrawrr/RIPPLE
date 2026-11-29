import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useNavigationTarget } from '../state/useNavigationTarget';

/**
 * In-app call-to-action link (Req 22.13). Every CTA that moves to another path uses this, so the
 * scenario and mode are carried from state, exactly as in the Navigation_Bar.
 */
export function CallToActionLink({ to, children }: { to: string; children: ReactNode }) {
  const target = useNavigationTarget();
  return <Link to={target(to)}>{children}</Link>;
}

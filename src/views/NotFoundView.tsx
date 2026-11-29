import { useLocation } from 'react-router-dom';
import { NotFoundNotice } from '../components/NotFoundNotice';
import { OverviewView } from './OverviewView';

/** Catch-all (Req 1.7): the Overview plus a notice naming the requested path. No redirect. */
export function NotFoundView() {
  const { pathname } = useLocation();
  return (
    <>
      <NotFoundNotice path={pathname} />
      <OverviewView />
    </>
  );
}

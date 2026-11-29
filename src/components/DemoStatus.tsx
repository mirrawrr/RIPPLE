import { DEMO_DATA_UNAVAILABLE_TEXT } from '../config/constants';
import { useDemoDataset } from '../data/DemoDatasetProvider';

type DemoLoadState = ReturnType<typeof useDemoDataset>;

/**
 * Demo_Dataset load state (Req 22.12). On failure: the Demo_Data_Unavailable text and an error naming
 * the file; the app stays in demo mode and no Curated value is substituted. While loading: a brief
 * status. Idle (Historical mode) and ready render nothing here.
 */
export function DemoStatusMessage({ demo }: { demo: DemoLoadState }) {
  if (demo.status === 'loading') return <p className="notice notice-demo-loading">Loading demo data</p>;
  if (demo.status !== 'error') return null;
  return (
    <div className="notice notice-demo-error">
      <p>{DEMO_DATA_UNAVAILABLE_TEXT}</p>
      <p>Could not load the demo data file. {demo.error}</p>
    </div>
  );
}

/** Rendered in <main>; reads the DemoDatasetProvider state. */
export function DemoStatus() {
  return <DemoStatusMessage demo={useDemoDataset()} />;
}

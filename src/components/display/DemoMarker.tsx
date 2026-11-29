import { DEMO_MARKER } from '../../config/constants';

/** Demo_Marker (Req 22.6). Not a Class_Label: separate component, no class-label markup. */
export function DemoMarker() {
  return <span className="demo-marker">{DEMO_MARKER}</span>;
}

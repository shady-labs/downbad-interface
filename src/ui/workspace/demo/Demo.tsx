import { useState } from 'react';
import { createDemo } from './demoModel.ts';
import Workspace from '../Workspace.tsx';

export default function Demo() {
  const [demo] = useState(() => createDemo(new URLSearchParams(location.search).has('outage')));
  return <Workspace demo={demo} />;
}

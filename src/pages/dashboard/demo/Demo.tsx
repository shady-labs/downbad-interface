import { useState } from 'react';
import { createDemo } from './demoModel.ts';
import Dashboard from '../Dashboard.tsx';

export default function Demo() {
  const [demo] = useState(() =>
    createDemo(new URLSearchParams(location.search).has('outage')),
  );
  return <Dashboard demo={demo} />;
}

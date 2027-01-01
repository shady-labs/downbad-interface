import { useState } from 'react';
import { Button } from '../ui/shadcn/button.tsx';

export function DiagnosticCopy({
  report,
  label = 'Copy for AI',
}: {
  report: string;
  label?: string;
}) {
  const [notice, setNotice] = useState('');
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        type="button"
        title="Copy a diagnostic report without names, URLs or free text"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(report);
            setNotice('Copied · names and free text omitted');
          } catch {
            setNotice(
              'Clipboard access denied. Allow clipboard access and retry.',
            );
          }
        }}
      >
        {label}
      </Button>
      <small role="status">{notice}</small>
    </>
  );
}

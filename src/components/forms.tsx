import { useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { errorMessage } from '../shared/http.ts';
import { Alert, AlertDescription } from '../ui/shadcn/alert.tsx';
import { Label } from '../ui/shadcn/label.tsx';
import { Button } from '../ui/shadcn/button.tsx';
import { Textarea } from '../ui/shadcn/input.tsx';
export function ActionForm({
  submit,
  label,
  children,
  close,
  disabled,
  cancelLabel,
  secondary = false,
  danger = false,
}: {
  submit(data: FormData): Promise<void>;
  label: string | null;
  cancelLabel?: string;
  children: ReactNode;
  close?(): void;
  disabled?: boolean;
  /** For an alternative to the screen's main action. */
  secondary?: boolean;
  /** For a confirm that deletes or removes something: the coral button. */
  danger?: boolean;
}) {
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!label || disabled || inFlight.current) return;
    const data = new FormData(event.currentTarget);
    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      await submit(data);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }
  return (
    <form onSubmit={onSubmit}>
      {children}
      {error && (
        <Alert variant="destructive" role="alert" className="my-3">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="actions end">
        {/* With nothing to submit, the page's own back link is the way out. */}
        {close && label && (
          <Button type="button" variant="ghost" onClick={close}>
            {cancelLabel ?? 'Cancel'}
          </Button>
        )}
        {label && (
          <Button
            variant={danger ? 'danger' : secondary ? 'secondary' : 'primary'}
            disabled={pending || disabled}
          >
            {pending ? 'Working…' : label}
          </Button>
        )}
      </div>
    </form>
  );
}

export const field = (data: FormData, name: string) =>
  String(data.get(name) ?? '');
export function CopyValue({ label, value }: { label: string; value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [notice, setNotice] = useState('');
  return (
    <>
      <Label className="grid gap-1.5">
        {label}
        <Textarea ref={ref} readOnly value={value} rows={3} />
      </Label>
      <Button
        variant="secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setNotice('Copied');
          } catch {
            ref.current?.select();
            setNotice('Select and copy this value manually.');
          }
        }}
      >
        Copy
      </Button>{' '}
      <span role="status">{notice}</span>
    </>
  );
}

export function CodeSnippet({ code }: { code: string }) {
  const [notice, setNotice] = useState('');
  return (
    <div className="p-[.8rem] m-0 rounded-md bg-background [overflow-wrap:anywhere] [font:500_.8rem/1.6_var(--mono)] [&_pre]:whitespace-pre-wrap [&_pre]:m-[0_0_.7rem] [&_code]:[font:inherit] [&_small]:ml-2">
      <pre>
        <code>{code}</code>
      </pre>
      <Button
        variant="secondary"
        size="sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setNotice('Copied');
          } catch {
            setNotice('Select the text to copy manually.');
          }
        }}
      >
        Copy
      </Button>
      <small role="status">{notice}</small>
    </div>
  );
}

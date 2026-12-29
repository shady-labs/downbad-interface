import { useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Textarea } from '../ui/controls.tsx';
import { errorMessage } from '../shared/http.ts';
export function ActionForm({
  submit,
  label,
  children,
  close,
  disabled,
  cancelLabel,
}: {
  submit(data: FormData): Promise<void>;
  label: string | null;
  cancelLabel?: string;
  children: ReactNode;
  close?(): void;
  disabled?: boolean;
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
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <div className="actions end">
        {close && (
          <button type="button" className="button quiet" onClick={close}>
            {cancelLabel ?? 'Cancel'}
          </button>
        )}
        {label && (
          <button className="button primary" disabled={pending || disabled}>
            {pending ? 'Working…' : label}
          </button>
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
      <label>
        {label}
        <Textarea ref={ref} readOnly value={value} rows={3} />
      </label>
      <button
        className="button secondary"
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
      </button>{' '}
      <span role="status">{notice}</span>
    </>
  );
}

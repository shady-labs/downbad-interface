import { Loading } from '../ui/feedback.tsx';
import { Button } from '../ui/shadcn/button.tsx';

// The signed-in screens' access failure: a message and a way back to sign-in.
export function AccessState({
  message,
  admin,
}: {
  message: string;
  admin?: boolean;
}) {
  if (!message) return <Loading label="Updating access…" />;
  return (
    <main className="auth-content">
      <div className="auth-card">
        <h2>Check access</h2>
        <p role="alert">{message}</p>
        <Button asChild variant="primary">
          <a href={admin ? '/admin' : '/app?login'}>Reopen dashboard</a>
        </Button>
      </div>
    </main>
  );
}

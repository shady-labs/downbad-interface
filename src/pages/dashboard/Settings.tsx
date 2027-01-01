import type { Request } from '../../shared/http.ts';
import { usePreferences } from '../../shared/preferences.ts';
import { Heading } from '../../components/layout.tsx';
import { Passkeys } from '../login/Passkeys.tsx';
import { Button } from '../../ui/shadcn/button.tsx';

// Account settings: how you sign in, how times read, and the rare legacy
// claim last. Organization and Integrations sit beside it in the settings list.
export default function AccountSettings({
  request,
  direct,
  claim,
}: {
  request: Request;
  /** False in the demo and in a God Mode visit, which have no account of their own. */
  direct: boolean;
  claim(): void;
}) {
  return (
    <>
      <Heading
        title="Account"
        description="How you sign in and how times read"
      />
      <section className="card settings-card" aria-label="Sign-in">
        {direct ? (
          <Passkeys request={request} />
        ) : (
          <p className="hint m-0">
            Sign-in methods belong to a signed-in account.
          </p>
        )}
      </section>
      <section
        className="card settings-card"
        aria-labelledby="preferences-title"
      >
        <h2 id="preferences-title" className="card-title">
          Preferences
        </h2>
        <TimesSwitch />
      </section>
      {direct && (
        <section className="card settings-card" aria-labelledby="legacy-title">
          <h2 id="legacy-title" className="card-title">
            Legacy project
          </h2>
          <p className="hint m-0">
            Projects made before accounts open with their original key. Claim
            one to add it to your account.
          </p>
          <Button
            type="button"
            size="sm"
            className="justify-self-start"
            onClick={claim}
          >
            Claim with a legacy key
          </Button>
        </section>
      )}
    </>
  );
}

function TimesSwitch() {
  const times = usePreferences((state) => state.times);
  const setTimes = usePreferences((state) => state.setTimes);
  return (
    <div className="grid gap-2">
      <div
        className="flex flex-wrap items-center gap-1"
        role="group"
        aria-labelledby="times-switch-label"
        aria-describedby="times-switch-hint"
      >
        <span id="times-switch-label" className="text-text mr-2 min-w-14">
          Times
        </span>
        {(['utc', 'local'] as const).map((value) => (
          <Button
            key={value}
            type="button"
            size="sm"
            aria-pressed={times === value}
            className="bg-card text-muted aria-pressed:border-accent-edge aria-pressed:bg-accent aria-pressed:text-text"
            onClick={() => setTimes(value)}
          >
            {value === 'utc' ? 'UTC' : 'Local'}
          </Button>
        ))}
      </div>
      <p id="times-switch-hint" className="hint m-0">
        Dates and exact times everywhere in the dashboard. Saved in this
        browser.
      </p>
    </div>
  );
}
